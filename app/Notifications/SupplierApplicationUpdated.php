<?php

namespace App\Notifications;

use App\Models\SupplierApplication;
use Illuminate\Notifications\Notification;

/**
 * Tells an applicant, in the app, that something happened to their application.
 */
class SupplierApplicationUpdated extends Notification
{
    public function __construct(
        private readonly SupplierApplication $application,
        private readonly string $title,
        private readonly string $message,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toArray(object $notifiable): array
    {
        return [
            'kind' => 'supplier_application',
            'reference' => $this->application->reference,
            'status' => $this->application->status->value,
            'title' => $this->title,
            'message' => $this->message,
            'url' => $this->application->status->value === 'approved' ? '/seller/dashboard' : '/sell',
        ];
    }
}
