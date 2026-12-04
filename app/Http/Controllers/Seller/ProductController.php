<?php

namespace App\Http\Controllers\Seller;

use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Models\BrokerApplication;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\StoreMessage;
use App\Models\User;
use App\Services\BrokerPricingService;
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
    public function __construct(
        private readonly ProductImageService $images,
        private readonly BrokerPricingService $pricing,
    ) {}

    public function dashboard(Request $request): Response
    {
        $seller = $this->seller($request);
        $profile = $seller->sellerProfile;
        $orders = Order::query()
            ->with(['product:id,name', 'buyer:id,name', 'broker:id,name,role,can_broker,suspended_at'])
            ->where('seller_id', $seller->id)
            ->latest()
            ->limit(100)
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
                'earnings' => (float) (clone $paid)->sum('seller_net_amount'),
            ],
            'platformMarkupCap' => $this->pricing->platformMarkupCap(),
            'settings' => [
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
            'orders' => $orders->map(fn (Order $order): array => [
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
                'status' => $order->status->value,
                'paymentStatus' => $order->payment_status->value,
                'createdAt' => $order->created_at?->toDateString(),
            ])->values(),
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
            'payouts' => Payout::query()->where('user_id', $seller->id)->latest()->get()
                ->map(fn (Payout $payout): array => [
                    'id' => $payout->id,
                    'amount' => (float) $payout->amount,
                    'method' => $payout->method,
                    'status' => $payout->status,
                    'createdAt' => $payout->created_at?->toDateString(),
                ])->values(),
            'reviews' => ProductReview::query()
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
                'stock' => $product->totalFreeStock(),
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

        return to_route('seller.products.index')->with('success', 'Product saved. It will appear after review.');
    }

    public function update(StoreProductRequest $request, Product $product): RedirectResponse
    {
        DB::transaction(function () use ($request, $product): void {
            $product->fill($this->attributes($request));
            $oldBrand = $product->detailValues()['brand'] ?? [];

            // What buyers read or see is reviewed again; price and stock are not.
            $needsReview = $product->isDirty(['name', 'description', 'category', 'subcategory'])
                || $request->file('images', []) !== []
                || $product->status === ProductStatus::Rejected;
            $priceChanged = $product->isDirty('price');

            if ($needsReview) {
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
                'isResellable' => $product->is_resellable,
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

    /** @return array<string, mixed> */
    private function attributes(StoreProductRequest $request): array
    {
        $data = $request->safe()->only(['name', 'category', 'subcategory', 'description', 'price', 'stock_quantity']);
        $data['subcategory'] ??= null;
        $data['compare_at_price'] = $request->validated('compare_at_price');
        $data['min_order_quantity'] = (int) ($request->validated('min_order_quantity') ?? 1);
        $data['is_resellable'] = $request->boolean('is_resellable', true);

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
            $variant = isset($row['id']) ? $product->variants()->whereKey($row['id'])->first() : null;
            $values = [
                'size' => $row['size'] ?? null,
                'color' => $row['color'] ?? null,
                'price' => $row['price'] ?? null,
                'stock_quantity' => $row['stock_quantity'],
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

    private function saveImages(Product $product, StoreProductRequest $request): void
    {
        $remove = $request->validated('remove_image_ids') ?? [];

        foreach ($product->images()->whereIn('id', $remove)->get() as $image) {
            $this->images->delete($image);
        }

        foreach ($request->file('images', []) as $file) {
            $this->images->store($product, $file);
        }

        if ($request->validated('primary_image_id') !== null) {
            $this->images->makePrimary($product, (int) $request->validated('primary_image_id'));
        }
    }
}
