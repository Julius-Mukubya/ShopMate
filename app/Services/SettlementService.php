<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\AdminAction;
use App\Models\LedgerEntry;
use App\Models\Settlement;
use App\Models\User;
use App\Support\MoneyPolicy;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A settlement says what one paid order owes the supplier and broker, and
 * whether that may be paid out yet. Every settlement starts "held". Release
 * is a finance decision with a reason; nothing is released automatically.
 */
class SettlementService
{
    /** Why this settlement can't be released now, or null if it can. */
    public function releaseBlock(Settlement $settlement): ?string
    {
        $order = $settlement->order;

        if ($settlement->status !== 'held') {
            return 'Only a held settlement can be released.';
        }

        if ($order->status !== OrderStatus::Delivered) {
            return 'The order has not been delivered yet.';
        }

        // The cash was collected by the shop, not by Aire. How Aire collects its commission and how brokers
        // are paid from it have not been approved, so a cash on delivery settlement stays held until they are.
        if ($order->isCashOnDelivery() && ! LedgerService::codSettlementsApproved()) {
            return 'Settlements for cash on delivery orders stay held until the commission collection and broker payment policies are approved.';
        }

        if ($order->disputes()->whereNotIn('status', ['resolved', 'closed'])->exists()
            || $order->refunds()->whereIn('status', ['requested', 'approved'])->exists()
            || $order->returnRequests()->whereIn('status', ['requested', 'approved'])->exists()) {
            return 'The order has an open dispute, return or refund.';
        }

        $days = MoneyPolicy::releaseAfterDays();

        // No money is released before the waiting period has been agreed.
        if ($days === null) {
            return 'The waiting period after delivery has not been agreed yet. A superadmin sets it under Platform Settings.';
        }

        $deliveredAt = $order->delivery()->value('delivered_at') ?? $order->events()->where('to_status', OrderStatus::Delivered->value)->latest('id')->value('created_at');

        if ($deliveredAt !== null && now()->lt(Carbon::parse($deliveredAt)->addDays($days))) {
            return "Settlements are released {$days} days after delivery.";
        }

        return null;
    }

    public function release(Settlement $settlement, User $actor, string $reason): void
    {
        DB::transaction(function () use ($settlement, $actor, $reason): void {
            $locked = Settlement::query()->whereKey($settlement->id)->lockForUpdate()->firstOrFail();

            if (($block = $this->releaseBlock($locked)) !== null) {
                throw ValidationException::withMessages(['settlement' => $block]);
            }

            $locked->update(['status' => 'released', 'decided_by' => $actor->id, 'decided_at' => now(), 'note' => $reason]);

            LedgerEntry::query()->where('source_type', 'order')->where('source_id', $locked->order_id)
                ->whereIn('account_type', [LedgerService::ACCOUNT_SUPPLIER, LedgerService::ACCOUNT_BROKER])
                ->whereNull('available_at')
                ->get()
                ->each(fn (LedgerEntry $entry) => $entry->update(['available_at' => now()]));

            AdminAction::record($actor, 'settlement_released', $locked->order->seller, ['order' => $locked->order->order_number], $locked, $reason);
        });
    }

    public function hold(Settlement $settlement, User $actor, string $reason): void
    {
        if ($settlement->status !== 'released') {
            throw ValidationException::withMessages(['settlement' => 'This settlement is already held.']);
        }

        if (DB::table('payout_items')->join('ledger_entries', 'ledger_entries.id', '=', 'payout_items.ledger_entry_id')
            ->where('ledger_entries.source_type', 'order')->where('ledger_entries.source_id', $settlement->order_id)->exists()) {
            throw ValidationException::withMessages(['settlement' => 'This settlement has been paid out and can’t be held.']);
        }

        // The ledger dates stay as history; holding stops new payouts from it.
        $settlement->update(['status' => 'held', 'decided_by' => $actor->id, 'decided_at' => now(), 'note' => $reason]);
        AdminAction::record($actor, 'settlement_held', $settlement->order->seller, ['order' => $settlement->order->order_number], $settlement, $reason);
    }
}
