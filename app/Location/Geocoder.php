<?php

namespace App\Location;

/** Turns coordinates into administrative areas. Implementations return only what their source actually states. */
interface Geocoder
{
    public function name(): string;

    /**
     * @return array{country?: string|null, region?: string|null, district?: string|null, city?: string|null, town?: string|null, division?: string|null}|null null when the source cannot say
     */
    public function reverse(float $latitude, float $longitude): ?array;
}
