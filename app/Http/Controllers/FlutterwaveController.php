<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Services\FlutterwaveService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FlutterwaveController extends Controller
{
    public function __construct(private readonly FlutterwaveService $flutterwaveService) {}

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
            $this->markFailedIfPending($order);

            return to_route('dashboard')->with('error', 'Payment was cancelled or failed.');
        }

        if (! is_string($transactionId) || $transactionId === '') {
            return to_route('dashboard')->with('error', 'Missing Flutterwave transaction ID.');
        }

        $verified = $this->verifyAndSettleOrder($order, $transactionId);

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

    private function verifyAndSettleOrder(Order $order, string $transactionId): bool
    {
        $data = $this->flutterwaveService->verifyTransaction($transactionId);

        $flwStatus = $data['status'] ?? null;
        $flwTxRef = $data['tx_ref'] ?? null;
        $flwCurrency = $data['currency'] ?? null;
        $flwAmount = isset($data['amount']) ? (float) $data['amount'] : 0.0;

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
                return;
            }

            $locked->payment_status = PaymentStatus::Successful;
            $locked->status = OrderStatus::Processing;
            $locked->flw_transaction_id = $transactionId;
            $locked->paid_at = now();
            $locked->save();
        });

        return true;
    }

    private function markFailedIfPending(Order $order): void
    {
        if ($order->payment_status === PaymentStatus::Pending) {
            $order->payment_status = PaymentStatus::Failed;
            $order->save();
        }
    }
}
