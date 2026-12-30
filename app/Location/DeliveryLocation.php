<?php

namespace App\Location;

use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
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

            // Directions typed by the customer are kept as entered, for either method.
            $note = isset($validated['delivery_note']) ? trim((string) $validated['delivery_note']) : '';
            $note = $note !== '' ? mb_substr($note, 0, 1000) : null;

            if ($source === 'gps' && isset($validated['delivery_latitude'], $validated['delivery_longitude']) && ! empty($validated['delivery_confirmed'])) {
                $lat = round((float) $validated['delivery_latitude'], 5);
                $lng = round((float) $validated['delivery_longitude'], 5);
                $area = LocationResolver::resolve($lat, $lng);
                $values = ['delivery_latitude' => $lat, 'delivery_longitude' => $lng, 'delivery_accuracy_m' => isset($validated['delivery_accuracy']) ? (int) round((float) $validated['delivery_accuracy']) : null, 'delivery_location_source' => 'gps', 'delivery_district' => $area['district'], 'delivery_note' => $note, 'delivery_confirmed_at' => now('UTC')];
            } elseif ($source === 'manual' && $note !== null) {
                $values = ['delivery_location_source' => 'manual', 'delivery_note' => $note, 'delivery_district' => isset($validated['delivery_district']) && trim((string) $validated['delivery_district']) !== '' ? mb_substr(trim((string) $validated['delivery_district']), 0, 100) : null];
            } else {
                return;
            }

            DB::table('orders')->whereIn('id', $ids)->update($values);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /**
     * Whether the order says where it goes without a typed address: a position the customer confirmed (they tapped "use
     * my current location"), or directions they wrote. Either is enough, and then the address and town are optional.
     *
     * @param  array<string, mixed>  $input
     */
    public static function standsInForAddress(array $input): bool
    {
        $source = $input['delivery_location_source'] ?? null;

        if ($source === 'gps') {
            return filter_var($input['delivery_confirmed'] ?? false, FILTER_VALIDATE_BOOLEAN)
                && is_numeric($input['delivery_latitude'] ?? null) && is_numeric($input['delivery_longitude'] ?? null);
        }

        return $source === 'manual' && trim((string) ($input['delivery_note'] ?? '')) !== '';
    }

    /**
     * The address and town to keep on the order when the customer gave only a location. Nothing is guessed: it says what the
     * customer used, and the area is named only when the position resolves to one.
     *
     * @param  array<string, mixed>  $validated
     * @return array{address: string, city: string}
     */
    public static function addressFor(array $validated): array
    {
        $address = trim((string) ($validated['shipping_address'] ?? ''));
        $city = trim((string) ($validated['shipping_city'] ?? ''));

        if ($address !== '' && $city !== '') {
            return ['address' => $address, 'city' => $city];
        }

        $gps = ($validated['delivery_location_source'] ?? null) === 'gps';
        $note = trim((string) ($validated['delivery_note'] ?? ''));

        if ($address === '') {
            $address = $gps && $note === '' ? 'Pinned location (shared from the customer’s phone)' : mb_substr($note, 0, 255);
        }

        if ($city === '') {
            $area = null;

            try {
                $area = $gps ? (LocationResolver::resolve((float) $validated['delivery_latitude'], (float) $validated['delivery_longitude'])['district'] ?? null) : trim((string) ($validated['delivery_district'] ?? ''));
            } catch (\Throwable) {
                // Naming the area is a courtesy; the order does not depend on it.
            }

            $city = is_string($area) && $area !== '' ? mb_substr($area, 0, 100) : 'See delivery location';
        }

        return ['address' => $address, 'city' => $city];
    }

    /**
     * Whether the customer wrote an address or a landmark, as opposed to giving only a pinned position.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function hasWords(array $validated): bool
    {
        return trim((string) ($validated['shipping_address'] ?? '')) !== '' || trim((string) ($validated['delivery_note'] ?? '')) !== '';
    }

    /** @return array<string, list<string>> */
    public static function rules(): array
    {
        return [
            'delivery_location_source' => ['nullable', 'string', 'in:gps,manual'],
            'delivery_latitude' => ['nullable', 'required_if:delivery_location_source,gps', 'numeric', 'between:-90,90'],
            'delivery_longitude' => ['nullable', 'required_if:delivery_location_source,gps', 'numeric', 'between:-180,180'],
            'delivery_accuracy' => ['nullable', 'numeric', 'min:0', 'max:200000'],
            // A pinned position is only saved once the customer has said it is where the order should go.
            'delivery_confirmed' => ['nullable', 'accepted_if:delivery_location_source,gps'],
            'delivery_note' => ['nullable', 'required_if:delivery_location_source,manual', 'string', 'max:1000'],
            'delivery_district' => ['nullable', 'string', 'max:100'],
        ];
    }

    /**
     * What the customer and the responsible trader see of an order's destination, with links that open outside Aire.
     * Coordinates are only ever put here for a person who may see the order's delivery details.
     *
     * @return array{kind: string, latitude: float|null, longitude: float|null, accuracyM: int|null, note: string|null, district: string|null, confirmedAt: string|null, mapUrl: string|null, whatsappUrl: string, text: string}|null
     */
    public static function destination(Order $order): ?array
    {
        $kind = $order->getAttribute('delivery_location_source');

        if (! in_array($kind, ['gps', 'manual'], true)) {
            return null;
        }

        $lat = $order->getAttribute('delivery_latitude');
        $lng = $order->getAttribute('delivery_longitude');
        $note = $order->getAttribute('delivery_note');
        $trim = fn ($v): string => rtrim(rtrim(number_format((float) $v, 6, '.', ''), '0'), '.');
        $map = $kind === 'gps' && $lat !== null && $lng !== null ? 'https://www.google.com/maps?q='.$trim($lat).','.$trim($lng) : null;
        $text = 'Delivery for order '.$order->order_number.($map !== null ? ': '.$map : '').($note !== null && $note !== '' ? ($map !== null ? "\n" : ': ').$note : '');
        $confirmed = $order->getAttribute('delivery_confirmed_at');

        return [
            'kind' => (string) $kind,
            'latitude' => $map !== null ? (float) $lat : null,
            'longitude' => $map !== null ? (float) $lng : null,
            'accuracyM' => $order->getAttribute('delivery_accuracy_m') !== null ? (int) $order->getAttribute('delivery_accuracy_m') : null,
            'note' => is_string($note) && $note !== '' ? $note : null,
            'district' => $order->getAttribute('delivery_district'),
            'confirmedAt' => $confirmed !== null ? Carbon::parse($confirmed, 'UTC')->toIso8601String() : null,
            'mapUrl' => $map,
            'whatsappUrl' => 'https://wa.me/?text='.rawurlencode($text),
            'text' => $text,
        ];
    }
}
