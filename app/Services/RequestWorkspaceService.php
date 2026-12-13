<?php

namespace App\Services;

use App\Enums\OfferKind;
use App\Enums\OfferStatus;
use App\Enums\RequestStatus;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/**
 * What the request tools show a customer, a supplier or a broker. Every list is a page of the real records, found by
 * search or filter, so nothing is cut off at a fixed number.
 */
class RequestWorkspaceService
{
    public const PER_PAGE = 15;

    public function __construct(private readonly RequestMatchingService $matching) {}

    /**
     * Requests the trader's products or categories fit, with a marker for those they have already answered.
     *
     * @return array<string, mixed>
     */
    public function relevant(User $trader, string $search, string $category, int $page): array
    {
        $answered = RequestOffer::query()->where('user_id', $trader->id)->whereIn('status', [...OfferStatus::live(), OfferStatus::Selected->value])->pluck('sourcing_request_id')->all();

        $query = $this->matching->relevantRequests($trader)->with(['buyer:id,name', 'images'])->withOfferCount()
            ->when($search !== '', fn (Builder $q) => $q->where(fn (Builder $w) => $w->where('title', 'like', '%'.$this->like($search).'%')->orWhere('description', 'like', '%'.$this->like($search).'%')))
            ->when($category !== '', fn (Builder $q) => $q->where('category', $category))
            ->latest('id');

        return $this->page($query->paginate(self::PER_PAGE, ['*'], 'page', $page), fn (SourcingRequest $item): array => [
            ...Catalog::request($item),
            'answered' => in_array($item->id, $answered, true),
        ]);
    }

    /**
     * The trader's own offers. "active" is what still counts; "history" is everything that ended, kept as it was.
     *
     * @return array<string, mixed>
     */
    public function offers(User $trader, string $state, string $search, int $page): array
    {
        $active = [OfferStatus::Pending->value, OfferStatus::AwaitingSupplier->value, OfferStatus::Selected->value];
        $converted = [OfferStatus::Ordered->value];

        $query = RequestOffer::query()->where('user_id', $trader->id)->with(['sourcingRequest:id,title,quantity,status', 'supplier:id,name'])
            ->when($state === 'active', fn (Builder $q) => $q->whereIn('status', $active))
            ->when($state === 'converted', fn (Builder $q) => $q->whereIn('status', $converted))
            ->when($state === 'history', fn (Builder $q) => $q->whereNotIn('status', [...$active, ...$converted]))
            ->when($search !== '', fn (Builder $q) => $q->whereHas('sourcingRequest', fn (Builder $r) => $r->where('title', 'like', '%'.$this->like($search).'%')))
            ->latest('id');

        $counts = [
            'active' => RequestOffer::query()->where('user_id', $trader->id)->whereIn('status', $active)->count(),
            'converted' => RequestOffer::query()->where('user_id', $trader->id)->whereIn('status', $converted)->count(),
            'history' => RequestOffer::query()->where('user_id', $trader->id)->whereNotIn('status', [...$active, ...$converted])->count(),
        ];

        return [...$this->page($query->paginate(self::PER_PAGE, ['*'], 'page', $page), fn (RequestOffer $offer): array => [
            'id' => $offer->id,
            'requestId' => $offer->sourcing_request_id,
            'title' => $offer->sourcingRequest->title ?? 'Request',
            'name' => $offer->name,
            'kind' => $offer->kind,
            'unitPrice' => (float) $offer->unit_price,
            'quantity' => $offer->quantity,
            'status' => $offer->status,
            'statusLabel' => OfferStatus::tryFrom($offer->status)?->label() ?? Str::headline($offer->status),
            'needsReconfirmation' => $offer->reconfirm_required_at !== null && in_array($offer->status, OfferStatus::live(), true),
            'awaitingStock' => $offer->status === OfferStatus::Selected->value && $offer->kind === OfferKind::Sourced->value && $offer->availability_confirmed_at === null,
            'supplierName' => $offer->supplier?->name,
            'at' => $offer->created_at?->toDateString(),
        ]), 'counts' => $counts];
    }

