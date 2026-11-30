<?php

namespace App\Http\Controllers\Broker;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBrokerListingRequest;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerPricingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ListingController extends Controller
{
    public function __construct(private readonly BrokerPricingService $pricingService) {}

    public function store(StoreBrokerListingRequest $request): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User, 403);

        $validated = $request->validated();
        $product = Product::query()->findOrFail((int) $validated['product_id']);

        if (! $product->isPublished() || ! $product->is_resellable) {
            throw ValidationException::withMessages([
                'product_id' => 'This product is not open for brokers.',
            ]);
        }

        $application = BrokerApplication::query()
            ->where('broker_id', $broker->id)
            ->where('seller_id', $product->seller_id)
            ->where('status', BrokerApplicationStatus::Approved)
            ->first();

        if (! $application instanceof BrokerApplication) {
            throw ValidationException::withMessages([
                'product_id' => 'You must be an approved broker for this seller before listing their products.',
            ]);
        }

        $markupPercent = (float) $validated['markup_percent'];
        $this->pricingService->validateMarkupForApplication($application, $markupPercent);

        $listingPrice = $this->pricingService->calculateListingPrice($product->price, $markupPercent);

        BrokerListing::query()->updateOrCreate(
            [
                'broker_id' => $broker->id,
                'product_id' => $product->id,
            ],
            [
                'seller_id' => $product->seller_id,
                'broker_application_id' => $application->id,
                'markup_percent' => number_format($markupPercent, 2, '.', ''),
                'listing_price' => $listingPrice,
                'status' => BrokerListingStatus::Active,
            ],
        );

        return back()->with('success', 'Broker listing saved.');
    }

    public function update(Request $request, BrokerListing $listing): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User && $listing->broker_id === $broker->id, 403);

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

            $this->pricingService->validateMarkupForApplication($application, (float) $listing->markup_percent);
        }

        $listing->status = $status;
        $listing->save();

        return back()->with('success', 'Listing status updated.');
    }
}
