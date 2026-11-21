<?php

namespace App\Http\Controllers\Seller;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewBrokerApplicationRequest;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BrokerApplicationController extends Controller
{
    public function approve(ReviewBrokerApplicationRequest $request, BrokerApplication $application): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $application->seller_id === $seller->id, 403);

        $profile = $seller->sellerProfile;
        $validated = $request->validated();

        $pricingModel = isset($validated['pricing_model'])
            ? BrokerPricingModel::from($validated['pricing_model'])
            : ($profile?->broker_pricing_model ?? BrokerPricingModel::Commission);

        $commissionRate = $validated['commission_rate']
            ?? $profile?->default_commission_rate
            ?? '10.00';

        $platformCap = (float) config('marketplace.broker_markup_cap', 20);
        $rawMaxMarkup = isset($validated['max_markup_percent'])
            ? (float) $validated['max_markup_percent']
            : (float) ($profile?->max_markup_percent ?? $platformCap);
        $maxMarkup = number_format(min($platformCap, max(0.0, $rawMaxMarkup)), 2, '.', '');

        DB::transaction(function () use ($application, $seller, $pricingModel, $commissionRate, $maxMarkup, $validated): void {
            $locked = BrokerApplication::query()
                ->whereKey($application->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== BrokerApplicationStatus::Pending) {
                throw ValidationException::withMessages([
                    'application' => 'Only pending applications can be approved.',
                ]);
            }

            $locked->status = BrokerApplicationStatus::Approved;
            $locked->pricing_model = $pricingModel;
            $locked->commission_rate = (string) $commissionRate;
            $locked->max_markup_percent = $maxMarkup;
            $locked->review_note = $validated['review_note'] ?? null;
            $locked->reviewed_by = $seller->id;
            $locked->reviewed_at = now();
            $locked->save();

            $applicant = $locked->broker;
            if ($applicant instanceof User && $applicant->role === UserRole::Customer) {
                $applicant->role = UserRole::Broker;
                $applicant->save();
            }
        });

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker application approved.');
    }

    public function reject(ReviewBrokerApplicationRequest $request, BrokerApplication $application): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $application->seller_id === $seller->id, 403);

        $validated = $request->validated();

        if ($application->status !== BrokerApplicationStatus::Pending) {
            throw ValidationException::withMessages([
                'application' => 'Only pending applications can be rejected.',
            ]);
        }

        $application->update([
            'status' => BrokerApplicationStatus::Rejected,
            'review_note' => $validated['review_note'] ?? null,
            'reviewed_by' => $seller->id,
            'reviewed_at' => now(),
        ]);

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

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker partnership revoked and active listings suspended.');
    }
}
