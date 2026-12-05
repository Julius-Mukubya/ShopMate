<?php

namespace App\Services;

use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationEvent;
use App\Models\SupportCase;
use App\Models\User;
use App\Notifications\SupplierApplicationUpdated;
use App\Support\BusinessAccess;
use App\Support\SupplierApplicationRules;
use App\Support\SupplierDocuments;
use App\Support\UgandanPhone;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/**
 * Everything that happens to a supplier application after it exists: the
 * applicant's answers, sending it, and the administrator's decision.
 *
 * Approval gives the account supplier access and nothing else. Whether the
 * shop carries a verified badge, and whether it can be paid, are decided
 * separately and are not touched here.
 */
class SupplierApplicationService
{
    public function __construct(private readonly SupplierDocumentStore $documents) {}

    /** The application this person is working on or waiting for, if any. */
    public function open(User $user): ?SupplierApplication
    {
        return SupplierApplication::query()
            ->where('user_id', $user->id)
            ->where('kind', SupplierApplication::KIND_SUPPLIER)
            ->latest('id')
            ->first();
    }

    /** A new draft, with what the account already knows filled in. */
    public function start(User $user): SupplierApplication
    {
        $phone = UgandanPhone::normalize($user->mobile_number ?? $user->getAttribute('phone'));

        $application = SupplierApplication::query()->create([
            'reference' => SupplierApplication::newReference(),
            'user_id' => $user->id,
            'status' => SupplierApplicationStatus::Draft,
            'business_phone' => $phone,
            'business_email' => $user->email,
            'legal_name' => $user->name,
            'town' => $user->getAttribute('shipping_city'),
            'nationality' => 'Ugandan',
            'phone_verified' => $user->mobile_verified_at !== null,
        ]);

        $this->record($application, $user, 'started');

        return $application;
    }

    /**
     * Save the answers to one step and move the application on.
     *
     * @param  array<string, mixed>  $data  Already checked by SupplierApplicationRules.
     */
    public function saveStep(SupplierApplication $application, int $step, array $data): SupplierApplication
    {
        abort_unless($application->status->isEditable(), 403);

        if (isset($data['business_phone'])) {
            $data['business_phone'] = UgandanPhone::normalize($data['business_phone']);
        }

        if (isset($data['social_links'])) {
            $data['social_links'] = array_filter(array_map(
                fn ($link) => is_string($link) && trim($link) !== '' ? trim($link) : null,
                (array) $data['social_links'],
            ));
        }

        if ($step === 3 && empty($data['is_registered'])) {
            // Not registered: nothing about a registration to keep.
            $data = [...$data, 'registered_name' => null, 'registration_number' => null, 'tin' => null];
        }

        $application->fill($data);
        $application->current_step = max($application->current_step, min($step + 1, 4));
        $application->save();

        if ($step === 3) {
            $this->dropPapersThatNoLongerApply($application);
        }

        return $application;
    }

    private function dropPapersThatNoLongerApply(SupplierApplication $application): void
    {
        $wanted = array_column(SupplierDocuments::slots($application), 'type');

        foreach ($application->documents()->get() as $document) {
            if (! in_array($document->type, $wanted, true)) {
                $this->documents->delete($document);
            }
        }
    }

    /**
     * What is still missing or wrong, in words, before the application can be
     * sent. Empty when it is ready.
     *
     * @return list<string>
     */
    public function problems(SupplierApplication $application): array
    {
        $validator = Validator::make(
            SupplierApplicationRules::answers($application),
            SupplierApplicationRules::all($application->operation_type),
            SupplierApplicationRules::messages(),
        );

        $problems = array_values(array_unique($validator->errors()->all()));

        foreach (SupplierDocuments::missing($application) as $label) {
            $problems[] = "Add: {$label}.";
        }

        return $problems;
    }

    public function submit(SupplierApplication $application, User $user, bool $acceptedTerms): SupplierApplication
    {
        abort_unless($application->status->isEditable(), 403);

        if (! $acceptedTerms) {
            throw ValidationException::withMessages(['terms' => 'Accept the supplier terms to send your application.']);
        }

        $problems = $this->problems($application);

        if ($problems !== []) {
            throw ValidationException::withMessages(['application' => $problems[0]]);
        }

        if (($reason = BusinessAccess::supplierApplicationBlock($user)) !== null) {
            throw ValidationException::withMessages(['application' => $reason]);
        }

        $before = $application->status;
        $application->forceFill([
            'status' => SupplierApplicationStatus::Submitted,
            'terms_accepted_at' => now(),
            'terms_version' => SupplierApplication::TERMS_VERSION,
            'submitted_at' => now(),
            'phone_verified' => $user->mobile_verified_at !== null,
            'review_note' => null,
            'current_step' => 4,
        ])->save();

        $this->record($application, $user, $before === SupplierApplicationStatus::ChangesRequested ? 'resubmitted' : 'submitted', $before, $application->status);

        // This application replaces any older request made as a support case.
        SupportCase::query()
            ->where('user_id', $user->id)
            ->where('subject', BusinessAccess::SUPPLIER_REQUEST)
            ->whereIn('status', ['open', 'investigating'])
            ->update(['status' => 'resolved']);
        $user->notify(new SupplierApplicationUpdated(
            $application,
            'Application received',
            "We have your supplier application {$application->reference}. We will tell you what we decide.",
        ));

        return $application;
    }

