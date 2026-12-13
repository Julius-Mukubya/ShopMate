<?php

namespace App\Jobs;

use App\Models\SourcingRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\SourcingRequestService;
use App\Support\Workspace;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

/**
 * Tells one batch of traders about a request. A trader is recorded before they are told, and the record is
 * unique per request and kind, so a retried job, a second dispatch or a renewal never sends the same notice twice.
 * A trader who muted the topic is still recorded, and is simply not shown the notice (see AppNotice::via).
 */
class NotifyTraderBatch implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @param  list<int>  $userIds */
    public function __construct(public readonly int $requestId, public readonly string $kind, public readonly array $userIds) {}

    public function handle(SourcingRequestService $requests): void
    {
        $request = SourcingRequest::query()->find($this->requestId);

        if ($request === null || ! $request->acceptsOffers()) {
            return;
        }

        $title = $this->kind === 'new' ? 'New request: '.$request->title : 'Request open again: '.$request->title;
        $message = 'Wanted: '.$request->quantity.' × '.$request->title.' ('.$request->category.($request->subcategory ? ' / '.$request->subcategory : '').'). Open the request to see the photos and send an offer.';

        User::query()->whereIn('id', $this->userIds)->whereNull('suspended_at')->get()
            ->filter(fn (User $user): bool => $requests->mayOffer($user))
            ->each(function (User $user) use ($request, $title, $message): void {
                $first = DB::table('request_notifications')->insertOrIgnore([
                    'sourcing_request_id' => $request->id, 'user_id' => $user->id, 'kind' => $this->kind, 'created_at' => now(),
                ]);

                if ($first === 1) {
                    $user->notify(new AppNotice('requests', $title, $message, Workspace::requestUrl($user, $request->id)));
                }
            });
    }
}
