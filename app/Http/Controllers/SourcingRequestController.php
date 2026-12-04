<?php

namespace App\Http\Controllers;

use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SourcingRequestController extends Controller
{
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

    public function store(Request $request): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:3000'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'budget_min' => ['required', 'numeric', 'min:0'],
            'budget_max' => ['required', 'numeric', 'gte:budget_min'],
        ]);

        $sourcingRequest = SourcingRequest::query()->create([
            'buyer_id' => $buyer->id,
            'title' => $validated['title'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'quantity' => (int) $validated['quantity'],
            'budget_min' => $validated['budget_min'],
            'budget_max' => $validated['budget_max'],
            'status' => 'open',
        ]);

        return to_route('requests.show', $sourcingRequest->id)
            ->with('success', 'Sourcing request posted.');
    }

    public function storeOffer(Request $request, SourcingRequest $sourcingRequest): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user instanceof User && ($user->canSell() || $user->canBroker()),
            403,
        );

        if (in_array($sourcingRequest->status, ['accepted', 'closed'], true)) {
            throw ValidationException::withMessages([
                'unit_price' => 'This request is no longer accepting offers.',
            ]);
        }

        $validated = $request->validate([
            'unit_price' => ['required', 'numeric', 'min:0.01'],
            'delivery_estimate' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1500'],
        ]);

        DB::transaction(function () use ($sourcingRequest, $user, $validated): void {
            RequestOffer::query()->create([
                'sourcing_request_id' => $sourcingRequest->id,
                'user_id' => $user->id,
                'offerer_type' => $user->canSell() ? 'seller' : 'broker',
                'unit_price' => $validated['unit_price'],
                'delivery_estimate' => $validated['delivery_estimate'],
                'notes' => $validated['notes'] ?? null,
                'status' => 'pending',
            ]);

            if ($sourcingRequest->status === 'open') {
                $sourcingRequest->status = 'offers_received';
                $sourcingRequest->save();
            }
        });

        return back()->with('success', 'Offer submitted.');
    }

    public function acceptOffer(Request $request, SourcingRequest $sourcingRequest, RequestOffer $offer): RedirectResponse
    {
        $buyer = $request->user();
        abort_unless(
            $buyer instanceof User
            && $sourcingRequest->buyer_id === $buyer->id
            && $offer->sourcing_request_id === $sourcingRequest->id,
            403,
        );

        DB::transaction(function () use ($sourcingRequest, $offer): void {
            RequestOffer::query()
                ->where('sourcing_request_id', $sourcingRequest->id)
                ->where('id', '!=', $offer->id)
                ->update(['status' => 'rejected']);

            $offer->status = 'accepted';
            $offer->save();

            $sourcingRequest->status = 'accepted';
            $sourcingRequest->save();
        });

        return back()->with('success', 'Offer accepted.');
    }
}
