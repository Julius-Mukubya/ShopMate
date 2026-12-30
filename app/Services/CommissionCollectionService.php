<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\CommissionAllocation;
use App\Models\CommissionPayment;
use App\Models\CommissionReceivable;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Notifications\AppNotice;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Commission on cash orders: the shop holds the customer's cash, so it owes
 * the platform its charge. It is paid back by money finance records as
 * received, or set off against the shop's released online earnings.
 */
class CommissionCollectionService
{
    public const METHODS = ['mobile_money' => 'Mobile money', 'bank' => 'Bank transfer', 'cash' => 'Cash', 'offset' => 'Set off against earnings'];

    public function __construct(private readonly LedgerService $ledger) {}

    /** The day collection was switched on, or null while it is off. */
    public static function since(): ?CarbonImmutable
    {
        $value = (string) PlatformSetting::getValue('commission_collection_since', '');

        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1 ? CarbonImmutable::parse($value, 'Africa/Kampala')->startOfDay() : null;
    }

    public static function dueDays(): int
    {
        $value = PlatformSetting::getValue('commission_due_days');

        return is_numeric($value) ? max(0, (int) $value) : 14;
    }

    /** Days overdue after which a shop can no longer take cash orders, or null when nothing is blocked. */
    public static function blockAfterDays(): ?int
    {
        $value = PlatformSetting::getValue('commission_block_overdue_days');

        return is_numeric($value) ? max(0, (int) $value) : null;
    }

    public static function mayRecord(User $actor): bool
    {
        return in_array($actor->role, [UserRole::Superadmin, UserRole::Finance], true);
    }

    /** Called when the cash for an order is recorded. Safe to call twice. */
    public function recordDue(Order $order): ?CommissionReceivable
    {
        $since = self::since();

        if ($since === null || ! $order->isCashOnDelivery() || $since->isFuture() || (float) $order->platform_fee_amount <= 0) {
            return null;
        }

        $receivable = CommissionReceivable::query()->firstOrCreate(['order_id' => $order->id], [
            'supplier_id' => $order->seller_id,
            // The cash the shop took was reduced by any promo code, which Aire carries out of this same commission.
            'amount' => number_format(max(0.0, (float) $order->platform_fee_amount - (float) $order->discount_amount), 2, '.', ''),
            'status' => 'due',
            'due_at' => now()->addDays(self::dueDays()),
        ]);

        if ($receivable->wasRecentlyCreated) {
            $total = $this->outstanding($order->seller_id);
            $message = "You collected the cash for order {$order->order_number}. Commission of UGX ".number_format((float) $receivable->amount)
                .' is due by '.$receivable->due_at->timezone('Africa/Kampala')->format('j M Y').'. Total you owe: UGX '.number_format($total).'.';
            DB::afterCommit(fn () => User::query()->find($order->seller_id)?->notify(new AppNotice('payments', 'Commission due', $message, '/seller/dashboard?view=finances')));
        }

        return $receivable;
    }

    public function outstanding(int $supplierId): float
    {
        return round((float) CommissionReceivable::query()->where('supplier_id', $supplierId)->whereIn('status', CommissionReceivable::OPEN)
            ->sum(DB::raw('amount - paid_amount - waived_amount')), 2);
    }

    /**
     * Suppliers who may not take another cash order. Empty unless blocking is switched on.
     *
     * @param  list<int>  $supplierIds
     * @return list<int>
     */
    public function blocked(array $supplierIds): array
    {
        $days = self::blockAfterDays();

        if ($days === null || $supplierIds === []) {
            return [];
        }

        return array_values(array_map('intval', CommissionReceivable::query()->whereIn('supplier_id', $supplierIds)->whereIn('status', CommissionReceivable::OPEN)
            ->where('due_at', '<', now()->subDays($days))->distinct()->pluck('supplier_id')->all()));
    }

