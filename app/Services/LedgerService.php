<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Settlement;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * The append-only record of who is owed what. Entries are built from the
 * split stored on each order, never recalculated. When an amount becomes
 * available for payout is left empty until the release policy is
 * approved; nothing here moves money.
 */
class LedgerService
{
    public const ACCOUNT_SUPPLIER = 'supplier';

    public const ACCOUNT_BROKER = 'broker';

    public const ACCOUNT_PLATFORM = 'platform';

    /**
     * Cash on delivery money is collected by the shop, not received by Aire. Until the commission collection
     * and broker payment policies are approved, its entries are recorded but never count as money Aire holds,
     * as available, or as payable.
     */
    public static function codSettlementsApproved(): bool
    {
        return (bool) config('marketplace.cod_settlements_approved', false);
    }

    /**
     * Narrows ledger entries to the ones backed by money Aire has: everything except unapproved cash on delivery.
     *
     * @param  Builder<LedgerEntry>  $query
     * @return Builder<LedgerEntry>
     */
    public static function heldByAire(Builder $query): Builder
    {
        if (self::codSettlementsApproved()) {
            return $query;
        }

        return $query->where(fn (Builder $entry) => $entry->whereNull('order_id')
            ->orWhereNotIn('order_id', Order::query()->select('id')->where('payment_method', Order::PAY_ON_DELIVERY)));
    }

    /** Records a paid order's earnings and opens its settlement. Safe to call twice. */
    public function recordSale(Order $order): void
    {
        if ($order->payment_status !== PaymentStatus::Successful) {
            return;
        }

        DB::transaction(function () use ($order): void {
            $exists = LedgerEntry::query()
                ->where('source_type', 'order')
                ->where('source_id', $order->id)
                ->exists();

            if (! $exists) {
                $lines = [
                    [self::ACCOUNT_SUPPLIER, $order->seller_id, 'sale_earning', $order->seller_net_amount],
                    [self::ACCOUNT_BROKER, $order->broker_id, 'broker_earning', $order->broker_earning_amount],
                    [self::ACCOUNT_PLATFORM, null, 'platform_fee', $order->platform_fee_amount],
                    // A promo code is carried by Aire: its commission is reduced by what the customer did not pay.
                    [self::ACCOUNT_PLATFORM, null, 'coupon_discount', number_format(-1 * (float) $order->discount_amount, 2, '.', '')],
                ];

                foreach ($lines as [$account, $userId, $type, $amount]) {
                    if ((float) $amount === 0.0 && $account !== self::ACCOUNT_SUPPLIER) {
                        continue;
                    }

                    LedgerEntry::query()->create([
                        'account_type' => $account,
                        'user_id' => $userId,
                        'order_id' => $order->id,
                        'source_type' => 'order',
                        'source_id' => $order->id,
                        'entry_type' => $type,
                        'amount' => $amount,
                        'currency' => $order->currency,
                    ]);
                }
            }

            Settlement::query()->firstOrCreate(['order_id' => $order->id], [
                'gross_amount' => $order->gross_amount,
                'platform_fee_amount' => $order->platform_fee_amount,
                'broker_earning_amount' => $order->broker_earning_amount,
                'seller_net_amount' => $order->seller_net_amount,
                'currency' => $order->currency,
                'status' => 'held',
            ]);
        });
    }

    /**
     * A refund's cost, as negative entries on the account that bears it.
     *
     * @param  array<string, string>  $shares  account type => amount
     */
    public function recordRefund(Order $order, int $refundId, array $shares): void
    {
        foreach ($shares as $account => $amount) {
            if ((float) $amount === 0.0) {
                continue;
            }

            LedgerEntry::query()->firstOrCreate([
                'source_type' => 'refund',
                'source_id' => $refundId,
                'entry_type' => 'refund',
                'account_type' => $account,
            ], [
                'user_id' => match ($account) {
                    self::ACCOUNT_SUPPLIER => $order->seller_id,
                    self::ACCOUNT_BROKER => $order->broker_id,
                    default => null,
                },
                'order_id' => $order->id,
                'amount' => number_format(-1 * (float) $amount, 2, '.', ''),
                'currency' => $order->currency,
            ]);
        }
    }

    /**
     * Balances for one supplier or broker. "Earned" and "available" count only money Aire holds: online
     * payments, and cash on delivery only once its policies are approved. "Paid" is what payouts paid.
     * Cash on delivery is shown apart: "cash_collected" is cash this account's own orders took in
     * (which the shop holds, not Aire) and "cod_on_hold" is what those orders will earn once the
     * commission collection and broker payment policies are approved.
     *
     * @return array{earned: string, available: string, paid: string, payable: string, cash_collected: string, cod_on_hold: string}
     */
    public function balance(User $user): array
    {
        $entries = LedgerEntry::query()->where('user_id', $user->id)->whereIn('account_type', [self::ACCOUNT_SUPPLIER, self::ACCOUNT_BROKER]);
        $counted = fn () => self::heldByAire(clone $entries);
        $earned = (float) $counted()->sum('amount');
        $available = (float) $counted()->whereNotNull('available_at')->where('available_at', '<=', now())->sum('amount');
        $paid = (float) DB::table('payout_items')
            ->join('ledger_entries', 'ledger_entries.id', '=', 'payout_items.ledger_entry_id')
            ->where('ledger_entries.user_id', $user->id)
            ->sum('payout_items.amount');

        $onHold = self::codSettlementsApproved() ? 0.0 : (float) (clone $entries)
            ->whereIn('order_id', Order::query()->select('id')->where('payment_method', Order::PAY_ON_DELIVERY))
            ->sum('amount');
        $cash = (float) Order::query()->where('seller_id', $user->id)
            ->where('payment_method', Order::PAY_ON_DELIVERY)->where('payment_status', PaymentStatus::Successful)
            ->sum(DB::raw('gross_amount - discount_amount'));

        $format = fn (float $value): string => number_format($value, 2, '.', '');

        return [
            'earned' => $format($earned),
            'available' => $format($available),
            'paid' => $format($paid),
            'payable' => $format(max(0.0, $available - $paid)),
            'cash_collected' => $format($cash),
            'cod_on_hold' => $format($onHold),
        ];
    }
}
