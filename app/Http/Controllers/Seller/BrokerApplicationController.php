<?php

namespace App\Http\Controllers\Seller;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewBrokerApplicationRequest;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\BrokerPricingService;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BrokerApplicationController extends Controller
{
    public function approve(
        ReviewBrokerApplicationRequest $request,
        BrokerApplication $application,
        BrokerPricingService $pricingService,
    ): RedirectResponse {
        $seller = $request->user();
        abort_unless($seller instanceof User && $application->seller_id === $seller->id, 403);

        $profile = $seller->sellerProfile;
        $validated = $request->validated();

        $platformCap = $pricingService->platformMarkupCap();
        $rawMaxMarkup = isset($validated['max_markup_percent'])
            ? (float) $validated['max_markup_percent']
            : (float) ($profile->max_markup_percent ?? $platformCap);
        $maxMarkup = number_format(min($platformCap, max(0.0, $rawMaxMarkup)), 2, '.', '');

        DB::transaction(function () use ($application, $seller, $maxMarkup, $validated): void {
            $locked = BrokerApplication::query()
                ->whereKey($application->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== BrokerApplicationStatus::Pending) {
                throw ValidationException::withMessages([
                    'application' => 'Only pending applications can be approved.',
                ]);
            }

            // A supplier only decides who may resell their products. Being a
            // broker is granted by an Aire administrator, never here.
            $applicant = $locked->broker;
            if (! $applicant instanceof User || BusinessAccess::partnershipBlock($applicant) !== null) {
                throw ValidationException::withMessages([
                    'application' => 'This applicant is not an approved Aire broker, so they cannot be approved as your partner.',
                ]);
            }

            $locked->status = BrokerApplicationStatus::Approved;
            $locked->pricing_model = BrokerPricingModel::Markup;
            $locked->commission_rate = null;
            $locked->max_markup_percent = $maxMarkup;
            $locked->review_note = $validated['review_note'] ?? null;
            $locked->reviewed_by = $seller->id;
            $locked->reviewed_at = now();
            $locked->save();

        });

        $this->tell($application, $seller, 'approved', 'You can now list this shop’s products and set your own markup.');

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker application approved.');
    }

    public function reject(ReviewBrokerApplicationRequest $request, BrokerApplication $application): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $application->seller_id === $seller->id, 403);

        $validated = $request->validated();

        DB::transaction(function () use ($application, $seller, $validated): void {
            $locked = BrokerApplication::query()->whereKey($application->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== BrokerApplicationStatus::Pending) {
                throw ValidationException::withMessages([
                    'application' => 'Only pending applications can be rejected.',
                ]);
            }

            $locked->update([
                'status' => BrokerApplicationStatus::Rejected,
                'review_note' => $validated['review_note'] ?? null,
                'reviewed_by' => $seller->id,
                'reviewed_at' => now(),
            ]);
        });

        $this->tell($application, $seller, 'not approved', $validated['review_note'] ?? 'The shop did not give a reason.');

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker application rejected.');
    }

    public function revoke(ReviewBrokerApplicationRequest $request, BrokerApplication $application): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $application->seller_id === $seller->id, 403);

        $validated = $request->validated();

        DB::transaction(function () use ($application, $seller, $validated): void {
            $locked = BrokerApplication::query()
                ->whereKey($application->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== BrokerApplicationStatus::Approved) {
                throw ValidationException::withMessages([
                    'application' => 'Only approved broker partnerships can be revoked.',
                ]);
            }

            $locked->status = BrokerApplicationStatus::Revoked;
            $locked->review_note = $validated['review_note'] ?? null;
            $locked->reviewed_by = $seller->id;
            $locked->reviewed_at = now();
            $locked->save();

            BrokerListing::query()
                ->where('broker_application_id', $locked->id)
                ->update(['status' => BrokerListingStatus::Suspended]);
        });

        $this->tell($application, $seller, 'ended', 'Your listings from this shop were paused.');

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker partnership revoked and active listings suspended.');
    }

    /** The broker is told the decision in their notifications. */
    private function tell(BrokerApplication $application, User $seller, string $decision, string $message): void
    {
        $shop = $seller->sellerProfile->business_name ?? $seller->name;

        $application->broker->notify(new AppNotice(
            'applications',
            "Your partnership with {$shop} was {$decision}",
            mb_substr($message, 0, 300),
            '/broker/dashboard?section=suppliers',
        ));
    }
}
