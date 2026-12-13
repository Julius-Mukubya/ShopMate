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
            'url' => $this->url(),
        ];
    }

    /** Where the applicant goes next: a broker applicant to the Broker Centre or the broker form, a supplier to the shop or the form. */
    private function url(): string
    {
        $approved = $this->application->status->value === 'approved';

        if ($this->application->kind === SupplierApplication::KIND_BROKER) {
            return $approved ? '/broker/dashboard' : '/become-broker';
        }

        return $approved ? '/seller/dashboard' : '/sell';
    }
}
