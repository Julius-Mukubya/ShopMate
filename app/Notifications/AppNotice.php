<?php

namespace App\Notifications;

use App\Models\NotificationPreference;
use App\Models\User;
use Illuminate\Notifications\Notification;

/**
 * One in-app notice: an order moved, a refund was decided, a message came
 * in. Shown in the notifications menu. Email and SMS are not sent yet; the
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
    ];

    public function __construct(
        public readonly string $topic,
        public readonly string $title,
        public readonly string $message,
        public readonly ?string $url = null,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        if ($notifiable instanceof User) {
            $preference = NotificationPreference::query()
                ->where('user_id', $notifiable->id)
                ->where('topic', $this->topic)
                ->first();

            if ($preference !== null && ! $preference->in_app) {
                return [];
            }
        }

        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->topic,
            'title' => $this->title,
            'message' => $this->message,
            'url' => $this->url,
        ];
    }
}
