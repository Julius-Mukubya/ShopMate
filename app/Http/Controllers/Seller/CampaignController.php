<?php

namespace App\Http\Controllers\Seller;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Shops plan campaigns for occasions such as Christmas. Every new or changed
 * campaign waits for an admin before shoppers see it.
 */
class CampaignController extends Controller
{
    public function index(Request $request): Response
    {
        $seller = $this->seller($request);

        return Inertia::render('seller/campaigns', [
            'campaigns' => Campaign::query()
                ->where('seller_id', $seller->id)
                ->with('products:id')
                ->latest('starts_on')
                ->get()
                ->map(fn (Campaign $campaign): array => [
                    'id' => $campaign->id,
                    'title' => $campaign->title,
                    'occasion' => $campaign->occasion,
                    'occasionLabel' => $campaign->occasionLabel(),
                    'description' => $campaign->description,
                    'startsOn' => $campaign->starts_on->toDateString(),
                    'endsOn' => $campaign->ends_on->toDateString(),
                    'status' => $campaign->status->value,
                    'state' => $this->state($campaign),
                    'moderationNote' => $campaign->moderation_note,
                    'productIds' => $campaign->products->pluck('id')->all(),
                ]),
            'products' => $seller->products()
                ->whereNull('archived_at')
                ->with('primaryImage')
                ->orderBy('name')
                ->get()
                ->map(fn (Product $product): array => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'price' => (float) $product->price,
                    'discountPercent' => $product->discountPercent(),
                    'image' => $product->primaryImage?->thumbnailUrl(),
                    'published' => $product->status === ProductStatus::Approved,
                ]),
            'occasions' => config('campaigns.occasions'),
            'limits' => [
                'maxDays' => config('campaigns.max_days'),
                'maxProducts' => config('campaigns.max_products'),
                'today' => today()->toDateString(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $seller = $this->seller($request);
        $data = $this->validated($request, $seller);

        DB::transaction(function () use ($seller, $data): void {
            $campaign = new Campaign($data);
            $campaign->seller_id = $seller->id;
            // A campaign runs on its dates as soon as it is saved; staff can still stop one.
            $campaign->status = ProductStatus::Approved;
            $campaign->save();
            $campaign->products()->sync($data['product_ids']);
        });

        return to_route('seller.campaigns.index')->with('success', 'Campaign saved. It runs on the dates you chose.');
    }

    public function update(Request $request, Campaign $campaign): RedirectResponse
    {
        $seller = $this->seller($request);
        abort_unless($campaign->seller_id === $seller->id, 403);
        $data = $this->validated($request, $seller, $campaign);

        DB::transaction(function () use ($campaign, $data): void {
            $campaign->fill($data);
            // Changes go live at once; a campaign that staff stopped is checked again before it returns.
            $campaign->status = $campaign->status === ProductStatus::Rejected ? ProductStatus::PendingReview : ProductStatus::Approved;
            $campaign->moderation_note = null;
            $campaign->save();
            $campaign->products()->sync($data['product_ids']);
        });

        return to_route('seller.campaigns.index')->with('success', $campaign->status === ProductStatus::Approved ? 'Changes saved.' : 'Changes saved. A stopped campaign is checked again before it returns.');
    }

    public function destroy(Request $request, Campaign $campaign): RedirectResponse
    {
        abort_unless($campaign->seller_id === $this->seller($request)->id, 403);
        $campaign->delete();

        return to_route('seller.campaigns.index')->with('success', 'Campaign removed.');
    }

    /**
     * @return array{title: string, occasion: string, description: string|null, starts_on: string, ends_on: string, product_ids: list<int>}
     */
    private function validated(Request $request, User $seller, ?Campaign $campaign = null): array
    {
        $occasions = config('campaigns.occasions');
        $maxDays = (int) config('campaigns.max_days');
        // A running campaign keeps its start date when it is edited.
        $earliest = $campaign?->starts_on->lt(today()) ? $campaign->starts_on->toDateString() : today()->toDateString();

        $data = $request->validate([
            'title' => ['required', 'string', 'max:80'],
            'occasion' => ['required', 'string', Rule::in(array_keys(is_array($occasions) ? $occasions : []))],
            'description' => ['nullable', 'string', 'max:500'],
            'starts_on' => ['required', 'date_format:Y-m-d', "after_or_equal:{$earliest}",
                'before_or_equal:'.today()->addDays((int) config('campaigns.plan_ahead_days'))->toDateString()],
            'ends_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:starts_on', 'after_or_equal:today'],
            'product_ids' => ['required', 'array', 'min:1', 'max:'.(int) config('campaigns.max_products')],
            'product_ids.*' => ['integer', 'distinct', Rule::exists('products', 'id')
                ->where('seller_id', $seller->id)
                ->whereNull('archived_at')],
        ], [
            'product_ids.required' => 'Choose at least one product.',
            'product_ids.*.exists' => 'Choose only your own current products.',
            'starts_on.after_or_equal' => 'The campaign cannot start in the past.',
        ]);

        $start = Carbon::parse($data['starts_on']);
        $end = Carbon::parse($data['ends_on']);

        if ($start->diffInDays($end) + 1 > $maxDays) {
            throw ValidationException::withMessages([
                'ends_on' => "A campaign can run for at most {$maxDays} days.",
            ]);
        }

        return [
            'title' => trim($data['title']),
            'occasion' => $data['occasion'],
            'description' => isset($data['description']) ? trim($data['description']) : null,
            'starts_on' => $data['starts_on'],
            'ends_on' => $data['ends_on'],
            'product_ids' => array_values(array_map('intval', $data['product_ids'])),
        ];
    }

    /** What the seller reads next to the campaign. */
    private function state(Campaign $campaign): string
    {
        return match (true) {
            $campaign->status === ProductStatus::Rejected => 'Not approved',
            $campaign->status === ProductStatus::PendingReview => 'Waiting for review',
            $campaign->ends_on->lt(today()) => 'Ended',
            $campaign->starts_on->gt(today()) => 'Approved · starts '.$campaign->starts_on->format('j M'),
            default => 'Live now',
        };
    }

    private function seller(Request $request): User
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return $seller;
    }
}
