<?php

namespace App\Http\Controllers\Seller;

use App\Enums\BrokerListingStatus;
use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\BrokerListing;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\BrokerListingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * A supplier's say over which brokers sell each product: approving a waiting
 * request, declining it, or ending a broker's place on a product.
 */
class BrokerListingController extends Controller
{
    public function __construct(private readonly BrokerListingService $listings) {}

    public function approve(Request $request, BrokerListing $listing): JsonResponse|RedirectResponse
    {
        $seller = $this->owner($request, $listing);
        $this->listings->approve($listing);
        $this->tell($seller, $listing, 'You can now sell', 'The supplier approved you for this product.');

        return $this->done($request, 'Broker approved for this product.');
    }

    public function decline(Request $request, BrokerListing $listing): JsonResponse|RedirectResponse
    {
        $seller = $this->owner($request, $listing);
        abort_unless($listing->status === BrokerListingStatus::AwaitingApproval, 422);
        $this->listings->end($listing);
        $this->tell($seller, $listing, 'Request not approved', 'The supplier did not approve this product for you.');

        return $this->done($request, 'Request declined.');
    }

    /** Takes a broker off one product. The position is free for another broker. */
    public function end(Request $request, BrokerListing $listing): JsonResponse|RedirectResponse
    {
        $seller = $this->owner($request, $listing);
        $this->listings->end($listing);
        $this->tell($seller, $listing, 'Selling ended', 'The supplier ended your listing of this product.');

        return $this->done($request, 'Broker removed from this product.');
    }

    private function done(Request $request, string $message): JsonResponse|RedirectResponse
    {
        return $request->expectsJson() ? response()->json(['message' => $message]) : back()->with('success', $message);
    }

    private function owner(Request $request, BrokerListing $listing): User
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $listing->seller_id === $seller->id, 403);

        return $seller;
    }

    private function tell(User $seller, BrokerListing $listing, string $title, string $message): void
    {
        $listing->loadMissing(['broker', 'product']);
        $name = $listing->product->name;

        AdminAction::record($seller, 'broker_listing_decided', $listing->broker, ['decision' => $title, 'product' => $name], $listing);
        $listing->broker->notify(new AppNotice('applications', "{$title}: {$name}", $message, '/broker/dashboard?section=products'));
    }
}