    /**
     * Broker-sourced offers that name this supplier: waiting for a decision, or decided before.
     *
     * @return array<string, mixed>
     */
    public function confirmations(User $supplier, string $state, int $page): array
    {
        $base = fn (): Builder => RequestOffer::query()->where('supplier_id', $supplier->id)->where('user_id', '!=', $supplier->id);
        $waiting = fn (Builder $q): Builder => $q->where(fn (Builder $w) => $w->where('status', OfferStatus::AwaitingSupplier->value)
            ->orWhere(fn (Builder $chosen) => $chosen->where('status', OfferStatus::Selected->value)->whereNull('availability_confirmed_at')));

        $query = $base()->with(['sourcingRequest:id,title,quantity', 'user:id,name'])->latest('id');
        $state === 'pending' ? $waiting($query) : $query->whereNotNull('supplier_status')->where('supplier_status', '!=', 'pending')->whereNot(fn (Builder $q) => $waiting($q));

        return [...$this->page($query->paginate(self::PER_PAGE, ['*'], 'page', $page), fn (RequestOffer $offer): array => [
            'id' => $offer->id,
            'requestId' => $offer->sourcing_request_id,
            'title' => $offer->sourcingRequest->title ?? 'Request',
            'brokerName' => $offer->user->name,
            'name' => $offer->name,
            'quantity' => $offer->quantity,
            'unitPrice' => (float) $offer->unit_price,
            'status' => $offer->status,
            'statusLabel' => OfferStatus::tryFrom($offer->status)?->label() ?? Str::headline($offer->status),
            'supplierStatus' => $offer->supplier_status,
            'terms' => $offer->supplier_terms,
            'awaitingStock' => $offer->status === OfferStatus::Selected->value && $offer->availability_confirmed_at === null,
            'at' => $offer->created_at?->toDateString(),
        ]), 'counts' => [
            'pending' => $waiting($base())->count(),
        ]];
    }

    /**
     * Products made for one request that the trader owns or sells. They are listed here, apart from the public range.
     *
     * @return array<string, mixed>
     */
    public function requestProducts(User $trader, int $page): array
    {
        $query = Product::query()->where('visibility', '!=', 'public')->with('primaryImage')
            ->where(fn (Builder $q) => $q->where('seller_id', $trader->id)
                ->orWhereIn('id', BrokerListing::query()->where('broker_id', $trader->id)->select('product_id')))
            ->latest('id');

        return $this->page($query->paginate(self::PER_PAGE, ['*'], 'page', $page), fn (Product $product): array => [
            'id' => $product->id,
            'name' => $product->name,
            'image' => $product->primaryImage?->thumbnailUrl(),
            'price' => (float) $product->price,
            'stock' => $product->stock_quantity,
            'status' => $product->status->value,
            'visibility' => $product->visibility,
            'requestId' => $product->requestOffer?->sourcing_request_id,
            'mine' => $product->seller_id === $trader->id,
        ]);
    }

    /**
     * The customer's own requests, grouped by where each stands.
     *
     * @return array<string, mixed>
     */
    public function mine(User $buyer, string $group, int $page): array
    {
        $groups = [
            'active' => [RequestStatus::Open->value, RequestStatus::OffersReceived->value],
            'selected' => [RequestStatus::OfferSelected->value],
            'ordered' => [RequestStatus::OrderPlaced->value],
            'completed' => [RequestStatus::Completed->value],
            'closed' => [RequestStatus::Cancelled->value, RequestStatus::Expired->value],
        ];
        $group = array_key_exists($group, $groups) ? $group : 'active';

        // A request that ran out of time without a status change yet still counts as expired.
        $query = SourcingRequest::query()->where('buyer_id', $buyer->id)->with(['buyer:id,name', 'images'])->withOfferCount();
        $group === 'active'
            ? $query->live()
            : $query->where(fn (Builder $q) => $q->whereIn('status', $groups[$group])
                ->when($group === 'closed', fn (Builder $c) => $c->orWhere(fn (Builder $late) => $late->whereIn('status', RequestStatus::live())->where('expires_at', '<=', now()))));

        $counts = [];

        foreach ($groups as $name => $statuses) {
            $count = SourcingRequest::query()->where('buyer_id', $buyer->id);
            $counts[$name] = $name === 'active'
                ? $count->live()->count()
                : $count->where(fn (Builder $q) => $q->whereIn('status', $statuses)
                    ->when($name === 'closed', fn (Builder $c) => $c->orWhere(fn (Builder $late) => $late->whereIn('status', RequestStatus::live())->where('expires_at', '<=', now())))
                )->count();
        }

        return [...$this->page($query->latest('id')->paginate(self::PER_PAGE, ['*'], 'page', $page), fn (SourcingRequest $item): array => [
            ...Catalog::request($item),
            'canReopen' => $item->canReopen(),
        ]), 'counts' => $counts, 'group' => $group];
    }

    /**
     * @template T
     *
     * @param  LengthAwarePaginator<int, T>  $paginator
     * @return array{items: list<array<string, mixed>>, page: int, hasMore: bool, total: int}
     */
    private function page(LengthAwarePaginator $paginator, callable $map): array
    {
        return [
            'items' => array_values(array_map($map, $paginator->items())),
            'page' => $paginator->currentPage(),
            'hasMore' => $paginator->hasMorePages(),
            'total' => $paginator->total(),
        ];
    }

    private function like(string $term): string
    {
        return addcslashes(mb_substr($term, 0, 100), '%_\\');
    }
}
