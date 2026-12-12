<?php

namespace App\Http\Controllers\Broker;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBrokerListingRequest;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Services\BrokerPricingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ListingController extends Controller
{
    public function __construct(
        private readonly BrokerPricingService $pricingService,
        private readonly BrokerListingService $listings,
    ) {}

    public function store(StoreBrokerListingRequest $request): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User, 403);

        $validated = $request->validated();
        $product = Product::query()->findOrFail((int) $validated['product_id']);
        $listing = $this->listings->request($broker, $product, isset($validated['markup_percent']) ? (float) $validated['markup_percent'] : null);

        return back()->with('success', $listing->status === BrokerListingStatus::AwaitingApproval
            ? 'Request sent. The supplier will approve it before you start selling.'
            : 'Broker listing saved.');
    }

    /** Agrees to the earning terms the supplier changed, and carries on selling. */
    public function accept(Request $request, BrokerListing $listing): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User && $listing->broker_id === $broker->id, 403);

        $validated = $request->validate(['markup_percent' => ['nullable', 'numeric', 'min:0', 'max:100']]);
        $this->listings->acceptTerms($broker, $listing, isset($validated['markup_percent']) ? (float) $validated['markup_percent'] : null);

        return back()->with('success', 'You are now selling on the new terms.');
    }

    /** Stops selling the product for good, which frees the position for another broker. */
    public function end(Request $request, BrokerListing $listing): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User && $listing->broker_id === $broker->id, 403);

        $this->listings->end($listing);

        return back()->with('success', 'You stopped selling this product.');
    }

    public function update(Request $request, BrokerListing $listing): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User && $listing->broker_id === $broker->id, 403);

        if (in_array($listing->status, [BrokerListingStatus::AwaitingApproval, BrokerListingStatus::Ended], true)) {
            throw ValidationException::withMessages([
                'status' => 'This listing cannot be switched on from here.',
            ]);
        }

        if ($listing->status === BrokerListingStatus::Suspended) {
            throw ValidationException::withMessages([
                'status' => 'Suspended listings cannot be reactivated until the seller partnership is restored.',
            ]);
        }

        $validated = $request->validate([
            'status' => ['required', Rule::in([BrokerListingStatus::Active->value, BrokerListingStatus::Paused->value])],
        ]);

        $status = BrokerListingStatus::from($validated['status']);

        if ($status === BrokerListingStatus::Active) {
            $application = $listing->application;

            if ($application === null || $application->status !== BrokerApplicationStatus::Approved) {
                throw ValidationException::withMessages([
                    'status' => 'The broker partnership for this listing is no longer active.',
                ]);
            }

            $product = $listing->product;
            if ($listing->earning_model === 'markup') {
                $this->pricingService->validateMarkupForApplication($application, (float) $listing->markup_percent, $product);
            }

            if ($listing->earning_model !== $product->broker_earning_model
                || ($product->broker_earning_model === 'commission' && (float) $listing->commission_percent !== (float) $product->broker_earning_percent)) {
                throw ValidationException::withMessages([
                    'status' => 'The supplier changed the earning terms for this product. Accept the new terms first.',
                ]);
            }
        }

        $listing->status = $status;
        $listing->save();

        return back()->with('success', 'Listing status updated.');
    }
}
