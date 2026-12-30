<?php

namespace App\Http\Controllers\Seller;

use App\Enums\BrokerListingStatus;
use App\Enums\OfferStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Location\DeliveryLocation;
use App\Models\BrokerListing;
use App\Models\Conversation;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\ProductVariant;
use App\Models\RequestOffer;
use App\Models\Settlement;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Observers\StockObserver;
use App\Services\BrokerListingService;
use App\Services\CashCollectionService;
use App\Services\CodCancellationService;
use App\Services\LedgerService;
use App\Services\RequestMatchingService;
use App\Support\MoneyPolicy;
use App\Support\Workspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The read side of the Supplier Centre, and stock adjustments. Everything is
 * read from the shared tables, for the signed-in shop only, so the figures a
 * supplier sees are the ones administrators see.
 */
class CentreController extends Controller
{
    /**
     * One order as the Supplier Centre lists it.
     *
     * @return array<string, mixed>
     */
    public static function orderRow(Order $order): array
    {
        return [
            'id' => $order->id,
            'orderNumber' => $order->order_number,
            'productName' => $order->product_name ?? $order->product->name,
            'variantLabel' => $order->variant_label,
            'buyerName' => $order->buyer->name,
            'brokerName' => $order->broker?->name,
            'quantity' => $order->quantity,
            'sellerNetAmount' => (float) $order->seller_net_amount,
            'delivery' => implode(', ', array_filter([
                $order->getAttribute('shipping_address'),
                $order->getAttribute('shipping_city'),
                $order->getAttribute('shipping_phone'),
            ])),
            'destination' => DeliveryLocation::destination($order),
            'status' => $order->status->value,
            'paymentStatus' => $order->payment_status->value,
            'paymentMethod' => $order->payment_method,
            // Cash the shop is due to collect from the customer, and whether it may be recorded yet.
            'cashDue' => $order->isCashOnDelivery() && $order->payment_status !== PaymentStatus::Successful && $order->status !== OrderStatus::Cancelled ? (float) $order->payableAmount() : null,
            'canRecordCash' => app(CashCollectionService::class)->block($order) === null,
            // A cash order can be cancelled until it is paid; after dispatch its stock waits for the parcel to come back.
            'canCancel' => app(CodCancellationService::class)->cancelBlock($order) === null,
            'stockReturn' => $order->stock_return_status,
            'canConfirmReturn' => app(CodCancellationService::class)->returnBlock($order) === null,
            'createdAt' => $order->created_at?->toDateString(),
        ];
    }

    /**
     * Narrows a shop's orders to one of the filters the Orders page offers.
     *
     * @param  Builder<Order>  $query
     */
    private function orderFilter(Builder $query, string $filter): void
    {
        match ($filter) {
            // Paid, or cash on delivery (confirmed when placed), and ready for the shop to act on.
            'todo' => $query->where(fn (Builder $q) => $q->where('payment_status', PaymentStatus::Successful)->orWhere('payment_method', Order::PAY_ON_DELIVERY))
                ->whereIn('status', [OrderStatus::Processing, OrderStatus::NeedsAttention]),
            'unpaid' => $query->where('payment_status', '!=', PaymentStatus::Successful)
                ->where('payment_method', '!=', Order::PAY_ON_DELIVERY)
                ->where('status', '!=', OrderStatus::Cancelled),
            'cash' => $query->where('payment_method', Order::PAY_ON_DELIVERY)->where('payment_status', '!=', PaymentStatus::Successful)
                ->whereIn('status', [OrderStatus::Shipped, OrderStatus::Delivered]),
            'shipped' => $query->where(fn (Builder $q) => $q->where('payment_status', PaymentStatus::Successful)->orWhere('payment_method', Order::PAY_ON_DELIVERY))->where('status', OrderStatus::Shipped),
            'delivered' => $query->where('status', OrderStatus::Delivered),
            default => null,
        };
    }

    /** The shop's orders, newest first, one page at a time, with a count for every filter. */
    public function orders(Request $request): JsonResponse
    {
        $seller = $this->seller($request);
        $filters = ['all', 'todo', 'unpaid', 'cash', 'shipped', 'delivered'];
        $filter = in_array($request->query('filter'), $filters, true) ? (string) $request->query('filter') : 'all';

        $base = fn (): Builder => Order::query()->where('seller_id', $seller->id);
        $query = $base();
        $this->orderFilter($query, $filter);

        $page = $query->with(['product:id,name', 'buyer:id,name', 'broker:id,name,role,can_broker,suspended_at'])
            ->orderByDesc('id')->paginate(20)->withQueryString();

        $counts = [];
        foreach ($filters as $name) {
            $counted = $base();
            $this->orderFilter($counted, $name);
            $counts[$name] = $counted->count();
        }

        return response()->json([
            'orders' => collect($page->items())->map(fn (Order $order): array => self::orderRow($order))->values(),
            'counts' => $counts,
            'page' => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'total' => $page->total(),
        ]);
    }

