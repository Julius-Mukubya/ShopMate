<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Delivery;
use App\Models\DeliveryEvent;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * How a paid order reaches the customer. Suppliers arrange delivery today;
 * the delivery and the order status move together.
 */
class DeliveryService
{
    public const STATUSES = ['pending', 'dispatched', 'delivered', 'failed'];

    /** The delivery of an order, created from the address the order kept. */
    public function for(Order $order): Delivery
    {
        return Delivery::query()->firstOrCreate(['order_id' => $order->id], [
            'method' => 'supplier',
            'recipient_phone' => $order->shipping_phone,
            'address' => $order->shipping_address,
            'city' => $order->shipping_city,
            'status' => 'pending',
        ]);
    }

    /**
     * @param  array{status: string, carrier?: string|null, tracking_reference?: string|null, note?: string|null}  $data
     */
    public function update(Order $order, User $actor, array $data): Delivery
    {
        if ($order->payment_status !== PaymentStatus::Successful) {
            throw ValidationException::withMessages(['delivery' => 'This order has not been paid.']);
        }

        return DB::transaction(function () use ($order, $actor, $data): Delivery {
            $delivery = Delivery::query()->whereKey($this->for($order)->id)->lockForUpdate()->firstOrFail();
            $to = $data['status'];
            $from = $delivery->status;

            $allowed = [
                'pending' => ['dispatched', 'delivered', 'failed'],
                'dispatched' => ['delivered', 'failed'],
                'failed' => ['dispatched'],
                'delivered' => [],
            ];

            if ($to !== $from && ! in_array($to, $allowed[$from] ?? [], true)) {
                throw ValidationException::withMessages(['delivery' => "A delivery that is {$from} can’t be marked {$to}."]);
            }

            if ($to === 'failed' && trim((string) ($data['note'] ?? '')) === '') {
                throw ValidationException::withMessages(['note' => 'Say why the delivery failed.']);
            }

            $delivery->fill(array_filter([
                'carrier' => $data['carrier'] ?? null,
                'tracking_reference' => $data['tracking_reference'] ?? null,
            ], fn ($value) => $value !== null));
            $delivery->status = $to;
            $delivery->dispatched_at = $to === 'dispatched' ? ($delivery->dispatched_at ?? now()) : $delivery->dispatched_at;
            $delivery->delivered_at = $to === 'delivered' ? now() : $delivery->delivered_at;
            $delivery->proof_note = $to === 'delivered' ? ($data['note'] ?? null) : $delivery->proof_note;
            $delivery->save();

            if ($to !== $from) {
                DeliveryEvent::query()->create([
                    'delivery_id' => $delivery->id,
                    'actor_id' => $actor->id,
                    'from_status' => $from,
                    'to_status' => $to,
                    'note' => $data['note'] ?? null,
                ]);
            }

            // The order follows the delivery.
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $next = match ($to) {
                'dispatched' => $locked->status === OrderStatus::Processing ? OrderStatus::Shipped : null,
                'delivered' => in_array($locked->status, [OrderStatus::Processing, OrderStatus::Shipped], true) ? OrderStatus::Delivered : null,
                default => null,
            };

            if ($next !== null) {
                $locked->status = $next;
                $locked->save();
            }

            return $delivery;
        });
    }
}