    public function requestChanges(SupplierApplication $application, User $admin, string $note): void
    {
        $what = $application->kindLabel();

        $this->decide($application, $admin, SupplierApplicationStatus::ChangesRequested, 'changes_requested', $note, function (SupplierApplication $locked): void {
            // Take them back to the start so they can look over everything.
            $locked->current_step = 4;
        });

        $application->user->notify(new SupplierApplicationUpdated(
            $application,
            'More information needed',
            "About your {$what} {$application->reference}: {$note}",
        ));
    }

    public function reject(SupplierApplication $application, User $admin, string $reason): void
    {
        $what = $application->kindLabel();

        $this->decide($application, $admin, SupplierApplicationStatus::Rejected, 'rejected', $reason);

        $application->user->notify(new SupplierApplicationUpdated(
            $application,
            'Application not approved',
            "Your {$what} {$application->reference} was not approved. {$reason}",
        ));
    }

    /** Gives the account supplier access, keeping everything it could already do as a customer. */
    public function approve(SupplierApplication $application, User $admin, ?string $note): void
    {
        // Broker onboarding shares the review queue but has its own approval.
        if ($application->kind === SupplierApplication::KIND_BROKER) {
            app(BrokerOnboardingService::class)->approve($application, $admin, $note);

            return;
        }

        $this->decide($application, $admin, SupplierApplicationStatus::Approved, 'approved', $note, function (SupplierApplication $locked): void {
            $user = $locked->user;

            // Nothing is approved on trust: the answers and the required
            // papers must all be in place at the moment of approval.
            if (($problems = $this->problems($locked)) !== []) {
                throw ValidationException::withMessages(['application' => 'This application is incomplete. '.$problems[0]]);
            }

            if (($reason = BusinessAccess::approvalBlock($user)) !== null) {
                throw ValidationException::withMessages(['application' => $reason]);
            }

            $user->role = UserRole::Seller;
            $user->save();

            // The shop page starts from the application. is_verified is left
            // alone: a verified badge is a separate decision.
            $profile = SellerProfile::query()->firstOrNew(['user_id' => $user->id]);
            $profile->fill([
                'business_name' => $locked->shop_name,
                'category' => $locked->category,
                'location' => trim("{$locked->town}, {$locked->district}", ', '),
                'description' => $locked->description,
            ]);

            if ($locked->logo_path !== null) {
                $profile->logo_path = $locked->logo_path;
            }

            $profile->save();
        });

        $application->user->notify(new SupplierApplicationUpdated(
            $application,
            'You can start selling',
            "Your supplier application {$application->reference} was approved. Open the Supplier Centre to set up your shop.",
        ));
    }

    /** Moves a submitted application to its next status, once, and writes it down. */
    public function decide(
        SupplierApplication $application,
        User $admin,
        SupplierApplicationStatus $to,
        string $event,
        ?string $note,
        ?\Closure $apply = null,
    ): void {
        DB::transaction(function () use ($application, $admin, $to, $event, $note, $apply): void {
            $locked = SupplierApplication::query()->whereKey($application->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== SupplierApplicationStatus::Submitted) {
                throw ValidationException::withMessages(['application' => 'Only an application that is waiting for a decision can be decided.']);
            }

            $from = $locked->status;
            $locked->status = $to;
            $locked->review_note = $note;
            $locked->decided_by = $admin->id;
            $locked->decided_at = Carbon::createFromInterface(now());

            if ($apply !== null) {
                $apply($locked);
            }

            $locked->save();
            $this->record($locked, $admin, $event, $from, $to, $note);
            AdminAction::record($admin, 'application_'.$event, $locked->user, [
                'kind' => $locked->kind,
                'reference' => $locked->reference,
            ], $locked, $note);
            $application->setRawAttributes($locked->getAttributes(), true);
        });
    }

    /** Starts again after a "not approved" decision. The old application is kept. */
    public function restart(User $user): SupplierApplication
    {
        return $this->start($user);
    }

    /** @param  array<string, mixed>  $meta */
    public function record(
        SupplierApplication $application,
        ?User $actor,
        string $type,
        ?SupplierApplicationStatus $from = null,
        ?SupplierApplicationStatus $to = null,
        ?string $note = null,
        array $meta = [],
    ): SupplierApplicationEvent {
        return $application->events()->create([
            'actor_id' => $actor?->id,
            'type' => $type,
            'from_status' => $from?->value,
            'to_status' => $to?->value,
            'note' => $note,
            'meta' => $meta === [] ? null : $meta,
        ]);
    }
}
