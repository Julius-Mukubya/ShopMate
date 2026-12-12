<?php

namespace App\Services;

use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\BrokerProfile;
use App\Models\DocumentReview;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Models\SupportCase;
use App\Models\User;
use App\Notifications\SupplierApplicationUpdated;
use App\Support\BusinessAccess;
use App\Support\UgandanPhone;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Broker onboarding. It reuses the application, document, event and
 * notification infrastructure of supplier onboarding, but it is its own
 * process: its own form, its own required papers, and an approval that
 * creates a broker profile and never a shop.
 */
class BrokerOnboardingService
{
    /** Papers a broker application needs. */
    public const REQUIRED_DOCUMENTS = ['id_front'];

    public function __construct(
        private readonly SupplierApplicationService $applications,
        private readonly SupplierDocumentStore $documents,
    ) {}

    /** The person's latest broker application, if any. */
    public function current(User $user): ?SupplierApplication
    {
        return $user->brokerOnboardingApplications()->latest('id')->first();
    }

    /** Why this account may not send a broker application, or null if it may. */
    public static function block(User $user): ?string
    {
        if (! in_array($user->role, [UserRole::Customer, UserRole::Broker], true) || $user->isStaff()) {
            return $user->canSell() ? 'This is a supplier account. An account can be a supplier or a broker, not both.' : 'Staff accounts cannot sell on Aire.';
        }

        if ($user->canBroker()) {
            return 'This account is already a broker.';
        }

        return BusinessAccess::brokerApprovalBlock($user);
    }

    /**
     * Sends (or re-sends after "changes requested") a broker application.
     *
     * @param  array{display_name: string, phone: string, district: string, town: string, plan?: string|null, id_type: string, id_number: string}  $data
     */
    public function submit(User $user, array $data, ?UploadedFile $idFront, bool $acceptedTerms): SupplierApplication
    {
        if (! $acceptedTerms) {
            throw ValidationException::withMessages(['terms' => 'Accept the broker terms to send your application.']);
        }

        if (($reason = self::block($user)) !== null) {
            throw ValidationException::withMessages(['application' => $reason]);
        }

        return DB::transaction(function () use ($user, $data, $idFront): SupplierApplication {
            $application = $this->current($user);

            if ($application !== null && in_array($application->status, [SupplierApplicationStatus::Submitted], true)) {
                throw ValidationException::withMessages(['application' => 'Your broker application is already with our team.']);
            }

            $resubmit = $application !== null && $application->status->isEditable();

            if (! $resubmit) {
                $application = new SupplierApplication([
                    'user_id' => $user->id,
                    'kind' => SupplierApplication::KIND_BROKER,
                ]);
            }

            $before = $resubmit ? $application->status : null;

            $application->forceFill([
                'status' => SupplierApplicationStatus::Submitted,
                'shop_name' => $data['display_name'],
                'business_phone' => UgandanPhone::normalize($data['phone']) ?? $data['phone'],
                'district' => $data['district'],
                'town' => $data['town'],
                'description' => $data['plan'] ?? null,
                'legal_name' => $user->name,
                'id_type' => $data['id_type'],
                'id_number' => $data['id_number'],
                'phone_verified' => $user->mobile_verified_at !== null,
                'terms_accepted_at' => now(),
                'terms_version' => SupplierApplication::TERMS_VERSION,
                'submitted_at' => now(),
                'review_note' => null,
                'current_step' => 1,
            ])->save();

            if ($idFront !== null) {
                foreach ($application->documents()->where('type', 'id_front')->get() as $old) {
                    $this->documents->delete($old);
                }
                $this->documents->store($application, 'id_front', $idFront);
            }

            if ($application->documents()->where('type', 'id_front')->doesntExist()) {
                throw ValidationException::withMessages(['id_front' => 'Add a photo of the front of your ID.']);
            }

            $this->applications->record($application, $user, $resubmit ? 'resubmitted' : 'submitted', $before, SupplierApplicationStatus::Submitted);

            // This replaces the older request sent as a support case.
            SupportCase::query()->where('user_id', $user->id)
                ->where('subject', BusinessAccess::BROKER_REQUEST)
                ->whereIn('status', ['open', 'investigating'])
                ->update(['status' => 'resolved']);

            $user->notify(new SupplierApplicationUpdated(
                $application,
                'Application received',
                "We have your broker application {$application->reference}. We will tell you what we decide.",
            ));

            return $application;
        });
    }

    /** Approves a broker application: broker access and a broker profile, never a shop. */
    public function approve(SupplierApplication $application, User $admin, ?string $note): void
    {
        abort_unless($application->kind === SupplierApplication::KIND_BROKER, 422);

        $this->applications->decide($application, $admin, SupplierApplicationStatus::Approved, 'approved', $note, function (SupplierApplication $locked) use ($admin): void {
            $user = User::query()->whereKey($locked->user_id)->lockForUpdate()->firstOrFail();

            if ($locked->documents()->where('type', 'id_front')->doesntExist()) {
                throw ValidationException::withMessages(['application' => 'This application is incomplete. The ID photo is missing.']);
            }

            if (($reason = BusinessAccess::brokerApprovalBlock($user)) !== null) {
                throw ValidationException::withMessages(['application' => $reason]);
            }

            // The shop is written first, named after the application, so the
            // shop that every new broker gets automatically does not take its place.
            $profile = BrokerProfile::query()->firstOrNew(['user_id' => $user->id]);
            $profile->fill([
                'supplier_application_id' => $locked->id,
                'display_name' => (string) $locked->shop_name,
                'slug' => $profile->slug ?? self::slug((string) $locked->shop_name),
                'bio' => $locked->description,
                'phone' => $locked->business_phone,
                'district' => $locked->district,
                'town' => $locked->town,
                'status' => 'active',
                'needs_completion' => false,
            ])->save();

            $user->role = UserRole::Broker;
            $user->save();

            AdminAction::record($admin, 'broker_on', $user, ['via' => 'broker application', 'reference' => $locked->reference], $locked);
        });

        $application->user->notify(new SupplierApplicationUpdated(
            $application,
            'You are now a broker',
            "Your broker application {$application->reference} was approved. Open the Broker Centre to ask suppliers for partnerships.",
        ));
    }

    /** Records a staff check of one paper. Append-only. */
    public function reviewDocument(SupplierApplicationDocument $document, User $reviewer, string $result, ?string $note, ?string $expiresOn): DocumentReview
    {
        if (! in_array($result, ['accepted', 'unclear', 'rejected'], true)) {
            throw ValidationException::withMessages(['result' => 'Choose accepted, unclear or rejected.']);
        }

        if ($result !== 'accepted' && trim((string) $note) === '') {
            throw ValidationException::withMessages(['note' => 'Say what is wrong with the paper.']);
        }

        return DB::transaction(function () use ($document, $reviewer, $result, $note, $expiresOn): DocumentReview {
            $review = DocumentReview::query()->create([
                'supplier_application_document_id' => $document->id,
                'reviewer_id' => $reviewer->id,
                'result' => $result,
                'note' => $note,
                'expires_on' => $expiresOn,
            ]);

            $application = $document->application;
            AdminAction::record($reviewer, 'document_reviewed', $application->user, [
                'document' => $document->type,
                'result' => $result,
                'reference' => $application->reference,
            ], $application, $note);

            return $review;
        });
    }

    private static function slug(string $name): string
    {
        $base = Str::slug($name) ?: 'broker';
        $slug = $base;
        $n = 2;

        while (BrokerProfile::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$n++;
        }

        return $slug;
    }
}
