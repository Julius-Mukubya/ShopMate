<?php

namespace App\Push;

use App\Jobs\DeliverPush;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Hands a notice to the queue for background delivery. It never throws: the in-app notice
 * is stored first, and a push problem must not break the action that caused the notice.
 */
class PushChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notifiable instanceof User || ! $notification instanceof AppNotice) {
            return;
        }

        try {
            DeliverPush::dispatch($notifiable->id, $notification->id, $notification->toPush());
        } catch (Throwable $exception) {
            Log::warning('Push could not be queued.', ['user' => $notifiable->id, 'notice' => $notification->id, 'error' => $exception->getMessage()]);
        }
    }
}
