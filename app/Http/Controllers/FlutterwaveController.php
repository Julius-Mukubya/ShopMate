<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\PaymentGroup;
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
            $group = PaymentGroup::query()->where('tx_ref', $txRef)->first();

            return $group instanceof PaymentGroup
                ? $this->groupCallback($request, $group, $status, $transactionId)
                : to_route('dashboard')->with('error', 'Order not found.');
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

    /** The return from a payment that covers several orders. */
    private function groupCallback(Request $request, PaymentGroup $group, mixed $status, mixed $transactionId): RedirectResponse
    {
        if ($status !== 'successful' && $status !== 'completed') {
            if ($group->buyer_id === $request->user()?->id) {
                $this->markGroupFailedIfPending($group);
            }

            return to_route('orders.index')->with('error', 'Payment was cancelled or failed.');
        }

        if (! is_string($transactionId) || $transactionId === '') {
            return to_route('orders.index')->with('error', 'Missing Flutterwave transaction ID.');
        }

        try {
            $verified = $this->verifyAndSettleGroup($group, $transactionId);
        } catch (Throwable $exception) {
            report($exception);

            return to_route('orders.index')->with('error', 'We could not confirm your payment yet. Please do not pay again; check your orders shortly.');
        }

        return $verified
            ? to_route('orders.index')->with('success', 'Payment confirmed. Your orders are being prepared.')
            : to_route('orders.index')->with('error', 'Payment verification failed.');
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
            $group = PaymentGroup::query()->where('tx_ref', $txRef)->first();

            if ($group instanceof PaymentGroup) {
                $this->verifyAndSettleGroup($group, (string) $transactionId);

                return response()->json(['status' => 'ok']);
            }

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
            || $flwAmount < (float) $order->payableAmount()
        ) {
            $this->markFailedIfPending($order);

            return false;
        }

        DB::transaction(function () use ($order, $transactionId): void {
            $this->settleLocked(Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail(), $transactionId);
        });

        return true;
    }

    /**
     * Marks one locked order paid, commits its stock and clears its cart line. Safe to repeat.
     *
     * Orders must each hold a different transaction id (it is unique, so one payment can
     * never settle two orders by mistake). Orders paid together under one provider
     * transaction therefore store it with their own id after it; the provider's own id is
     * kept on the payment group and on the payment attempt.
     */
    private function settleLocked(Order $locked, string $transactionId): void
    {
        $stored = $locked->payment_group_id !== null ? "{$transactionId}:{$locked->id}" : $transactionId;

        if ($locked->payment_status === PaymentStatus::Successful) {
            if ($locked->flw_transaction_id !== $stored) {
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
        $locked->flw_transaction_id = $stored;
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
    }

    /** One verified payment that covers every order of a cart. */
    private function verifyAndSettleGroup(PaymentGroup $group, string $transactionId): bool
    {
        $data = $this->flutterwaveService->verifyTransaction($transactionId);

        $flwStatus = $data['status'] ?? null;
        $flwTxRef = $data['tx_ref'] ?? null;
        $flwCurrency = $data['currency'] ?? null;
        $flwAmount = isset($data['amount']) ? (float) $data['amount'] : 0.0;
        $anchor = $group->orders()->orderBy('id')->firstOrFail();

        $this->recordAttempt($anchor, $transactionId, [
            'order_id' => $anchor->id,
            'payment_group_id' => $group->id,
            'tx_ref' => is_string($flwTxRef) ? mb_substr($flwTxRef, 0, 100) : $group->tx_ref,
            'status' => is_string($flwStatus) ? mb_substr($flwStatus, 0, 20) : 'unknown',
            'amount' => number_format($flwAmount, 2, '.', ''),
            'currency' => is_string($flwCurrency) ? mb_substr($flwCurrency, 0, 3) : null,
            'note' => $flwTxRef !== $group->tx_ref ? 'Reference does not match the payment.' : null,
        ]);

        if ($flwStatus === 'pending') {
            return false;
        }

        if ($flwStatus !== 'successful' || $flwTxRef !== $group->tx_ref || $flwCurrency !== $group->currency || $flwAmount < (float) $group->amount) {
            $this->markGroupFailedIfPending($group);

            return false;
        }

        DB::transaction(function () use ($group, $transactionId): void {
            $lockedGroup = PaymentGroup::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();

            if ($lockedGroup->status !== PaymentGroup::SUCCESSFUL) {
                $lockedGroup->update(['status' => PaymentGroup::SUCCESSFUL, 'flw_transaction_id' => $transactionId, 'paid_at' => now()]);
            }

            // Fixed order, product rows are locked in the same order everywhere.
            foreach (Order::query()->where('payment_group_id', $group->id)->orderBy('product_id')->orderBy('id')->lockForUpdate()->get() as $locked) {
                $this->settleLocked($locked, $transactionId);
            }
        });

        return true;
    }

    private function markGroupFailedIfPending(PaymentGroup $group): void
    {
        if ($group->status !== PaymentGroup::PENDING) {
            return;
        }

        $group->update(['status' => PaymentGroup::FAILED]);

        foreach ($group->orders()->get() as $order) {
            $this->markFailedIfPending($order);
        }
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
