<?php

namespace App\Location;

use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Where an order is to be delivered, kept on the order itself as its own snapshot. It is whatever the customer confirmed at
 * checkout (their device position, or a district they chose), never the customer's saved address or last known location, and
 * it is not rewritten when they later change their address. If nothing was confirmed the order records no delivery location.
 * A failure here must never stop an order, so it is reported and ignored.
 */
final class DeliveryLocation
{
    /**
     * @param  Builder<Order>  $orders  the orders just placed by this checkout
     * @param  array<string, mixed>  $validated
     */
    public static function snapshot(Builder $orders, array $validated): void
    {
        try {
            $source = $validated['delivery_location_source'] ?? null;
            $ids = $orders->pluck('id')->all();

            if ($ids === [] || ! in_array($source, ['gps', 'manual'], true)) {
                return;
            }

            if ($source === 'gps' && isset($validated['delivery_latitude'], $validated['delivery_longitude'])) {
                $lat = round((float) $validated['delivery_latitude'], 5);
                $lng = round((float) $validated['delivery_longitude'], 5);
                $area = LocationResolver::resolve($lat, $lng);
                $values = ['delivery_latitude' => $lat, 'delivery_longitude' => $lng, 'delivery_accuracy_m' => isset($validated['delivery_accuracy']) ? (int) round((float) $validated['delivery_accuracy']) : null, 'delivery_location_source' => 'gps', 'delivery_district' => $area['district']];
            } elseif ($source === 'manual' && isset($validated['delivery_district']) && trim((string) $validated['delivery_district']) !== '') {
                $values = ['delivery_location_source' => 'manual', 'delivery_district' => mb_substr(trim((string) $validated['delivery_district']), 0, 100)];
            } else {
                return;
            }

            DB::table('orders')->whereIn('id', $ids)->update($values);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** @return array<string, list<string>> */
    public static function rules(): array
    {
        return [
            'delivery_location_source' => ['nullable', 'string', 'in:gps,manual'],
            'delivery_latitude' => ['nullable', 'required_if:delivery_location_source,gps', 'numeric', 'between:-90,90'],
            'delivery_longitude' => ['nullable', 'required_if:delivery_location_source,gps', 'numeric', 'between:-180,180'],
            'delivery_accuracy' => ['nullable', 'numeric', 'min:0', 'max:200000'],
            'delivery_district' => ['nullable', 'required_if:delivery_location_source,manual', 'string', 'max:100'],
        ];
    }
}
