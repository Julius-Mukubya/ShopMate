<?php

namespace App\Http\Controllers\Seller;

use App\Enums\BrokerListingStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\NotificationPreference;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\ReturnRequest;
use App\Models\SellerProfile;
use App\Models\StoreMessage;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\BrokerListingService;
use App\Services\BrokerPricingService;
use App\Services\LedgerService;
use App\Services\ProductImageService;
use App\Support\Catalog;
use App\Support\SalesTrend;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    /** Optional product details, saved as typed or cleared when left empty. */
    private const OPTIONAL_FIELDS = [
        'short_description', 'sku', 'weight_kg', 'length_cm', 'width_cm', 'height_cm',
        'package_weight_kg', 'package_length_cm', 'package_width_cm', 'package_height_cm',
        'delivery_note', 'low_stock_threshold',
    ];

    public function __construct(
        private readonly ProductImageService $images,
        private readonly BrokerPricingService $pricing,
        private readonly BrokerListingService $brokerListings,
    ) {}

    public function dashboard(Request $request): Response
    {
        $seller = $this->seller($request);
        $profile = $seller->sellerProfile;
        $orders = Order::query()
            ->with(['product:id,name', 'buyer:id,name', 'broker:id,name,role,can_broker,suspended_at'])
            ->where('seller_id', $seller->id)
            ->latest()
            ->limit(5)
            ->get();
        $paid = Order::query()->where('seller_id', $seller->id)->where('payment_status', PaymentStatus::Successful);

        return Inertia::render('seller/dashboard', [
            'sellerName' => $seller->name,
            'initialView' => match ($request->query('view')) {
                'brokers' => 'Brokers',
                'orders' => 'Orders',
                'messages' => 'Messages',
                'reviews' => 'Reviews',
                'settings' => 'Settings',
                default => 'Overview',
            },
            'earningsTrend' => SalesTrend::lastTwoWeeks(
                Order::query()->where('seller_id', $seller->id),
                'seller_net_amount',
            ),
            'summary' => [
                'products' => $seller->products()->whereNull('archived_at')->count(),
                'pendingProducts' => $seller->products()->whereNull('archived_at')->where('status', ProductStatus::PendingReview)->count(),
                'paidOrders' => (clone $paid)->count(),
                'grossSales' => (float) (clone $paid)->sum('gross_amount'),
                // The same figure Finances shows: what the earnings ledger holds for this shop.
                'earnings' => (float) app(LedgerService::class)->balance($seller)['earned'],
            ],
            'attention' => [
                'rejectedProducts' => $seller->products()->whereNull('archived_at')->where('status', ProductStatus::Rejected)->count(),
                'lowStock' => $seller->products()->whereNull('archived_at')->whereNotNull('low_stock_threshold')
                    ->with(['variants' => fn ($query) => $query->whereNull('archived_at'), 'activeReservations'])->get()
                    ->filter(fn (Product $product): bool => ($free = $product->totalFreeStock()) !== null && $free <= $product->low_stock_threshold)
                    ->count(),
                'returnsToDecide' => ReturnRequest::query()->where('status', 'requested')
                    ->whereHas('order', fn ($query) => $query->where('seller_id', $seller->id))->count(),
            ],
            'platformMarkupCap' => $this->pricing->platformMarkupCap(),
            // Counted over every order, not only the latest shown below.
            'orderTotals' => [
                'all' => Order::query()->where('seller_id', $seller->id)->count(),
                'toSend' => Order::query()->where('seller_id', $seller->id)
                    ->where('payment_status', PaymentStatus::Successful)
                    ->where('status', OrderStatus::Processing)->count(),
            ],
            'shopStatus' => [
                'status' => $profile->status ?? 'open',
                'reason' => $profile?->status_reason,
            ],
            'notificationTopics' => collect(AppNotice::TOPICS)->map(fn (string $label, string $topic): array => [
                'topic' => $topic,
                'label' => $label,
                'inApp' => (bool) (NotificationPreference::query()->where('user_id', $seller->id)->where('topic', $topic)->value('in_app') ?? true),
            ])->values(),
            'settings' => [
                'phone' => $profile->phone ?? '',
                'email' => $profile->email ?? '',
                'district' => $profile->district ?? '',
                'town' => $profile->town ?? '',
                'deliveryPolicy' => $profile->delivery_policy ?? '',
                'returnsPolicy' => $profile->returns_policy ?? '',
                'businessName' => $profile->business_name ?? $seller->name,
                'logo' => $profile?->logoUrl(),
                'category' => $profile->category ?? '',
                'location' => $profile->location ?? '',
                'description' => $profile->description ?? '',
                'isAcceptingBrokers' => $profile->is_accepting_brokers ?? false,
                'maxMarkupPercent' => $profile->max_markup_percent ?? '20.00',
                'minOrderValue' => $profile->min_order_value ?? '0.00',
            ],
            'categories' => Catalog::categories(),
            // The latest few, for the overview; the Orders page pages through the rest.
            'orders' => $orders->map(fn (Order $order): array => CentreController::orderRow($order))->values(),
            'brokerApplications' => BrokerApplication::query()
                ->with('broker:id,name,email')
                ->where('seller_id', $seller->id)
                ->latest()
                ->get()
                ->map(fn (BrokerApplication $application): array => [
                    'id' => $application->id,
                    'brokerName' => $application->broker->name,
                    'brokerEmail' => $application->broker->email,
                    'status' => $application->status->value,
                    'pricingModel' => $application->pricing_model?->value,
                    'maxMarkupPercent' => $application->max_markup_percent,
                    'pitchNote' => $application->pitch_note,
                ])->values(),
            // Each product open to brokers: how many hold a place, who they are, who is waiting.
            'brokerProducts' => $this->brokerProducts($seller),
            'payouts' => Payout::query()->where('user_id', $seller->id)->latest()->get()
                ->map(fn (Payout $payout): array => [
                    'id' => $payout->id,
                    'amount' => (float) $payout->amount,
                    'method' => $payout->method,
                    'status' => $payout->status,
                    'createdAt' => $payout->created_at?->toDateString(),
                ])->values(),
            // Only published reviews: ones a moderator hid stay hidden here too.
            'reviewSummary' => [
                'count' => ProductReview::query()->where('status', 'published')
                    ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))->count(),
                'average' => ($average = ProductReview::query()->where('status', 'published')
                    ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))->avg('rating')) === null
                    ? null
                    : (float) $average,
            ],
            'reviews' => ProductReview::query()
                ->where('status', 'published')
                ->with(['product:id,name', 'user:id,name'])
                ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn (ProductReview $review): array => [
                    'id' => $review->id,
                    'productName' => $review->product->name,
                    'author' => $review->user->name,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                ])->values(),
            'messages' => StoreMessage::query()
                ->with(['sender:id,name', 'recipient:id,name'])
                ->where(fn ($query) => $query->where('recipient_id', $seller->id)->orWhere('sender_id', $seller->id))
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn (StoreMessage $message): array => [
                    'id' => $message->id,
                    'fromMe' => $message->sender_id === $seller->id,
                    'otherId' => $message->sender_id === $seller->id ? $message->recipient_id : $message->sender_id,
                    'otherName' => $message->sender_id === $seller->id ? $message->recipient->name : $message->sender->name,
                    'body' => $message->body,
                    'createdAt' => $message->created_at?->toDateTimeString(),
                ])->values(),
        ]);
    }

    public function index(Request $request): Response
    {
        $archived = $request->boolean('archived');

        $products = $this->seller($request)->products()
            ->with(['primaryImage', 'variants', 'activeReservations'])
            ->when($archived, fn ($q) => $q->whereNotNull('archived_at'), fn ($q) => $q->whereNull('archived_at'))
            ->latest()
            ->orderByDesc('id')
            ->get();

        return Inertia::render('seller/products', [
            'archived' => $archived,
            'products' => $products->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'price' => (float) $product->price,
                'image' => $product->primaryImage?->thumbnailUrl(),
                'status' => $product->status->value,
                'moderationNote' => $product->moderation_note,
                'sku' => $product->sku,
                'stock' => $product->totalFreeStock(),
                'lowStockThreshold' => $product->low_stock_threshold,
                'options' => $product->variants->count(),
            ])->values(),
        ]);
    }

    public function create(): Response
    {
        return $this->form(null);
    }

    public function edit(Request $request, Product $product): Response
    {
        $this->authorizeOwner($request, $product);

        return $this->form($product->load(['images', 'variants', 'details']));
    }

    public function store(StoreProductRequest $request): RedirectResponse
    {
        $seller = $this->seller($request);

        DB::transaction(function () use ($request, $seller): void {
            $product = $seller->products()->create([
                ...$this->attributes($request),
                'status' => ProductStatus::PendingReview,
            ]);
            $this->saveDetails($product, $request);
            $this->saveVariants($product, $request);
            $this->saveImages($product, $request);
        });

        if ($request->boolean('add_another')) {
            return to_route('seller.products.create')->with('success', 'Product saved. Add the next one.');
        }

        return to_route('seller.products.index')->with('success', 'Product saved. It will appear after review.');
    }

    /**
     * A copy to start from: the same details and options, with no stock, no
     * photos and no product code (stock and codes belong to one product), and
     * it is reviewed like any new product.
     */
    public function duplicate(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeOwner($request, $product);
        $product->load(['variants', 'details', 'images']);
        $withPhotos = $request->boolean('include_photos');

        $copy = DB::transaction(function () use ($product, $withPhotos): Product {
            $copy = $product->replicate([
                'slug', 'sku', 'status', 'moderation_note', 'archived_at', 'stock_quantity', 'name', 'reviewed_by', 'reviewed_at',
            ]);
            $copy->name = mb_substr($product->name, 0, 240).' (copy)';
            // Not reviewed until the supplier has checked the copy and saved it.
            $copy->status = ProductStatus::Incomplete;
            $copy->stock_quantity = $product->stock_quantity === null ? null : 0;
            $copy->save();

            if ($withPhotos) {
                foreach ($product->images as $image) {
                    $this->images->copy($image, $copy);
                }
            }

            $copy->details()->createMany($product->details->map(fn ($detail): array => [
                'name' => $detail->name,
                'value' => $detail->value,
            ])->all());

            foreach ($product->variants->whereNull('archived_at') as $variant) {
                $copy->variants()->create([
                    'size' => $variant->size,
                    'color' => $variant->color,
                    'price' => $variant->price,
                    'stock_quantity' => $variant->stock_quantity === null ? null : 0,
                ]);
            }

            return $copy;
        });

        return to_route('seller.products.edit', $copy)->with('success', 'Copy made. Check it, add what is missing and save to send it for review.');
    }

    public function update(StoreProductRequest $request, Product $product): RedirectResponse
    {
        DB::transaction(function () use ($request, $product): void {
            // Lock the row and read it fresh: a sale may have changed the stock
            // since this form was opened, and that sale must not be undone.
            Product::query()->whereKey($product->id)->lockForUpdate()->first();
            $product->refresh();

            $attributes = $this->attributes($request);
            $attributes['stock_quantity'] = $this->reconcileStock(
                $request->validated('stock_quantity'),
                $request->validated('stock_loaded'),
                $product->stock_quantity,
            );
            $oldTerms = $product->only(['broker_earning_model', 'broker_earning_percent', 'max_brokers', 'broker_requires_approval']);
            $product->fill($attributes);
            $termsChanged = $product->isDirty(array_keys($oldTerms));
            $oldBrand = $product->detailValues()['brand'] ?? [];

            // What buyers read or see is reviewed again; price and stock are not.
            $needsReview = $product->isDirty(['name', 'description', 'category', 'subcategory'])
                || $request->file('images', []) !== []
                || $product->status === ProductStatus::Rejected;
            $priceChanged = $product->isDirty('price');

            if ($needsReview || $product->status === ProductStatus::Incomplete) {
                $product->status = ProductStatus::PendingReview;
                $product->moderation_note = null;
            }

            $product->save();
            $this->saveDetails($product, $request);

            // A brand is typed by the seller, so a new one is reviewed too.
            if (($product->load('details')->detailValues()['brand'] ?? []) !== $oldBrand
                && $product->status !== ProductStatus::PendingReview) {
                $product->update(['status' => ProductStatus::PendingReview, 'moderation_note' => null]);
            }

            $this->saveVariants($product, $request);
            $this->saveImages($product, $request);

            if ($termsChanged) {
                $this->brokerListings->termsChanged($product, $oldTerms, $request->user());
            }

            if ($priceChanged) {
                // Brokers keep the same markup percentage on the new price.
                foreach ($product->brokerListings as $listing) {
                    $listing->update([
                        'listing_price' => $this->pricing->calculateListingPrice($product->price, (float) $listing->markup_percent),
                    ]);
                }
            }
        });

        return to_route('seller.products.index')->with('success', 'Changes saved.');
    }

    /** Archiving hides a product. Orders, reviews and photos are kept. */
    public function archive(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeOwner($request, $product);
        $product->update(['archived_at' => now()]);

        return back()->with('success', 'Product archived.');
    }

    public function restore(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeOwner($request, $product);
        $product->update(['archived_at' => null]);

        return back()->with('success', 'Product restored.');
    }

    private function seller(Request $request): User
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return $seller;
    }

    private function authorizeOwner(Request $request, Product $product): void
    {
        abort_unless($product->seller_id === $this->seller($request)->id, 403);
    }

    private function form(?Product $product): Response
    {
        return Inertia::render('seller/product-form', [
            'categories' => Catalog::categories(),
            'details' => Catalog::detailDefinitions(),
            'measuredCategories' => (array) config('catalog.measured', []),
            'brokerLimits' => ['default' => $this->brokerListings->defaultLimit(), 'maximum' => $this->brokerListings->platformMaximum(), 'markupCap' => $this->pricing->platformMarkupCap()],
            'shopDeliveryPolicy' => SellerProfile::query()->where('user_id', $this->seller(request())->id)->value('delivery_policy'),
            'limits' => [
                'maxImages' => (int) config('catalog.images.max_per_product', 6),
                'maxMegabytes' => round(config('catalog.images.max_kilobytes', 5120) / 1024),
            ],
            'product' => $product === null ? null : [
                'id' => $product->id,
                'name' => $product->name,
                'category' => $product->category,
                'subcategory' => $product->subcategory,
                'description' => $product->description,
                'price' => (float) $product->price,
                'compareAtPrice' => $product->compare_at_price !== null ? (float) $product->compare_at_price : null,
                'details' => (object) $product->detailValues(),
                'stockQuantity' => $product->stock_quantity,
                'minOrderQuantity' => $product->min_order_quantity,
                'shortDescription' => $product->short_description,
                'sku' => $product->sku,
                'weightKg' => $product->weight_kg,
                'lengthCm' => $product->length_cm,
                'widthCm' => $product->width_cm,
                'heightCm' => $product->height_cm,
                'packageWeightKg' => $product->package_weight_kg,
                'packageLengthCm' => $product->package_length_cm,
                'packageWidthCm' => $product->package_width_cm,
                'packageHeightCm' => $product->package_height_cm,
                'deliveryNote' => $product->delivery_note,
                'lowStockThreshold' => $product->low_stock_threshold,
                'isResellable' => $product->is_resellable,
                'brokerEarningModel' => $product->broker_earning_model,
                'brokerEarningPercent' => $product->broker_earning_percent === null ? null : (float) $product->broker_earning_percent,
                'maxBrokers' => $product->max_brokers,
                'brokerRequiresApproval' => $product->broker_requires_approval,
                'variants' => $product->variants->map(fn ($variant): array => [
                    'id' => $variant->id,
                    'size' => $variant->size,
                    'color' => $variant->color,
                    'price' => $variant->price !== null ? (float) $variant->price : null,
                    'stockQuantity' => $variant->stock_quantity,
                ])->values(),
                'images' => $product->images->map(fn ($image): array => [
                    'id' => $image->id,
                    'url' => $image->thumbnailUrl(),
                    'isPrimary' => $image->is_primary,
                ])->values(),
            ],
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function brokerProducts(User $seller): array
    {
        $products = Product::query()
            ->where('seller_id', $seller->id)
            ->where('is_resellable', true)
            ->whereNull('archived_at')
            ->withCount(['brokerListings as positions' => fn ($listings) => $listings->whereIn('status', BrokerListingStatus::holdingPosition())])
            // Products with the most brokers first, so full ones are easy to find.
            ->orderByDesc('positions')
            ->orderByDesc('id')
            ->limit(100)
            ->get();
        $listings = BrokerListing::query()
            ->whereIn('product_id', $products->modelKeys())
            ->whereIn('status', BrokerListingStatus::holdingPosition())
            ->with(['broker:id,name', 'broker.brokerProfile'])
            ->orderBy('id')
            ->get()
            ->groupBy('product_id');

        return $products->map(function (Product $product) use ($listings): array {
            $limit = $this->brokerListings->limitFor($product);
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
        })->values()->all();
    }

    /** @return array<string, mixed> */
    private function attributes(StoreProductRequest $request): array
    {
        $data = $request->safe()->only(['name', 'category', 'subcategory', 'description', 'price', 'stock_quantity']);
        $data['subcategory'] ??= null;
        $data['compare_at_price'] = $request->validated('compare_at_price');
        $data['min_order_quantity'] = (int) ($request->validated('min_order_quantity') ?? 1);
        $data['is_resellable'] = $request->boolean('is_resellable', true);

        // Only what the form sent, so an older form leaves the broker terms alone.
        if ($request->exists('broker_earning_model')) {
            $data['broker_earning_model'] = $request->validated('broker_earning_model') ?? 'markup';
            $data['broker_earning_percent'] = $request->validated('broker_earning_percent');
            $data['max_brokers'] = $request->validated('max_brokers');
            $data['broker_requires_approval'] = $request->boolean('broker_requires_approval');
        }

        // Only what the form sent: a field the form no longer shows (for example
        // the product's own measurements) keeps what is already stored.
        foreach (self::OPTIONAL_FIELDS as $field) {
            if ($request->exists($field)) {
                $data[$field] = $request->validated($field);
            }
        }

        return $data;
    }

    /** Replaces the product's details with those that apply to its category. */
    private function saveDetails(Product $product, StoreProductRequest $request): void
    {
        $given = (array) ($request->validated('details') ?? []);
        $rows = [];

        foreach ((array) config("catalog.categories.{$product->category}.details", []) as $name) {
            $values = $given[$name] ?? null;
            $values = is_array($values) ? $values : [$values];

            foreach ($values as $value) {
                // Brand: trimmed, single spaces, so "Tecno " and "Tecno" match.
                $value = is_string($value) ? trim((string) preg_replace('/\s+/', ' ', $value)) : '';

                if ($value !== '') {
                    $rows[$name.'|'.mb_strtolower($value)] = ['name' => $name, 'value' => $value];
                }
            }
        }

        $product->details()->delete();
        $product->details()->createMany(array_values($rows));
    }

    /** Options left out of the form are archived, so past orders still resolve. */
    private function saveVariants(Product $product, StoreProductRequest $request): void
    {
        $kept = [];

        foreach ($request->validated('variants') ?? [] as $row) {
            $variant = isset($row['id']) ? $product->variants()->whereKey($row['id'])->lockForUpdate()->first() : null;
            $values = [
                'size' => $row['size'] ?? null,
                'color' => $row['color'] ?? null,
                'price' => $row['price'] ?? null,
                'stock_quantity' => $variant === null
                    ? $row['stock_quantity']
                    : $this->reconcileStock($row['stock_quantity'], $row['stock_loaded'] ?? null, $variant->stock_quantity),
            ];

            if ($variant === null) {
                $variant = $product->variants()->create($values);
            } else {
                $variant->update($values);
            }

            $kept[] = $variant->id;
        }

        $product->variants()->whereNotIn('id', $kept)->update(['archived_at' => now()]);
    }

    /**
     * The count to store. When the stock changed since the form was opened
     * (for example a sale), the supplier's own change is applied on top of the
     * current count instead of replacing it.
     */
    private function reconcileStock(mixed $submitted, mixed $loaded, ?int $current): ?int
    {
        if ($submitted === null || $submitted === '') {
            return $current;
        }

        $submitted = (int) $submitted;

        if ($loaded === null || $loaded === '' || $current === null || (int) $loaded === $current) {
            return $submitted;
        }

        return max(0, $current + ($submitted - (int) $loaded));
    }

    private function saveImages(Product $product, StoreProductRequest $request): void
    {
        $remove = $request->validated('remove_image_ids') ?? [];

        foreach ($product->images()->whereIn('id', $remove)->get() as $image) {
            $this->images->delete($image);
        }

        // New photos arrive in the order the supplier arranged them; "new:N" names the Nth.
        $created = [];

        foreach (array_values($request->file('images', [])) as $index => $file) {
            $created[$index] = $this->images->store($product, $file);
        }

        $ids = $product->images()->pluck('id')->all();
        $resolve = function (string $token) use ($created, $ids): ?int {
            if (str_starts_with($token, 'new:')) {
                return ($created[(int) substr($token, 4)] ?? null)?->id;
            }

            return in_array((int) $token, $ids, true) ? (int) $token : null;
        };

        $position = 0;

        foreach ((array) ($request->validated('image_order') ?? []) as $token) {
            $id = $resolve((string) $token);

            if ($id !== null) {
                $product->images()->whereKey($id)->update(['position' => ++$position]);
            }
        }

        $cover = $request->validated('image_cover') !== null
            ? $resolve((string) $request->validated('image_cover'))
            : ($request->validated('primary_image_id') !== null ? (int) $request->validated('primary_image_id') : null);

        if ($cover !== null) {
            $this->images->makePrimary($product, $cover);
        }
    }
}
