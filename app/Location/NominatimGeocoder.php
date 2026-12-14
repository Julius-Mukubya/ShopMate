<?php

namespace App\Location;

use Illuminate\Support\Facades\Http;

/**
 * Reverse geocoding through a Nominatim-compatible service (OpenStreetMap data), called by the server so a customer's
 * browser never sends coordinates to a third party. It is only used when GEOCODER_URL is set: that sends the rounded
 * coordinates of a capture to that service, which is a decision for the business (and its privacy notice).
 */
final class NominatimGeocoder implements Geocoder
{
    public function __construct(private readonly string $url, private readonly string $agent) {}

    public function name(): string
    {
        return 'nominatim';
    }

    public function reverse(float $latitude, float $longitude): ?array
    {
        try {
            $response = Http::timeout(4)->retry(1, 200, throw: false)->withUserAgent($this->agent)->acceptJson()
                ->get(rtrim($this->url, '/').'/reverse', ['format' => 'jsonv2', 'lat' => $latitude, 'lon' => $longitude, 'zoom' => 16, 'addressdetails' => 1, 'accept-language' => 'en']);
        } catch (\Throwable) {
            return null;
        }

        if (! $response->successful()) {
            return null;
        }

        $a = (array) ($response->json('address') ?? []);

        if ($a === []) {
            return null;
        }

        return [
            'country' => $a['country'] ?? null,
            'region' => $a['state'] ?? $a['region'] ?? null,
            'district' => $a['state_district'] ?? $a['county'] ?? null,
            'city' => $a['city'] ?? $a['municipality'] ?? null,
            'town' => $a['town'] ?? $a['village'] ?? null,
            'division' => $a['suburb'] ?? $a['neighbourhood'] ?? $a['quarter'] ?? null,
        ];
    }
}
