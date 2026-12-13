<?php

namespace App\Jobs;

use App\Models\SourcingRequest;
use App\Services\RequestMatchingService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Finds every trader a request is relevant to and hands them to batch jobs, so a large audience is told
 * in small queued pieces rather than in one long request. There is no cap on the audience.
 */
class NotifyMatchingTraders implements ShouldQueue
{
    use Queueable;

    public const BATCH_SIZE = 200;

    public int $tries = 3;

    /** @param  string  $kind  "new", or "renewed-N" for the Nth renewal; one notice per trader per kind */
    public function __construct(public readonly int $requestId, public readonly string $kind = 'new') {}

    public function handle(RequestMatchingService $matching): void
    {
        $request = SourcingRequest::query()->with('buyer:id,name')->find($this->requestId);

        if ($request === null || ! $request->acceptsOffers()) {
            return;
        }

        foreach (array_chunk($matching->eligibleTraderIds($request), self::BATCH_SIZE) as $ids) {
            NotifyTraderBatch::dispatch($this->requestId, $this->kind, $ids);
        }
    }
}
