<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\AdminAction;
use App\Models\Dispute;
use App\Models\DisputeEvidence;
use App\Models\Order;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\BrokerNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Returns and disputes. A customer asks; the supplier answers a return;
 * staff settle disputes. A decision that needs money back creates a refund
 * request, which finance decides; nothing is paid automatically.
 */
class DisputeService
{
    public const REASONS = [
        'not_received' => 'Not received',
        'not_as_described' => 'Not as described',
        'damaged' => 'Damaged or faulty',
        'wrong_item' => 'Wrong item',
        'other' => 'Something else',
    ];

    public const RESOLUTIONS = [
        'refund' => 'Refund the customer',
        'partial_refund' => 'Partial refund',
        'no_action' => 'No action: the order stands',
        'replacement' => 'Supplier sends a replacement',
    ];

    public function __construct(private readonly RefundService $refunds) {}

    public function requestReturn(Order $order, User $buyer, int $quantity, string $reason): ReturnRequest
    {
        $this->ensureBuyer($order, $buyer);

        if ($order->status !== OrderStatus::Delivered) {
            throw ValidationException::withMessages(['return' => 'A return can be asked for once the order is delivered.']);
        }

        if ($order->returnRequests()->whereIn('status', ['requested', 'approved'])->exists()) {
            throw ValidationException::withMessages(['return' => 'There is already an open return for this order.']);
        }

        if ($quantity < 1 || $quantity > $order->quantity) {
            throw ValidationException::withMessages(['quantity' => 'Choose between 1 and '.$order->quantity.'.']);
        }

        $return = ReturnRequest::query()->create([
            'order_id' => $order->id, 'requested_by' => $buyer->id, 'quantity' => $quantity, 'reason' => $reason, 'status' => 'requested',
        ]);

        $order->seller->notify(new AppNotice('disputes', "Return asked for order {$order->order_number}", $reason, '/seller/dashboard?view=orders'));
        BrokerNotice::ofOrder($order, 'disputes', "Return asked for order {$order->order_number}", $reason);

        return $return;
    }

    /** The supplier (or staff) accepts or refuses a return. */
    public function decideReturn(ReturnRequest $return, User $actor, bool $approve, string $note): void
    {
        $order = $return->order;
        abort_unless($actor->id === $order->seller_id || $actor->isStaff(), 403);

        DB::transaction(function () use ($return, $actor, $approve, $note): void {
            $locked = ReturnRequest::query()->whereKey($return->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'requested') {
                throw ValidationException::withMessages(['return' => 'This return has already been decided.']);
            }

            $locked->update(['status' => $approve ? 'approved' : 'refused', 'decided_by' => $actor->id, 'decided_at' => now(), 'decision_note' => $note]);

            if ($actor->isStaff()) {
                AdminAction::record($actor, 'return_decided', $locked->order->buyer, ['approved' => $approve], $locked, $note);
            }
        });

        BrokerNotice::ofOrder($order, 'disputes',
            $approve ? "Return accepted for order {$order->order_number}" : "Return refused for order {$order->order_number}",
            $approve ? 'The customer will send the item back. A refund is decided once it arrives.' : $note);

        $order->buyer->notify(new AppNotice('disputes',
            $approve ? "Your return for {$order->order_number} was accepted" : "Your return for {$order->order_number} was refused",
            $approve ? 'Follow the supplier’s instructions to send the item back. A refund is decided once it arrives.' : $note.' You can open a dispute if you disagree.',
            '/orders'));
    }

