<?php

namespace App\Support\Marketplace;

use Illuminate\Support\Collection;

/**
 * PROVISIONAL, awaiting a decision on marketplace policy. It uses no signal
 * and no weight: every offer of a product, the supplier's included, takes the
 * first place in turn, moving on each day. It only exists so that no trader
 * has a permanent advantage until a real ranking is approved.
 */
class RotatingOfferRanking implements OfferRanking
{
    public function order(Collection $offers, int $productId): Collection
    {
        $offers = $offers->values();
        $count = $offers->count();

        if ($count < 2) {
            return $offers;
        }

        $start = (intdiv(now()->getTimestamp(), 86400) + $productId) % $count;

        return $offers->slice($start)->concat($offers->slice(0, $start))->values();
    }
}