    /**
     * The shop's products that brokers sell or may sell, one page at a time, with
     * the brokers on each: search by name and filter by how full a product is, all
     * in the database. Waiting requests are listed with the brokers but hold no place.
     */
    public function brokerProducts(Request $request, BrokerListingService $service): JsonResponse
    {
        $seller = $this->seller($request);
        $filters = ['all', 'waiting', 'full', 'over', 'open', 'commission', 'markup'];
        $filter = in_array($request->query('filter'), $filters, true) ? (string) $request->query('filter') : 'all';
        $search = mb_substr(trim((string) $request->query('search', '')), 0, 100);
        $live = array_map(fn (BrokerListingStatus $status): string => $status->value, BrokerListingStatus::live());
        $holding = array_map(fn (BrokerListingStatus $status): string => $status->value, BrokerListingStatus::holdingPosition());

        // Products open to brokers, or that still have brokers after being closed.
        $base = fn (): Builder => Product::query()
            ->where('seller_id', $seller->id)
            ->whereNull('archived_at')
            ->where(fn (Builder $open) => $open->where('is_resellable', true)->orWhereHas('brokerListings', fn ($l) => $l->whereIn('status', $live)));
        $narrow = function (Builder $query, string $name) use ($service): void {
            match ($name) {
                'waiting' => $query->whereHas('brokerListings', fn ($l) => $l->where('status', BrokerListingStatus::AwaitingApproval)),
                'full', 'over', 'open' => $service->whereFullness($query, $name),
                'commission' => $query->where('broker_earning_model', 'commission'),
                'markup' => $query->where('broker_earning_model', 'markup'),
                default => null,
            };
        };

        $query = $base();
        $narrow($query, $filter);
        $page = $query
            ->when($search !== '', fn (Builder $q) => $q->where('name', 'like', '%'.addcslashes($search, '%_'.chr(92)).'%'))
            ->withCount([
                'brokerListings as positions' => fn ($l) => $l->whereIn('status', $holding),
                'brokerListings as waiting' => fn ($l) => $l->where('status', BrokerListingStatus::AwaitingApproval),
            ])
            // Requests to answer first, then the busiest products.
            ->orderByDesc('waiting')
            ->orderByDesc('positions')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString();

        $listings = BrokerListing::query()
            ->whereIn('product_id', collect($page->items())->pluck('id'))
            ->whereIn('status', $live)
            ->with(['broker:id,name', 'broker.brokerProfile'])
            ->orderBy('id')
            ->get()
            ->groupBy('product_id');

        $counts = [];
        foreach ($filters as $name) {
            $counted = $base();
            $narrow($counted, $name);
            $counts[$name] = $counted->count();
        }

        return response()->json([
            'products' => collect($page->items())->map(function (Product $product) use ($service, $listings): array {
                $limit = $service->limitFor($product);
                $used = (int) $product->getAttribute('positions');

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'earningModel' => $product->broker_earning_model,
                    'earningPercent' => $product->broker_earning_percent === null ? null : (float) $product->broker_earning_percent,
                    'requiresApproval' => $product->broker_requires_approval,
                    'limit' => $limit,
                    'used' => $used,
                    'open' => max(0, $limit - $used),
                    'over' => $used > $limit,
                    'brokers' => ($listings[$product->id] ?? collect())->map(fn (BrokerListing $listing): array => [
                        'id' => $listing->id,
                        'name' => $listing->broker->brokerProfile->display_name ?? $listing->broker->name,
                        'status' => $listing->status->value,
                        'price' => (float) $listing->listing_price,
                        'earningModel' => $listing->earning_model,
                        'percent' => $listing->earning_model === 'commission' ? (float) $listing->commission_percent : (float) $listing->markup_percent,
                    ])->values()->all(),
                ];
            })->values(),
            'counts' => $counts,
            'page' => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'total' => $page->total(),
        ]);
    }

    /** Stock, what is held for unpaid orders, and the recent movements. */
    public function inventory(Request $request): JsonResponse
    {
        $seller = $this->seller($request);

        $products = Product::query()
            ->where('seller_id', $seller->id)
            ->with(['variants' => fn ($query) => $query->whereNull('archived_at'), 'activeReservations', 'primaryImage'])
            ->orderByDesc('id')
            ->get();

        $rows = $products->map(function (Product $product): array {
            $variants = $product->variants->map(fn (ProductVariant $variant): array => [
                'id' => $variant->id,
                'label' => implode(' / ', array_filter([$variant->size, $variant->color])),
                'stock' => $variant->stock_quantity,
                'free' => $product->freeStock($variant),
            ])->values()->all();

            $total = $variants === []
                ? $product->stock_quantity
                : (in_array(null, array_column($variants, 'stock'), true) ? null : array_sum(array_column($variants, 'stock')));
            $free = $product->totalFreeStock();

            return [
                'id' => $product->id,
                'name' => $product->name,
                'sku' => $product->sku,
                'image' => $product->primaryImage?->thumbnailUrl(),
                'status' => $product->status->value,
                'archived' => $product->archived_at !== null,
                'stock' => $total,
                'free' => $free,
                'held' => $total !== null && $free !== null ? max(0, $total - $free) : 0,
                'threshold' => $product->low_stock_threshold,
                'low' => $free !== null && $product->low_stock_threshold !== null && $free <= $product->low_stock_threshold,
                'variants' => $variants,
            ];
        })->values();

        $movements = InventoryMovement::query()
            ->whereIn('product_id', $products->pluck('id'))
            ->with(['product:id,name', 'actor:id,name'])
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(fn (InventoryMovement $movement): array => [
                'id' => $movement->id,
                'at' => $movement->created_at?->toIso8601String(),
                'product' => $movement->product->name,
                'type' => $movement->type,
                'quantity' => $movement->quantity,
                'balanceAfter' => $movement->balance_after,
                'note' => $movement->note,
                'by' => $movement->actor?->name,
            ])->values();

        return response()->json([
            'products' => $rows,
            'movements' => $movements,
            'summary' => [
                'products' => $rows->count(),
                'untracked' => $rows->whereNull('stock')->count(),
                'low' => $rows->where('low', true)->where('free', '>', 0)->count(),
                'out' => $rows->filter(fn (array $row): bool => $row['free'] === 0)->count(),
            ],
        ]);
    }

    /** Adds to, removes from, or sets a count, with a reason that is kept. */
    public function adjust(Request $request, Product $product): JsonResponse
    {
        $seller = $this->seller($request);
        abort_unless($product->seller_id === $seller->id, 403);

        $data = $request->validate([
            'mode' => ['required', Rule::in(['add', 'remove', 'set'])],
            'quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'reason' => ['required', 'string', 'min:3', 'max:500'],
            'variant_id' => ['nullable', 'integer'],
            'threshold' => ['nullable', 'integer', 'min:0', 'max:1000000'],
        ]);

        DB::transaction(function () use ($data, $product): void {
            $locked = Product::query()->whereKey($product->id)->lockForUpdate()->firstOrFail();
            $row = $locked;

            if (($data['variant_id'] ?? null) !== null) {
                $row = ProductVariant::query()
                    ->where('product_id', $locked->id)->whereNull('archived_at')
                    ->whereKey($data['variant_id'])->lockForUpdate()->first()
                    ?? throw ValidationException::withMessages(['variant_id' => 'That option does not belong to this product.']);
            } elseif ($locked->variants()->whereNull('archived_at')->exists()) {
                throw ValidationException::withMessages(['variant_id' => 'Choose which size or colour to change.']);
            }

            $current = $row->stock_quantity;
            $target = match ($data['mode']) {
                'set' => $data['quantity'],
                'add' => ($current ?? 0) + $data['quantity'],
                default => ($current ?? 0) - $data['quantity'],
            };

            if ($target < 0) {
                throw ValidationException::withMessages(['quantity' => 'You cannot remove more than you have.']);
            }

            if ($target !== $current) {
                StockObserver::during('adjustment', null, function () use ($row, $target): void {
                    $row->stock_quantity = $target;
                    $row->save();
                }, $data['reason']);
            }

            if (array_key_exists('threshold', $data) && $data['threshold'] !== $locked->low_stock_threshold) {
                $locked->update(['low_stock_threshold' => $data['threshold']]);
            }
        });

        return $this->inventory($request);
    }

    /** What the shop has earned, from the earnings ledger. */
    public function finances(Request $request, LedgerService $ledger): JsonResponse
    {
        $seller = $this->seller($request);
        $balance = $ledger->balance($seller);

        $entries = LedgerEntry::query()
            ->where('user_id', $seller->id)->where('account_type', LedgerService::ACCOUNT_SUPPLIER)
            ->with('order:id,order_number,payment_method')
            ->latest('id')->limit(100)->get()
            ->map(fn (LedgerEntry $entry): array => [
                'id' => $entry->id,
                'at' => $entry->created_at?->toIso8601String(),
                'order' => $entry->order?->order_number,
                'type' => $entry->entry_type,
                'amount' => (float) $entry->amount,
                'availableAt' => $entry->available_at?->toIso8601String(),
                'memo' => $entry->memo,
                'cash' => $entry->order?->payment_method === Order::PAY_ON_DELIVERY,
            ])->values();

        $settlements = Settlement::query()
            ->join('orders', 'orders.id', '=', 'settlements.order_id')
            ->where('orders.seller_id', $seller->id)
            ->select('settlements.status', 'orders.payment_method', DB::raw('count(*) as orders'), DB::raw('sum(settlements.seller_net_amount) as amount'))
            ->groupBy('settlements.status', 'orders.payment_method')->get()
            ->map(fn (Settlement $row): array => [
                'status' => $row->status,
                'cash' => $row->getAttribute('payment_method') === Order::PAY_ON_DELIVERY,
                'orders' => (int) $row->getAttribute('orders'),
                'amount' => (float) $row->getAttribute('amount'),
            ])
            ->values();

        $paidOrders = Order::query()->where('seller_id', $seller->id)->where('payment_status', PaymentStatus::Successful);
        $recorded = LedgerEntry::query()->where('user_id', $seller->id)->where('account_type', LedgerService::ACCOUNT_SUPPLIER)
            ->whereNotNull('order_id')->distinct()->pluck('order_id');

        return response()->json([
            'balance' => $balance,
            'entries' => $entries,
            'settlements' => $settlements,
            'payoutsEnabled' => MoneyPolicy::payoutsEnabled(),
            'releaseDays' => MoneyPolicy::releaseAfterDays(),
            'payouts' => Payout::query()->where('user_id', $seller->id)->latest()->limit(50)->get()
                ->map(fn (Payout $payout): array => [
                    'id' => $payout->id,
                    'amount' => (float) $payout->amount,
                    'method' => $payout->method,
                    'status' => $payout->status,
                    'at' => $payout->created_at?->toDateString(),
                ])->values(),
            // Paid orders that have no earnings entry yet; administrators can create them.
            'unrecordedOrders' => (clone $paidOrders)->whereNotIn('id', $recorded)->count(),
        ]);
    }

    /** Sales over the last 7, 30 or 90 days, from the shop's own orders. */
    public function analytics(Request $request): JsonResponse
    {
        $seller = $this->seller($request);
        $days = in_array((int) $request->query('days'), [7, 30, 90], true) ? (int) $request->query('days') : 30;
        $from = now()->subDays($days - 1)->startOfDay();

        $paid = Order::query()->where('seller_id', $seller->id)
            ->where('payment_status', PaymentStatus::Successful)->where('paid_at', '>=', $from)->get(['id', 'paid_at', 'gross_amount', 'seller_net_amount', 'product_id', 'product_name', 'quantity']);

        $byDay = $paid->groupBy(fn (Order $order): string => (string) $order->paid_at?->toDateString());
        $series = [];

        for ($i = 0; $i < $days; $i++) {
            $date = $from->copy()->addDays($i)->toDateString();
            $day = $byDay->get($date, collect());
            $series[] = [
                'date' => $date,
                'orders' => $day->count(),
                'gross' => round((float) $day->sum('gross_amount'), 2),
                'net' => round((float) $day->sum('seller_net_amount'), 2),
            ];
        }

        $top = $paid->groupBy('product_id')->map(fn ($lines): array => [
            'name' => (string) ($lines->first()->product_name ?? 'Product'),
            'units' => (int) $lines->sum('quantity'),
            'net' => round((float) $lines->sum('seller_net_amount'), 2),
        ])->sortByDesc('net')->take(5)->values();

        $all = Order::query()->where('seller_id', $seller->id)->where('created_at', '>=', $from);

        return response()->json([
            'days' => $days,
            'series' => $series,
            'totals' => [
                'orders' => (clone $all)->count(),
                'paid' => $paid->count(),
                'gross' => round((float) $paid->sum('gross_amount'), 2),
                'net' => round((float) $paid->sum('seller_net_amount'), 2),
            ],
            'byStatus' => (clone $all)->select('status', DB::raw('count(*) as total'))->groupBy('status')->pluck('total', 'status'),
            'top' => $top,
        ]);
    }

    /** Open buyer requests this shop can answer, and the offers it has made. */
    public function requests(Request $request): JsonResponse
    {
        $seller = $this->seller($request);

        $mine = RequestOffer::query()->where('user_id', $seller->id)->with('sourcingRequest:id,title,quantity')->latest('id')->limit(50)->get();

        return response()->json([
            'open' => app(RequestMatchingService::class)->relevantRequests($seller)->with('images')
                ->whereNotIn('id', $mine->whereIn('status', OfferStatus::counted())->pluck('sourcing_request_id'))
                ->latest('id')->limit(50)->get()
                ->map(fn (SourcingRequest $item): array => [
                    'id' => $item->id,
                    'title' => $item->title,
                    'category' => $item->category,
                    'subcategory' => $item->subcategory,
                    'image' => $item->images->first()?->thumbnailUrl(),
                    'quantity' => $item->quantity,
                    'budgetMin' => (float) $item->budget_min,
                    'budgetMax' => (float) $item->budget_max,
                    'at' => $item->created_at?->toDateString(),
                ])->values(),
            'offers' => $mine->map(fn (RequestOffer $offer): array => [
                'id' => $offer->id,
                'requestId' => $offer->sourcing_request_id,
                'title' => $offer->sourcingRequest->title ?? 'Request',
                'unitPrice' => (float) $offer->unit_price,
                'status' => $offer->status,
                'at' => $offer->created_at?->toDateString(),
            ])->values(),
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $seller = $this->seller($request);

        return response()->json([
            'unread' => $seller->unreadNotifications()->count(),
            'items' => $seller->notifications()->latest()->limit(50)->get()
                ->map(fn (DatabaseNotification $notification): array => [
                    'id' => $notification->id,
                    'kind' => (string) ($notification->data['kind'] ?? 'update'),
                    'title' => (string) ($notification->data['title'] ?? 'Update'),
                    'message' => (string) ($notification->data['message'] ?? ''),
                    'url' => Workspace::localise($seller, $notification->data['url'] ?? null),
                    'read' => $notification->read_at !== null,
                    'at' => $notification->created_at?->toIso8601String(),
                ])->values(),
        ]);
    }

    /** The shop's conversations, newest first, with the last message. */
    public function conversations(Request $request): JsonResponse
    {
        $seller = $this->seller($request);

        $list = Conversation::query()
            ->whereHas('participants', fn (Builder $query) => $query->where('users.id', $seller->id))
            ->with(['participants:id,name', 'messages' => fn ($query) => $query->latest('id')->limit(1)])
            ->orderByDesc('last_message_at')->limit(50)->get();

        return response()->json(['items' => $list->map(function (Conversation $conversation) use ($seller): array {
            $last = $conversation->messages->first();

            return [
                'id' => $conversation->id,
                'subject' => $conversation->subject,
                'with' => $conversation->participants->where('id', '!=', $seller->id)->pluck('name')->implode(', '),
                'preview' => $last !== null ? mb_substr((string) $last->body, 0, 140) : '',
                'fromMe' => $last !== null && $last->sender_id === $seller->id,
                'at' => $conversation->last_message_at?->toIso8601String(),
            ];
        })->values()]);
    }

    /** Published reviews of this shop's products only; hidden ones stay hidden. */
    public function reviews(Request $request): JsonResponse
    {
        $seller = $this->seller($request);
        $base = ProductReview::query()->where('status', 'published')
            ->whereHas('product', fn (Builder $query) => $query->where('seller_id', $seller->id));

        return response()->json([
            'count' => (clone $base)->count(),
            'average' => (clone $base)->count() === 0 ? null : round((float) (clone $base)->avg('rating'), 1),
            'items' => (clone $base)->with(['product:id,name', 'user:id,name'])->latest('id')->limit(100)->get()
                ->map(fn (ProductReview $review): array => [
                    'id' => $review->id,
                    'productName' => $review->product->name,
                    'author' => $review->user->name,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'verified' => $review->isVerified(),
                    'at' => $review->created_at?->toDateString(),
                ])->values(),
        ]);
    }

    private function seller(Request $request): User
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return $seller;
    }
}
