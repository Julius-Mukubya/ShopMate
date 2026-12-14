<?php

namespace App\Jobs;

use App\Models\PushSubscription;
use App\Push\PushGateway;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * Sends one notice to every active device of one person. A device that already received this
 * notice is skipped when the job is retried, so a retry never sends a second copy.
 */
class DeliverPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [30, 180];

    /**
     * @param  array<string, mixed>  $payload
     */
    public function __construct(public readonly int $userId, public readonly string $noticeId, public readonly array $payload) {}

    public function handle(PushGateway $gateway): void
    {
        if (! $gateway->available()) {
            return;
        }

        $retry = 0;
        // A device is only blamed when the last try fails; a retry that is still to come may well succeed.
        $final = $this->job === null || $this->attempts() >= $this->tries;

        PushSubscription::query()->active()->where('user_id', $this->userId)->get()->each(function (PushSubscription $subscription) use ($gateway, &$retry, $final): void {
            $key = "push:{$this->noticeId}:{$subscription->id}";

            if (Cache::has($key)) {
                return;
            }

            $result = $gateway->send($subscription, $this->payload);

            if ($result->isDelivered()) {
                Cache::put($key, true, now()->addDay());
                $subscription->forceFill(['failures' => 0, 'last_success_at' => now(), 'last_failure' => null])->save();

                return;
            }

            if ($result->isGone()) {
                Log::info('Push device removed: the push service reported it gone.', ['subscription' => $subscription->id, 'status' => $result->status]);
                $subscription->delete();

                return;
            }

            $failures = $final ? $subscription->failures + 1 : $subscription->failures;
            $subscription->forceFill([
                'failures' => $failures,
                'last_failure_at' => now(),
                'last_failure' => mb_substr(($result->status !== null ? "HTTP {$result->status}: " : '').(string) $result->reason, 0, 250),
                'disabled_at' => $final && $failures >= (int) config('push.max_failures') ? now() : null,
            ])->save();
            Log::warning('Push delivery failed.', ['subscription' => $subscription->id, 'status' => $result->status, 'reason' => $result->reason, 'failures' => $failures]);
            $retry++;
        });

        if ($retry > 0 && $this->attempts() < $this->tries) {
            throw new RuntimeException("{$retry} push deliveries failed; retrying.");
        }
    }

    public function failed(Throwable $exception): void
    {
        Log::error('Push job failed.', ['user' => $this->userId, 'notice' => $this->noticeId, 'error' => $exception->getMessage()]);
    }
}
