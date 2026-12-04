<?php

namespace App\Observers;

use App\Models\BrokerApplication;
use App\Models\PartnershipEvent;
use Illuminate\Support\Facades\Auth;

/** Requests, approvals, refusals and revocations of partnerships, as history. */
class PartnershipObserver
{
    public function created(BrokerApplication $partnership): void
    {
        $this->write($partnership, 'requested', null);
    }

    public function updated(BrokerApplication $partnership): void
    {
        if ($partnership->wasChanged('status')) {
            $this->write($partnership, 'status_changed', (string) $partnership->getRawOriginal('status'));
        }
    }

    private function write(BrokerApplication $partnership, string $type, ?string $from): void
    {
        $actor = Auth::id();

        PartnershipEvent::query()->create([
            'broker_application_id' => $partnership->id,
            'actor_id' => is_int($actor) ? $actor : null,
            'type' => $type,
            'from_status' => $from,
            'to_status' => $partnership->status->value,
            'note' => $partnership->review_note,
        ]);
    }
}
