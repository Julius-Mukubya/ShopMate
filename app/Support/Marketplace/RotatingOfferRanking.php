<?php

namespace App\Support\Marketplace;

use Illuminate\Database\Query\Builder;

/**
 * PROVISIONAL, awaiting a decision on marketplace policy. It uses no signal and
 * no weight: every listing, a supplier's or a broker's, is placed by a shuffle
 * that changes each day. No trader has a standing advantage, and listings of
 * one product land in different places instead of in a row. It is only here so
 * the marketplace works until a real ranking is approved.
 */
class RotatingOfferRanking implements OfferRanking
{
    public function apply(Builder $listings): void
    {
        $day = intdiv(now()->getTimestamp(), 86400);

        $listings->orderByRaw('((seed + ?) * 2654435761) % 1000003', [$day * 7919])->orderBy('seed');
    }
}
