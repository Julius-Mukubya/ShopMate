<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Services\FlutterwaveService;
use App\Services\InventoryService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class FlutterwaveController extends Controller
{
    public function __construct(
        private readonly FlutterwaveService $flutterwaveService,
        private readonly InventoryService $inventory,
    ) {}

    public function callback(Request $request): RedirectResponse
    {
        $status = $request->query('status');
        $txRef = $request->query('tx_ref');
        $transactionId = $request->query('transaction_id');

        if (! is_string($txRef) || $txRef === '') {
            return to_route('dashboard')->with('error', 'Missing payment reference.');
        }

        $order = Order::query()->where('tx_ref', $txRef)->first();
        if (! $order instanceof Order) {
            return to_route('dashboard')->with('error', 'Order not found.');
        }

        if ($status !== 'successful' && $status !== 'completed') {
            // The query string is unverified, so only the buyer may act on it.
            if ($order->buyer_id === $request->user()?->id) {
                $this->markFailedIfPending($order);
            }

            return to_route('dashboard')->with('error', 'Payment was cancelled or failed.');
        }

        if (! is_string($transactionId) || $transactionId === '') {
            return to_route('dashboard')->with('error', 'Missing Flutterwave transaction ID.');
        }

        try {
            $verified = $this->verifyAndSettleOrder($order, $transactionId);
        } catch (Throwable $exception) {
            report($exception);

            return to_route('dashboard')->with('error', "We could not confirm payment for order {$order->order_number} yet. Please do not pay again; check your orders shortly.");
        }

        return $verified
            ? to_route('dashboard')->with('success', "Payment confirmed for order {$order->order_number}.")
            : to_route('dashboard')->with('error', 'Payment verification failed.');
    }

    public function webhook(Request $request): JsonResponse
    {
        if (! $this->flutterwaveService->isValidWebhookSignature($request->header('verif-hash'))) {
            abort(401, 'Invalid webhook signature.');
        }

        $txRef = $request->input('data.tx_ref');
        $transactionId = $request->input('data.id');

        if (! is_string($txRef) || $transactionId === null) {
            return response()->json(['status' => 'ignored']);
        }

        $order = Order::query()->where('tx_ref', $txRef)->first();
        if (! $order instanceof Order) {
            return response()->json(['status' => 'order_not_found']);
        }

        $this->verifyAndSettleOrder($order, (string) $transactionId);

        return response()->json(['status' => 'ok']);
    }

    /**
     * The callback and the webhook usually arrive together. Whichever inserts
     * first wins; the other finds the row and updates it, so neither fails.
     *
     * @param  array<string, mixed>  $values
     */
    private function recordAttempt(Order $order, string $transactionId, array $values): void
    {
        $existing = PaymentAttempt::query()->where('provider_transaction_id', $transactionId)->first();

        if ($existing === null) {
            try {
                PaymentAttempt::query()->create(['provider_transaction_id' => $transactionId, ...$values]);

                return;
            } catch (UniqueConstraintViolationException) {
                $existing = PaymentAttempt::query()->where('provider_transaction_id', $transactionId)->first();
            }
        }

        $existing?->update($values);
    }

    private function verifyAndSettleOrder(Order $order, string $transactionId): bool
    {
        $data = $this->flutterwaveService->verifyTransaction($transactionId);

        $flwStatus = $data['status'] ?? null;
        $flwTxRef = $data['tx_ref'] ?? null;
        $flwCurrency = $data['currency'] ?? null;
        $flwAmount = isset($data['amount']) ? (float) $data['amount'] : 0.0;

        // One row per provider transaction, however often or however many times at once it is verified.
        $this->recordAttempt($order, $transactionId, [
            'order_id' => $order->id,
            'tx_ref' => is_string($flwTxRef) ? mb_substr($flwTxRef, 0, 100) : $order->tx_ref,
            'status' => is_string($flwStatus) ? mb_substr($flwStatus, 0, 20) : 'unknown',
            'amount' => number_format($flwAmount, 2, '.', ''),
            'currency' => is_string($flwCurrency) ? mb_substr($flwCurrency, 0, 3) : null,
            'note' => $flwTxRef !== $order->tx_ref ? 'Reference does not match the order.' : null,
        ]);

        // Mobile money can still be in progress. Leave the order open.
        if ($flwStatus === 'pending') {
            return false;
        }

        if (
            $flwStatus !== 'successful'
            || $flwTxRef !== $order->tx_ref
            || $flwCurrency !== $order->currency
            || $flwAmount < (float) $order->gross_amount
        ) {
            $this->markFailedIfPending($order);

            return false;
        }

        DB::transaction(function () use ($order, $transactionId): void {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_status === PaymentStatus::Successful) {
                if ($locked->flw_transaction_id !== $transactionId) {
                    // The buyer paid twice. Earnings are not recorded again;
                    // finance must refund the extra transaction.
                    Log::critical('Second successful payment for one order; refund required.', [
                        'order_number' => $locked->order_number,
                        'settled_transaction_id' => $locked->flw_transaction_id,
                        'extra_transaction_id' => $transactionId,
                    ]);
                }

                return;
            }

            $locked->payment_status = PaymentStatus::Successful;
            $locked->status = OrderStatus::Processing;
            $locked->flw_transaction_id = $transactionId;
            $locked->paid_at = now();
            $locked->save();

            if (! $this->inventory->commit($locked)) {
                $locked->status = OrderStatus::NeedsAttention;
                $locked->save();

                Log::critical('Paid order has no stock; restock or refund required.', [
                    'order_number' => $locked->order_number,
                    'transaction_id' => $transactionId,
                ]);
            }

            $this->clearPaidCartItem($locked);
        });

        return true;
    }

    /**
     * Remove what was just paid for from the cart, keeping any extra quantity
     * the buyer added since checkout.
     */
    private function clearPaidCartItem(Order $order): void
    {
        if ($order->cart_item_id === null) {
            return;
        }

        $item = CartItem::query()
            ->whereKey($order->cart_item_id)
            ->where('user_id', $order->buyer_id)
            ->where('product_id', $order->product_id)
            ->where('broker_listing_id', $order->broker_listing_id)
            ->where('product_variant_id', $order->product_variant_id)
            ->lockForUpdate()
            ->first();

        if ($item === null) {
            return;
        }

        if ($item->quantity > $order->quantity) {
            $item->decrement('quantity', $order->quantity);

            return;
        }

        $item->delete();
    }

    private function markFailedIfPending(Order $order): void
    {
        if ($order->payment_status === PaymentStatus::Pending) {
            $order->payment_status = PaymentStatus::Failed;
            $order->save();
            $this->inventory->release($order);
        }
    }
}
