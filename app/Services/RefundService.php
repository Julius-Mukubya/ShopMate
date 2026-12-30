<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Models\AdminAction;
use App\Models\Order;
use App\Models\Refund;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\BrokerNotice;
use App\Support\MoneyPolicy;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Refunds are requested, decided by finance, and then recorded as completed
 * once finance has returned the money with the provider. Nothing here
 * sends money; the provider refund is a separate, manual step.
 */
class RefundService
{
    public function __construct(private readonly LedgerService $ledger) {}

    public function request(Order $order, ?User $requester, string $amount, string $reason): Refund
    {
        if ($order->payment_status !== PaymentStatus::Successful) {
            throw ValidationException::withMessages(['refund' => 'Only a paid order can be refunded.']);
        }

        return DB::transaction(function () use ($order, $requester, $amount, $reason): Refund {
            Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            $already = (float) $order->refunds()->whereIn('status', ['requested', 'approved', 'completed'])->sum('amount');

            if ((float) $amount <= 0 || $already + (float) $amount > (float) $order->payableAmount() + 0.001) {
                throw ValidationException::withMessages(['amount' => 'The refund can’t be more than what is left of the amount paid.']);
            }

            return Refund::query()->create([
                'order_id' => $order->id,
                'requested_by' => $requester?->id,
                'amount' => number_format((float) $amount, 2, '.', ''),
                'currency' => $order->currency,
                'reason' => $reason,
                'status' => 'requested',
            ]);
        });
    }

    public function approve(Refund $refund, User $actor, string $costBearer, string $note): void
    {
        if (! in_array($costBearer, MoneyPolicy::COST_BEARERS, true)) {
            throw ValidationException::withMessages(['cost_bearer' => 'Choose who bears the cost of this refund.']);
        }

        if ($costBearer === 'broker' && $refund->order->broker_id === null) {
            throw ValidationException::withMessages(['cost_bearer' => 'This order had no broker.']);
        }

        $this->decide($refund, $actor, 'approved', $note, ['cost_bearer' => $costBearer], 'refund_approved');
    }

    public function reject(Refund $refund, User $actor, string $note): void
    {
        $this->decide($refund, $actor, 'rejected', $note, [], 'refund_rejected');
    }

    /** Finance has returned the money with the provider; records it and its cost. */
    public function complete(Refund $refund, User $actor, string $providerReference, string $note): void
    {
        DB::transaction(function () use ($refund, $actor, $providerReference, $note): void {
            $locked = Refund::query()->whereKey($refund->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'approved') {
                throw ValidationException::withMessages(['refund' => 'Only an approved refund can be recorded as completed.']);
            }

            $locked->update(['status' => 'completed', 'provider_reference' => $providerReference, 'completed_at' => now(), 'decision_note' => $note]);

            $account = match ($locked->cost_bearer) {
                'supplier' => LedgerService::ACCOUNT_SUPPLIER,
                'broker' => LedgerService::ACCOUNT_BROKER,
                default => LedgerService::ACCOUNT_PLATFORM,
            };
            $this->ledger->recordRefund($locked->order, $locked->id, [$account => $locked->amount]);

            $settlement = $locked->order->settlement;
            $settlement?->update(['refunded_amount' => number_format((float) $settlement->refunded_amount + (float) $locked->amount, 2, '.', '')]);

            AdminAction::record($actor, 'refund_completed', $locked->order->buyer, ['order' => $locked->order->order_number, 'amount' => $locked->amount], $locked, $note);

            if ($locked->cost_bearer === 'broker') {
                BrokerNotice::ofOrder($locked->order, 'payments', "Refund recorded on order {$locked->order->order_number}", "A refund of {$locked->currency} {$locked->amount} was charged to your earnings.", 'earnings');
            }
        });

        $this->notify($refund->refresh(), 'Your refund was sent', "We returned {$refund->currency} {$refund->amount} for order {$refund->order->order_number}.");
    }

    /** @param  array<string, string>  $extra */
    private function decide(Refund $refund, User $actor, string $to, string $note, array $extra, string $action): void
    {
        DB::transaction(function () use ($refund, $actor, $to, $note, $extra, $action): void {
            $locked = Refund::query()->whereKey($refund->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'requested') {
                throw ValidationException::withMessages(['refund' => 'This refund has already been decided.']);
            }

            $locked->update([...$extra, 'status' => $to, 'decided_by' => $actor->id, 'decided_at' => now(), 'decision_note' => $note]);
            AdminAction::record($actor, $action, $locked->order->buyer, ['order' => $locked->order->order_number, 'amount' => $locked->amount], $locked, $note);
        });

        $refund->refresh();
        $this->notify($refund, $to === 'approved' ? 'Your refund was approved' : 'Your refund was not approved',
            $to === 'approved' ? "We will return {$refund->currency} {$refund->amount} for order {$refund->order->order_number}." : $note);
    }

    private function notify(Refund $refund, string $title, string $message): void
    {
        $refund->order->buyer->notify(new AppNotice('payments', $title, $message, '/orders'));
    }
}
