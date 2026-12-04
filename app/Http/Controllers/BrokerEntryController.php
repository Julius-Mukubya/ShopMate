<?php

namespace App\Http\Controllers;

use App\Enums\SupplierApplicationStatus;
use App\Models\SupportCase;
use App\Models\User;
use App\Services\BrokerOnboardingService;
use App\Support\BusinessAccess;
use App\Support\SupplierApplicationRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Become a Broker": a customer applies with their details and a photo of
 * their ID. An Aire administrator decides under Verification; a supplier
 * cannot make anyone a broker.
 */
class BrokerEntryController extends Controller
{
    public function __invoke(Request $request, BrokerOnboardingService $onboarding): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user instanceof User && $user->canBroker()) {
            return redirect()->route('broker.dashboard');
        }

        // A supplier has their own workspace and cannot also be a broker.
        if ($user instanceof User && $user->canSell()) {
            return redirect()->route('seller.dashboard');
        }

        $application = $user instanceof User ? $onboarding->current($user) : null;
        // A request sent the older way, as a support case, before the form existed.
        $legacy = $user instanceof User
            ? SupportCase::query()->where('user_id', $user->id)->where('subject', BusinessAccess::BROKER_REQUEST)->latest('id')->first(['id', 'status', 'created_at'])
            : null;

        return Inertia::render('marketplace/become-broker', [
            'signedIn' => $user instanceof User,
            'blocked' => $user instanceof User ? BrokerOnboardingService::block($user) : null,
            'brokerRequest' => $legacy === null ? null : [
                'id' => $legacy->id,
                'status' => $legacy->status,
                'submittedAt' => $legacy->created_at?->toIso8601String(),
            ],
            'application' => $application === null ? null : [
                'reference' => $application->reference,
                'status' => $application->status->value,
                'statusLabel' => $application->status->label(),
                'note' => $application->status === SupplierApplicationStatus::Draft ? null : $application->review_note,
                'submittedAt' => $application->submitted_at?->toIso8601String(),
                'canResubmit' => $application->status->isEditable(),
                'displayName' => $application->shop_name,
                'phone' => $application->business_phone,
                'district' => $application->district,
                'town' => $application->town,
                'plan' => $application->description,
                'idType' => $application->id_type,
            ],
            'idTypes' => [
                ['value' => 'national_id', 'label' => 'National ID'],
                ['value' => 'passport', 'label' => 'Passport'],
                ['value' => 'driving_permit', 'label' => 'Driving permit'],
            ],
        ]);
    }

    public function store(Request $request, BrokerOnboardingService $onboarding): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'display_name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'max:20'],
            'district' => ['required', 'string', 'max:80'],
            'town' => ['required', 'string', 'max:80'],
            'plan' => ['nullable', 'string', 'max:1000'],
            'id_type' => ['required', Rule::in(SupplierApplicationRules::ID_TYPES)],
            'id_number' => ['required', 'string', 'min:4', 'max:40'],
            'id_front' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:8192'],
            'terms' => ['accepted'],
        ]);

        $onboarding->submit($user, $validated, $request->file('id_front'), true);

        return back()->with('success', 'Application sent. We will tell you what we decide.');
    }
}
