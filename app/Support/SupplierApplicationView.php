<?php

namespace App\Support;

use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Models\SupplierApplicationEvent;
use App\Services\SupplierApplicationService;

/**
 * An application as the screens need it: one shape for the applicant and a
 * fuller one for the administrator.
 */
class SupplierApplicationView
{
    /** What happened, in words the applicant sees. */
    private const APPLICANT_EVENTS = [
        'submitted' => 'Application sent',
        'resubmitted' => 'Updated application sent',
        'changes_requested' => 'More information needed',
        'approved' => 'Approved',
        'rejected' => 'Not approved',
    ];

    /** @return array<string, mixed> */
    public static function forApplicant(SupplierApplication $application, bool $withProblems = false): array
    {
        $application->loadMissing(['documents', 'events']);

        return [
            ...self::fields($application),
            'reference' => $application->reference,
            'status' => $application->status->value,
            'statusLabel' => $application->status->label(),
            'editable' => $application->status->isEditable(),
            'currentStep' => $application->current_step,
            'reviewNote' => $application->review_note,
            'submittedAt' => $application->submitted_at?->toIso8601String(),
            'decidedAt' => $application->decided_at?->toIso8601String(),
            'logoUrl' => $application->logoUrl(),
            'documents' => $application->documents->map(fn (SupplierApplicationDocument $document): array => [
                'id' => $document->id,
                'type' => $document->type,
                'name' => $document->original_name,
                'isImage' => $document->isImage(),
                'url' => route('sell.documents.show', $document),
            ])->values()->all(),
            'timeline' => $application->events
                ->filter(fn (SupplierApplicationEvent $event): bool => isset(self::APPLICANT_EVENTS[$event->type]))
                ->map(fn (SupplierApplicationEvent $event): array => [
                    'label' => self::APPLICANT_EVENTS[$event->type],
                    'note' => in_array($event->type, ['changes_requested', 'rejected', 'approved'], true) ? $event->note : null,
                    'at' => $event->created_at?->toIso8601String(),
                ])->values()->all(),
            'problems' => $withProblems ? app(SupplierApplicationService::class)->problems($application) : [],
        ];
    }

    /** @return array<string, mixed> */
    public static function forAdmin(SupplierApplication $application): array
    {
        $application->loadMissing(['documents', 'events.actor:id,name', 'user']);
        $user = $application->user;

        return [
            ...self::fields($application),
            'id' => $application->id,
            'reference' => $application->reference,
            'status' => $application->status->value,
            'statusLabel' => $application->status->label(),
            'submittedAt' => $application->submitted_at?->toIso8601String(),
            'decidedAt' => $application->decided_at?->toIso8601String(),
            'reviewNote' => $application->review_note,
            'termsAcceptedAt' => $application->terms_accepted_at?->toIso8601String(),
            'termsVersion' => $application->terms_version,
            'phoneVerified' => $application->phone_verified,
            'logoUrl' => $application->logoUrl(),
            'applicant' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'mobile' => $user->mobile_number,
                'role' => $user->role->label(),
                'joinedAt' => $user->created_at?->toDateString(),
            ],
            'canDecide' => $application->status->value === 'submitted',
            'documents' => $application->documents->map(fn (SupplierApplicationDocument $document): array => [
                'id' => $document->id,
                'type' => $document->type,
                'label' => SupplierDocuments::TYPES[$document->type]['label'] ?? $document->type,
                'name' => $document->original_name,
                'isImage' => $document->isImage(),
                'size' => $document->size,
                'url' => route('admin.supplier-applications.documents.show', [$application, $document]),
            ])->values()->all(),
            'events' => $application->events->map(fn (SupplierApplicationEvent $event): array => [
                'type' => $event->type,
                'actor' => $event->actor?->name,
                'from' => $event->from_status,
                'to' => $event->to_status,
                'note' => $event->note,
                'meta' => $event->meta,
                'at' => $event->created_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }

    /**
     * The answers themselves, as the form uses them.
     *
     * @return array<string, mixed>
     */
    public static function fields(SupplierApplication $application): array
    {
        return [
            'shopName' => $application->shop_name,
            'businessPhone' => $application->business_phone,
            'category' => $application->category,
            'operationType' => $application->operation_type,
            'description' => $application->description,
            'businessEmail' => $application->business_email,
            'socialLinks' => (object) ($application->social_links ?? []),
            'district' => $application->district,
            'town' => $application->town,
            'street' => $application->street,
            'address' => $application->address,
            'latitude' => $application->latitude !== null ? (float) $application->latitude : null,
            'longitude' => $application->longitude !== null ? (float) $application->longitude : null,
            'legalName' => $application->legal_name,
            'dateOfBirth' => $application->date_of_birth?->toDateString(),
            'nationality' => $application->nationality,
            'relationship' => $application->relationship,
            'idType' => $application->id_type,
            'idNumber' => $application->id_number,
            'isRegistered' => $application->is_registered,
            'registeredName' => $application->registered_name,
            'registrationNumber' => $application->registration_number,
            'tin' => $application->tin,
            'licences' => $application->licences,
        ];
    }
}
