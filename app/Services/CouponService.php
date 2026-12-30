<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Order;
use App\Models\User;
use App\Support\CheckoutLine;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Promo codes at checkout. Aire carries the discount, never the supplier or broker: every
 * seller's earnings are worked out on the full price. So that Aire can always cover it, a
 * line's discount can never be more than the commission Aire earns on that line. The
 * customer pays the full price less the discount; the discount is written on each order.
 */
class CouponService
{
    public static function normalise(?string $code): string
    {
        return strtoupper(trim((string) $code));
    }

    public function find(?string $code): ?Coupon
    {
        $code = self::normalise($code);

        return $code === '' ? null : Coupon::query()->whereRaw('upper(code) = ?', [$code])->first();
    }

    /** Why this customer cannot use this code on this amount, or null when they can. */
    public function refusal(User $buyer, Coupon $coupon, int $subtotal): ?string
    {
        if (! $coupon->is_active) {
            return 'This code is not active.';
        }

        if ($coupon->starts_at !== null && $coupon->starts_at->isFuture()) {
            return 'This code is not valid yet.';
        }

        if ($coupon->expires_at !== null && $coupon->expires_at->isPast()) {
            return 'This code has expired.';
        }

        if ($coupon->max_uses !== null && $coupon->uses_count >= $coupon->max_uses) {
            return 'This code has been used up.';
        }

        if ($coupon->min_order_amount !== null && $subtotal < $coupon->min_order_amount) {
            return 'This code needs an order of at least UGX '.number_format($coupon->min_order_amount).'.';
        }

        if (CouponRedemption::query()->where('coupon_id', $coupon->id)->where('user_id', $buyer->id)->exists()) {
            return 'You have already used this code.';
        }

        return null;
    }

    /**
     * The discount for each cart line. Nothing is created.
     *
     * @param  Collection<int, CheckoutLine>  $lines
     * @return array{coupon: Coupon|null, total: int, perLine: array<int, int>, message: string|null}
     */
    public function discount(User $buyer, ?string $code, Collection $lines): array
    {
        $none = ['coupon' => null, 'total' => 0, 'perLine' => [], 'message' => null];

        if (self::normalise($code) === '') {
            return $none;
        }

        $coupon = $this->find($code);

        if ($coupon === null) {
            return [...$none, 'message' => 'This code does not exist.'];
        }

        $buyable = $lines->filter(fn (CheckoutLine $line): bool => $line->problem === null && $line->split !== null)->values();
        $subtotal = (int) round($buyable->sum(fn (CheckoutLine $line): float => $line->gross()));

        if (($reason = $this->refusal($buyer, $coupon, $subtotal)) !== null) {
            return [...$none, 'message' => $reason];
        }

        $wanted = $coupon->calculateDiscount($subtotal);
        $perLine = $this->share($wanted, $buyable);
        $total = array_sum($perLine);

        if ($total <= 0) {
            return [...$none, 'message' => 'This code does not give a discount on these items.'];
        }

        return ['coupon' => $coupon, 'total' => $total, 'perLine' => $perLine, 'message' => null];
    }

    /**
     * Shares the discount over the lines in proportion to their price, to the whole shilling, and
     * never more on a line than Aire's commission on it.
     *
     * @param  Collection<int, CheckoutLine>  $lines
     * @return array<int, int> cart item id => discount
     */
    private function share(int $wanted, Collection $lines): array
    {
        $subtotal = $lines->sum(fn (CheckoutLine $line): float => $line->gross());

        if ($wanted <= 0 || $subtotal <= 0) {
            return [];
        }

        $out = [];
        $remainders = [];

        foreach ($lines as $line) {
            $exact = $wanted * $line->gross() / $subtotal;
            $out[$line->item->id] = (int) floor($exact);
            $remainders[$line->item->id] = $exact - floor($exact);
        }

        // The shillings left over go to the largest remainders, so the shares add up to the whole.
        arsort($remainders);

        for ($left = $wanted - array_sum($out), $ids = array_keys($remainders); $left > 0 && $ids !== []; $left--) {
            $out[array_shift($ids)]++;
        }

        foreach ($lines as $line) {
            $cap = (int) floor((float) ($line->split['platform_fee_amount'] ?? 0));
            $out[$line->item->id] = max(0, min($out[$line->item->id], $cap, (int) floor($line->gross())));
        }

        $kept = [];

        foreach ($out as $id => $amount) {
            if ($amount > 0) {
                $kept[(int) $id] = $amount;
            }
        }

        return $kept;
    }

    /**
     * Takes a use of the code for one placed order. Called inside the checkout transaction, so a refusal
     * undoes the whole checkout.
     */
    public function redeem(User $buyer, Coupon $coupon, Order $order, int $amount): void
    {
        $locked = Coupon::query()->whereKey($coupon->id)->lockForUpdate()->firstOrFail();
        $already = CouponRedemption::query()->where('coupon_id', $coupon->id)->where('user_id', $buyer->id)->where('order_id', '!=', $order->id)->exists();

        if (! $locked->is_active || ($locked->max_uses !== null && $locked->uses_count >= $locked->max_uses) || ($already && ! $this->sameCheckout($buyer, $coupon, $order))) {
            throw ValidationException::withMessages(['coupon_code' => 'This code can’t be used any more. Remove it and try again.']);
        }

        // One checkout is one use, however many orders it makes.
        $firstOfCheckout = ! CouponRedemption::query()->where('coupon_id', $locked->id)->where('user_id', $buyer->id)->exists();
        CouponRedemption::query()->create(['coupon_id' => $locked->id, 'user_id' => $buyer->id, 'order_id' => $order->id, 'discount_amount' => $amount]);

        if ($firstOfCheckout) {
            $locked->increment('uses_count');
        }
    }

    /** One checkout may spread a code over several orders; a second checkout may not reuse it. */
    private function sameCheckout(User $buyer, Coupon $coupon, Order $order): bool
    {
        return $order->payment_group_id !== null
            && CouponRedemption::query()->where('coupon_id', $coupon->id)->where('user_id', $buyer->id)
                ->whereIn('order_id', Order::query()->select('id')->where('payment_group_id', $order->payment_group_id))->exists()
            && ! CouponRedemption::query()->where('coupon_id', $coupon->id)->where('user_id', $buyer->id)
                ->whereNotIn('order_id', Order::query()->select('id')->where('payment_group_id', $order->payment_group_id))->exists();
    }

    /** An order that is cancelled, or whose payment failed, gives its use of the code back. */
    public function release(Order $order): void
    {
        DB::transaction(function () use ($order): void {
            foreach (CouponRedemption::query()->where('order_id', $order->id)->get() as $redemption) {
                $redemption->delete();

                // The use is given back with the last order of the checkout that held it.
                if (! CouponRedemption::query()->where('coupon_id', $redemption->coupon_id)->where('user_id', $redemption->user_id)->exists()) {
                    Coupon::query()->whereKey($redemption->coupon_id)->where('uses_count', '>', 0)->decrement('uses_count');
                }
            }
        });
    }
}
