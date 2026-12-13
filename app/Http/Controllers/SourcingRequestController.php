<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveRequestOfferRequest;
use App\Http\Requests\SaveSourcingRequestRequest;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\SourcingRequestService;
use App\Support\Catalog;
use App\Support\RequestRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SourcingRequestController extends Controller
{
    public function __construct(private readonly SourcingRequestService $requests) {}

    /**
     * From the "Request a product" box: sign in first if needed (login comes
     * back here), then open the request form with the typed text.
     */
    public function create(Request $request): RedirectResponse
    {
        $title = $request->query('title');

        return to_route('requests.index', array_filter([
            'new' => 1,
            'title' => is_string($title) ? mb_substr(trim($title), 0, 255) : null,
        ]));
    }

    public function store(SaveSourcingRequestRequest $request): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $sourcingRequest = $this->requests->create($buyer, $request->requestData(), $request->photoFiles());

        return to_route('requests.show', $sourcingRequest->id)->with('success', 'Request posted.');
    }

    public function edit(Request $request, SourcingRequest $sourcingRequest): Response
    {
        abort_unless($request->user()?->id === $sourcingRequest->buyer_id, 403);

        return Inertia::render('marketplace/request-edit', [
            'categories' => Catalog::categories(),
            'limits' => RequestRules::forForm(),
            'dbRequest' => [
                'id' => $sourcingRequest->id,
                'title' => $sourcingRequest->title,
                'category' => $sourcingRequest->category,
                'subcategory' => $sourcingRequest->subcategory ?? '',
                'description' => $sourcingRequest->description ?? '',
                'quantity' => $sourcingRequest->quantity,
                'budgetMin' => (float) $sourcingRequest->budget_min,
                'budgetMax' => (float) $sourcingRequest->budget_max,
                'status' => $sourcingRequest->effectiveStatus(),
                'images' => $sourcingRequest->images->map(fn ($image): array => ['id' => $image->id, 'url' => $image->thumbnailUrl()])->values()->all(),
            ],
        ]);
    }

    public function update(SaveSourcingRequestRequest $request, SourcingRequest $sourcingRequest): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $this->requests->update($sourcingRequest, $buyer, $request->requestData(), $request->photoFiles(), $request->removedImageIds());

        return to_route('requests.show', $sourcingRequest->id)->with('success', 'Request updated.');
    }

    public function cancel(Request $request, SourcingRequest $sourcingRequest): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $this->requests->cancel($sourcingRequest, $buyer);

        return back()->with('success', 'Request cancelled.');
    }

    public function renew(Request $request, SourcingRequest $sourcingRequest): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $this->requests->renew($sourcingRequest, $buyer);

        return back()->with('success', 'Request renewed.');
    }

    public function storeOffer(SaveRequestOfferRequest $request, SourcingRequest $sourcingRequest): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $this->requests->submitOffer($sourcingRequest, $user, $request->offerData());

        return back()->with('success', 'Offer submitted.');
    }

    public function updateOffer(SaveRequestOfferRequest $request, SourcingRequest $sourcingRequest, RequestOffer $offer): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $offer->sourcing_request_id === $sourcingRequest->id, 403);

        $this->requests->updateOffer($offer, $user, $request->offerData());

        return back()->with('success', 'Offer updated.');
    }

    public function reconfirmOffer(Request $request, SourcingRequest $sourcingRequest, RequestOffer $offer): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $offer->sourcing_request_id === $sourcingRequest->id, 403);

        $this->requests->reconfirmOffer($offer, $user);

        return back()->with('success', 'Offer confirmed.');
    }

    public function withdrawOffer(Request $request, SourcingRequest $sourcingRequest, RequestOffer $offer): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $offer->sourcing_request_id === $sourcingRequest->id, 403);

        $this->requests->withdrawOffer($offer, $user);

        return back()->with('success', 'Offer withdrawn.');
    }

    /**
     * Choosing an offer arrives together with checkout, so that choosing leads to a purchase. Until then
     * nothing is chosen, and no other offer is turned down.
     */
    public function acceptOffer(Request $request, SourcingRequest $sourcingRequest, RequestOffer $offer): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User && $sourcingRequest->buyer_id === $buyer->id && $offer->sourcing_request_id === $sourcingRequest->id, 403);

        throw ValidationException::withMessages(['offer' => 'Choosing an offer opens soon, together with checkout. Your request and its offers are kept.']);
    }
}
