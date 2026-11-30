<?php

namespace App\Http\Controllers\Broker;

use App\Enums\BrokerApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBrokerApplicationRequest;
use App\Models\BrokerApplication;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;

class ApplicationController extends Controller
{
    public function store(StoreBrokerApplicationRequest $request): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User, 403);

        $validated = $request->validated();
        $seller = User::query()
            ->with('sellerProfile')
            ->findOrFail((int) $validated['seller_id']);

        if ($seller->id === $broker->id) {
            throw ValidationException::withMessages(['seller_id' => 'You cannot broker your own shop.']);
        }

        if (! $seller->canSell()) {
            throw ValidationException::withMessages([
                'seller_id' => 'The selected user is not a seller.',
            ]);
        }

        $profile = $seller->sellerProfile;
        if (! $profile instanceof SellerProfile || ! $profile->is_accepting_brokers) {
            throw ValidationException::withMessages([
                'seller_id' => 'This seller is not currently accepting broker applications.',
            ]);
        }

        $existing = BrokerApplication::query()
            ->where('broker_id', $broker->id)
            ->where('seller_id', $seller->id)
            ->first();

        if ($existing !== null && in_array($existing->status, [BrokerApplicationStatus::Pending, BrokerApplicationStatus::Approved], true)) {
            throw ValidationException::withMessages([
                'seller_id' => 'You already have an active or pending application with this seller.',
            ]);
        }

        BrokerApplication::query()->updateOrCreate(
            [
                'broker_id' => $broker->id,
                'seller_id' => $seller->id,
            ],
            [
                'status' => BrokerApplicationStatus::Pending,
                'pitch_note' => $validated['pitch_note'] ?? null,
                'review_note' => null,
                'reviewed_by' => null,
                'reviewed_at' => null,
            ],
        );

        return back()->with('success', 'Broker application submitted.');
    }
}
