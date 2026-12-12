<?php

namespace App\Services;

use App\Models\AdminAction;
use App\Models\LedgerEntry;
use App\Models\Payout;
use App\Models\PayoutItem;
use App\Models\User;
use App\Support\MoneyPolicy;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Payouts are paid from released ledger entries only, and each entry is
 * paid once. Requests stay closed until payouts are enabled in settings.
 */
class PayoutService
{
    public function __construct(private readonly LedgerService $ledger) {}

    public function request(User $user, float $amount, string $method): Payout
    {
        if (! MoneyPolicy::payoutsEnabled()) {
            throw ValidationException::withMessages(['amount' => 'Payouts are paused while we set up verified earnings balances.']);
        }

        return DB::transaction(function () use ($user, $amount, $method): Payout {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $payable = (float) $this->ledger->balance($user)['payable'];
            $pending = (float) Payout::query()->where('user_id', $user->id)->whereIn('status', ['pending', 'on_hold'])->sum('amount');
            $minimum = MoneyPolicy::minimumPayout();

            if ($amount <= 0 || $amount > $payable - $pending + 0.001) {
                throw ValidationException::withMessages(['amount' => 'You can request up to '.number_format(max(0, $payable - $pending)).' now.']);
            }

            if ($minimum !== null && $amount < $minimum) {
                throw ValidationException::withMessages(['amount' => 'The smallest payout is '.number_format($minimum).'.']);
            }

            return Payout::query()->create([
                'user_id' => $user->id,
                'amount' => number_format($amount, 2, '.', ''),
                'method' => $method,
                'status' => 'pending',
                'payout_account_id' => $user->payoutAccounts()->where('is_default', true)->value('id'),
            ]);
        });
    }

    /**
     * Finance has sent the money; records which released entries it paid.
     */
    public function markPaid(Payout $payout, User $actor, string $reference, string $note): void
    {
        if (! MoneyPolicy::payoutsEnabled()) {
            throw ValidationException::withMessages(['payout' => 'Payout approval is paused until balances can be verified.']);
        }

        DB::transaction(function () use ($payout, $actor, $reference, $note): void {
            $locked = Payout::query()->whereKey($payout->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'pending') {
                throw ValidationException::withMessages(['payout' => 'Only a pending payout can be paid.']);
            }

            $left = (float) $locked->amount;
            // Cash on delivery money is never paid out while Aire has not received it.
            $entries = LedgerService::heldByAire(LedgerEntry::query())->where('user_id', $locked->user_id)
                ->whereNotNull('available_at')->where('available_at', '<=', now())
                ->where('amount', '>', 0)
                ->whereNotExists(fn ($q) => $q->from('payout_items')->whereColumn('payout_items.ledger_entry_id', 'ledger_entries.id'))
                ->orderBy('id')->get();

            $chosen = [];
            foreach ($entries as $entry) {
                if ($left <= 0.001) {
                    break;
                }
                $chosen[] = $entry;
                $left -= (float) $entry->amount;
            }

            // Each entry is paid whole and once, so the amount must add up exactly.
            if (abs($left) > 0.001) {
                throw ValidationException::withMessages(['payout' => 'The amount does not match whole released earnings, so it can’t be paid as requested.']);
            }

            foreach ($chosen as $entry) {
                PayoutItem::query()->create(['payout_id' => $locked->id, 'ledger_entry_id' => $entry->id, 'amount' => $entry->amount]);
            }

            $locked->update(['status' => 'paid', 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'paid_at' => now(), 'reference' => $reference, 'note' => $note]);
            AdminAction::record($actor, 'payout_paid', $locked->user, ['amount' => $locked->amount], $locked, $note);
        });
    }

    public function hold(Payout $payout, User $actor, ?string $reason): void
    {
        $payout->update(['status' => 'on_hold', 'reviewed_by' => $actor->id, 'reviewed_at' => now(), 'note' => $reason]);
        AdminAction::record($actor, 'payout_held', $payout->user, ['amount' => $payout->amount], $payout, $reason);
    }
}
