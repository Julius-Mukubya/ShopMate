<?php

namespace App\Location;

/** The default: no outside service is contacted, so a capture keeps its coordinates and stays "unresolved". */
final class NullGeocoder implements Geocoder
{
    public function name(): string
    {
        return 'none';
    }

    public function reverse(float $latitude, float $longitude): ?array
    {
        return null;
    }
}
