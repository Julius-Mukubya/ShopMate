<?php

namespace App\Notifications;

use App\Models\NotificationPreference;
use App\Models\PushSubscription;
use App\Models\User;
use App\Push\PushChannel;
use Illuminate\Notifications\Notification;

/**
 * One in-app notice: an order moved, a refund was decided, a message came
 * in. Shown in the notifications menu. Push to a closed browser is optional and queued; email and SMS are not sent yet; the
 * preference columns exist so they can be added without a schema change.
 */
class AppNotice extends Notification
{
    public const TOPICS = [
        'orders' => 'Orders and deliveries',
        'payments' => 'Payments, refunds and payouts',
        'disputes' => 'Returns and disputes',
        'messages' => 'Messages',
        'applications' => 'Applications and verification',
        'moderation' => 'Products and reviews',
        'requests' => 'Product requests',
        'announcements' => 'Announcements',
        'support' => 'Support tickets',
        'reviews' => 'Reviews and ratings',
        'issues' => 'Reported issues',
    ];

    /** Topics a person cannot switch off in the app: they are about money, orders and their account. */
    public const ESSENTIAL = ['orders', 'payments', 'disputes', 'applications', 'support'];

    /** Topics whose text is kept off a locked screen: a push says only that there is an update. */
    private const PRIVATE_TOPICS = ['payments', 'disputes', 'messages', 'support', 'issues'];

    public function __construct(
        public readonly string $topic,
        public readonly string $title,
        public readonly string $message,
        public readonly ?string $url = null,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if (! $notifiable instanceof User) {
            return $channels;
        }

        $preference = NotificationPreference::query()
            ->where('user_id', $notifiable->id)
            ->where('topic', $this->topic)
            ->first();

        if ($preference !== null && ! $preference->in_app && ! in_array($this->topic, self::ESSENTIAL, true)) {
            return [];
        }

        $pushWanted = $preference === null || $preference->push;

        if ($pushWanted && PushSubscription::query()->active()->where('user_id', $notifiable->id)->exists()) {
            $channels[] = PushChannel::class;
        }

        return $channels;
    }

    /**
     * The payload a device receives. It carries only what is needed to show the notice and open it.
     *
     * @return array{title: string, body: string, url: string, tag: string, topic: string}
     */
    public function toPush(): array
    {
        return [
            'title' => mb_substr($this->title, 0, 80),
            'body' => in_array($this->topic, self::PRIVATE_TOPICS, true) ? 'You have a new update. Open Aire to read it.' : mb_substr($this->message, 0, 140),
            'url' => $this->localUrl() ?? '/notifications/history',
            'tag' => (string) $this->id,
            'topic' => $this->topic,
        ];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->topic,
            'title' => $this->title,
            'message' => $this->message,
            'url' => $this->localUrl(),
        ];
    }

    /** Only a path on this site is ever kept as a link; an outside address or a protocol-relative one is dropped. */
    private function localUrl(): ?string
    {
        $url = $this->url;

        return $url !== null && str_starts_with($url, '/') && ! str_starts_with($url, '//') && ! str_contains($url, '\\') ? $url : null;
    }
}
