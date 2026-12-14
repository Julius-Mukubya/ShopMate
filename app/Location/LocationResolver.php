<?php

namespace App\Location;

/**
 * Coordinates in, named areas out. A name is only ever one that the geocoder stated: nothing is guessed, and a value the
 * source did not give stays null. The result says how much was resolved so reports never present a guess as verified.
 */
final class LocationResolver
{
    public static function geocoder(): Geocoder
    {
        $url = (string) config('services.geocoder.url');

        return $url === '' ? new NullGeocoder : new NominatimGeocoder($url, (string) config('services.geocoder.agent'));
    }

    /**
     * @return array{country: string|null, region: string|null, district: string|null, city: string|null, town: string|null, division: string|null, geocoder: string, resolution: string}
     */
    public static function resolve(float $latitude, float $longitude, ?Geocoder $geocoder = null): array
    {
        $geocoder ??= self::geocoder();
        $found = $geocoder->reverse($latitude, $longitude);
        $out = ['country' => null, 'region' => null, 'district' => null, 'city' => null, 'town' => null, 'division' => null, 'geocoder' => $geocoder->name(), 'resolution' => 'unresolved'];

        if ($found === null) {
            return $out;
        }

        foreach (['country', 'region', 'district', 'city', 'town', 'division'] as $key) {
            $value = isset($found[$key]) ? self::clean((string) $found[$key]) : '';
            $out[$key] = $value !== '' ? $value : null;
        }

        // "Mukono District" and "Mukono" are one place.
        if ($out['district'] !== null) {
            $out['district'] = trim((string) preg_replace('/\s+(district|municipality)$/i', '', $out['district']));
        }

        $out['resolution'] = match (true) {
            $out['district'] !== null && ($out['city'] !== null || $out['town'] !== null) => 'resolved',
            $out['district'] !== null || $out['city'] !== null || $out['town'] !== null => 'partial',
            default => 'unresolved',
        };

        return $out;
    }

    private static function clean(string $value): string
    {
        return trim(mb_substr((string) preg_replace('/\s+/u', ' ', $value), 0, 100));
    }
}
