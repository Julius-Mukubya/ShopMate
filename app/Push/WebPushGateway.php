<?php

namespace App\Push;

use App\Models\PushSubscription;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class WebPushGateway implements PushGateway
{
    public function available(): bool
    {
        return filled(config('push.public_key')) && filled(config('push.private_key'));
    }

    public function send(PushSubscription $subscription, array $payload): PushResult
    {
        if (! $this->available()) {
            return PushResult::failed(null, 'Push is not configured.');
        }

        try {
            $client = new WebPush(['VAPID' => [
                'subject' => (string) config('push.subject'),
                'publicKey' => (string) config('push.public_key'),
                'privateKey' => (string) config('push.private_key'),
            ]], ['TTL' => (int) config('push.ttl')]);

            $report = $client->sendOneNotification(
                Subscription::create([
                    'endpoint' => $subscription->endpoint,
                    'publicKey' => $subscription->public_key,
                    'authToken' => $subscription->auth_token,
                    'contentEncoding' => $subscription->content_encoding,
                ]),
                json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}',
            );
        } catch (Throwable $exception) {
            return PushResult::failed(null, mb_substr($exception->getMessage(), 0, 200));
        }

        $status = $report->getResponse()?->getStatusCode();

        if ($report->isSuccess()) {
            return PushResult::delivered($status);
        }

        // 404 and 410 mean the browser has dropped this subscription for good.
        return $report->isSubscriptionExpired() || in_array($status, [404, 410], true)
            ? PushResult::gone($status, $report->getReason())
            : PushResult::failed($status, mb_substr((string) $report->getReason(), 0, 200));
    }
}