    public function open(Order $order, User $buyer, string $reason, string $description): Dispute
    {
        $this->ensureBuyer($order, $buyer);

        if ($order->payment_status !== PaymentStatus::Successful) {
            throw ValidationException::withMessages(['dispute' => 'Only a paid order can be disputed.']);
        }

        if (! array_key_exists($reason, self::REASONS)) {
            throw ValidationException::withMessages(['reason' => 'Choose a reason.']);
        }

        if ($order->disputes()->whereNotIn('status', ['resolved', 'closed'])->exists()) {
            throw ValidationException::withMessages(['dispute' => 'This order already has an open dispute.']);
        }

        return DB::transaction(function () use ($order, $buyer, $reason, $description): Dispute {
            $dispute = Dispute::query()->create([
                'order_id' => $order->id, 'opened_by' => $buyer->id, 'reason' => $reason, 'description' => $description, 'status' => 'open',
            ]);

            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== OrderStatus::Cancelled) {
                $locked->status = OrderStatus::Disputed;
                $locked->save();
            }

            BrokerNotice::ofOrder($order, 'disputes', "Dispute opened on order {$order->order_number}", $reason);

            $sellerId = $order->seller_id;
            $number = $order->order_number;
            $label = self::REASONS[$reason];
            DB::afterCommit(fn () => User::query()->find($sellerId)?->notify(new AppNotice('disputes', "Dispute opened on order {$number}", $label, '/seller/dashboard?view=orders')));

            return $dispute;
        });
    }

    public function addEvidence(Dispute $dispute, User $user, string $body): DisputeEvidence
    {
        $order = $dispute->order;
        abort_unless(in_array($user->id, [$order->buyer_id, $order->seller_id], true) || $user->isStaff(), 403);

        if (in_array($dispute->status, ['resolved', 'closed'], true)) {
            throw ValidationException::withMessages(['body' => 'This dispute is closed.']);
        }

        return DisputeEvidence::query()->create(['dispute_id' => $dispute->id, 'user_id' => $user->id, 'body' => $body]);
    }

    public function assign(Dispute $dispute, User $staff): void
    {
        $dispute->update(['assigned_to' => $staff->id, 'status' => $dispute->status === 'open' ? 'investigating' : $dispute->status]);
        AdminAction::record($staff, 'dispute_assigned', $dispute->order->buyer, [], $dispute);
    }

    /** Staff settle the dispute. A refund resolution creates a refund request for finance. */
    public function resolve(Dispute $dispute, User $staff, string $resolution, string $note, ?string $refundAmount = null): void
    {
        if (! array_key_exists($resolution, self::RESOLUTIONS)) {
            throw ValidationException::withMessages(['resolution' => 'Choose a resolution.']);
        }

        DB::transaction(function () use ($dispute, $staff, $resolution, $note, $refundAmount): void {
            $locked = Dispute::query()->whereKey($dispute->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, ['resolved', 'closed'], true)) {
                throw ValidationException::withMessages(['dispute' => 'This dispute is already resolved.']);
            }

            $order = $locked->order;
            $refund = null;

            if (in_array($resolution, ['refund', 'partial_refund'], true)) {
                $amount = $resolution === 'refund' ? (string) $order->gross_amount : (string) $refundAmount;
                $refund = $this->refunds->request($order, $staff, $amount, "Dispute #{$locked->id}: {$note}");
            }

            $locked->update([
                'status' => 'resolved', 'resolution' => $resolution, 'resolution_note' => $note,
                'decided_by' => $staff->id, 'resolved_at' => now(), 'refund_id' => $refund?->id,
            ]);

            // The order returns to where it was before the dispute, as far as we know it.
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($lockedOrder->status === OrderStatus::Disputed) {
                $previous = $lockedOrder->events()->where('to_status', OrderStatus::Disputed->value)->latest('id')->value('from_status');
                $lockedOrder->status = OrderStatus::tryFrom((string) $previous) ?? OrderStatus::Delivered;
                $lockedOrder->save();
            }

            AdminAction::record($staff, 'dispute_resolved', $order->buyer, ['resolution' => $resolution, 'order' => $order->order_number], $locked, $note);
        });

        BrokerNotice::ofOrder($dispute->order, 'disputes', "Dispute on {$dispute->order->order_number} resolved", self::RESOLUTIONS[$resolution].'. '.$note);

        foreach ([[$dispute->order->buyer, '/orders'], [$dispute->order->seller, '/seller/dashboard?view=orders']] as [$party, $url]) {
            $party->notify(new AppNotice('disputes', "Dispute on {$dispute->order->order_number} resolved", self::RESOLUTIONS[$resolution].'. '.$note, $url));
        }
    }

    private function ensureBuyer(Order $order, User $buyer): void
    {
        abort_unless($order->buyer_id === $buyer->id, 403);
    }
}