    /** Records money received from a supplier and puts it against their oldest debts first. */
    public function recordPayment(User $actor, int $supplierId, float $amount, string $method, ?string $externalReference, string $note): CommissionPayment
    {
        abort_unless(self::mayRecord($actor), 403);

        if (! isset(self::METHODS[$method])) {
            throw ValidationException::withMessages(['method' => 'Choose how it was paid.']);
        }

        $externalReference = trim((string) $externalReference) === '' ? null : mb_substr(trim((string) $externalReference), 0, 100);

        if ($method !== 'offset' && $externalReference === null) {
            throw ValidationException::withMessages(['external_reference' => 'Enter the transaction or receipt number.']);
        }

        return DB::transaction(function () use ($actor, $supplierId, $amount, $method, $externalReference, $note): CommissionPayment {
            // One payment at a time per supplier, so two people can't pay or set off the same debt twice.
            $supplier = User::query()->whereKey($supplierId)->lockForUpdate()->firstOrFail();
            $owed = $this->outstanding($supplierId);
            $amount = round($amount, 2);

            if ($amount <= 0 || $amount > $owed + 0.001) {
                throw ValidationException::withMessages(['amount' => 'Enter an amount up to UGX '.number_format($owed, 2).'.']);
            }

            if ($externalReference !== null && CommissionPayment::query()->where('method', $method)->where('external_reference', $externalReference)->exists()) {
                throw ValidationException::withMessages(['external_reference' => 'This transaction number was already recorded.']);
            }

            if ($method === 'offset') {
                $payable = (float) $this->ledger->balance($supplier)['payable'];
                $reserved = (float) DB::table('payouts')->where('user_id', $supplierId)->whereIn('status', ['pending', 'on_hold'])->sum('amount');

                if ($amount > $payable - $reserved + 0.001) {
                    throw ValidationException::withMessages(['amount' => 'Only UGX '.number_format(max(0, $payable - $reserved), 2).' of released earnings can be set off.']);
                }
            }

            $payment = CommissionPayment::query()->create([
                'supplier_id' => $supplierId, 'amount' => number_format($amount, 2, '.', ''), 'method' => $method,
                'external_reference' => $externalReference, 'note' => $note, 'recorded_by' => $actor->id,
            ]);

            if ($method === 'offset') {
                LedgerEntry::query()->create([
                    'account_type' => LedgerService::ACCOUNT_SUPPLIER, 'user_id' => $supplierId, 'order_id' => null,
                    'source_type' => 'commission_payment', 'source_id' => $payment->id, 'entry_type' => 'commission_offset',
                    'amount' => number_format(-$amount, 2, '.', ''), 'currency' => (string) config('services.flutterwave.currency', 'UGX'),
                    'available_at' => now(), 'memo' => "Commission owed, {$payment->reference}",
                ]);
            }

            $left = $amount;

            foreach (CommissionReceivable::query()->where('supplier_id', $supplierId)->whereIn('status', CommissionReceivable::OPEN)->orderBy('due_at')->orderBy('id')->lockForUpdate()->get() as $debt) {
                if ($left <= 0.001) {
                    break;
                }

                $part = round(min($left, $debt->outstanding()), 2);
                $debt->paid_amount = number_format((float) $debt->paid_amount + $part, 2, '.', '');
                $this->close($debt);
                CommissionAllocation::query()->create(['commission_payment_id' => $payment->id, 'commission_receivable_id' => $debt->id, 'amount' => number_format($part, 2, '.', '')]);
                $left = round($left - $part, 2);
            }

            AdminAction::record($actor, 'commission_payment_recorded', $supplier, ['payment' => $payment->reference, 'amount' => $payment->amount, 'method' => $method], $payment, $note);
            DB::afterCommit(fn () => $supplier->notify(new AppNotice('payments', 'Commission payment recorded', 'UGX '.number_format($amount).' was recorded. You still owe UGX '.number_format($this->outstanding($supplierId)).'.', '/seller/dashboard?view=finances')));

            return $payment;
        });
    }

    /** Forgives what is still owed on one order. */
    public function waive(CommissionReceivable $receivable, User $actor, string $reason): void
    {
        abort_unless($actor->role === UserRole::Superadmin, 403);

        DB::transaction(function () use ($receivable, $actor, $reason): void {
            $debt = CommissionReceivable::query()->whereKey($receivable->id)->lockForUpdate()->firstOrFail();
            $left = $debt->outstanding();

            if (! in_array($debt->status, CommissionReceivable::OPEN, true) || $left <= 0) {
                throw ValidationException::withMessages(['receivable' => 'Nothing is owed on this order.']);
            }

            $debt->waived_amount = number_format((float) $debt->waived_amount + $left, 2, '.', '');
            $this->close($debt);
            AdminAction::record($actor, 'commission_waived', $debt->supplier, ['order' => $debt->order->order_number, 'amount' => number_format($left, 2, '.', '')], $debt, $reason);
        });
    }

    /** Tells each supplier with overdue commission, at most once every three days. */
    public function remind(): int
    {
        $due = CommissionReceivable::query()->whereIn('status', CommissionReceivable::OPEN)->where('due_at', '<', now())
            ->where(fn ($q) => $q->whereNull('reminded_at')->orWhere('reminded_at', '<', now()->subDays(3)));
        $suppliers = (clone $due)->distinct()->pluck('supplier_id');

        foreach ($suppliers as $id) {
            User::query()->find((int) $id)?->notify(new AppNotice('payments', 'Commission overdue', 'You owe UGX '.number_format($this->outstanding((int) $id)).' in commission, and some of it is past its due date.', '/seller/dashboard?view=finances'));
            (clone $due)->where('supplier_id', $id)->update(['reminded_at' => now()]);
        }

        return $suppliers->count();
    }

    private function close(CommissionReceivable $debt): void
    {
        $left = $debt->outstanding();
        $debt->status = $left > 0 ? 'part_paid' : ((float) $debt->paid_amount > 0 ? 'paid' : 'waived');
        $debt->settled_at = $left > 0 ? null : now();
        $debt->save();
    }
}
