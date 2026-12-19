<?php

namespace App\Models;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use App\Observers\ModerationObserver;
use App\Observers\StockObserver;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $seller_id
 * @property string $visibility
 * @property int|null $request_offer_id
 * @property string $name
 * @property string $category
 * @property string|null $subcategory
 * @property string|null $slug
 * @property string|null $description
 * @property string $price
 * @property string|null $compare_at_price
 * @property int|null $stock_quantity
 * @property int $min_order_quantity
 * @property bool $is_resellable
 * @property string $broker_earning_model
 * @property string|null $broker_earning_percent
 * @property int|null $max_brokers
 * @property bool $broker_requires_approval
 * @property string|null $short_description
 * @property string|null $sku
 * @property string|null $weight_kg
 * @property string|null $length_cm
 * @property string|null $width_cm
 * @property string|null $height_cm
 * @property string|null $package_weight_kg
 * @property string|null $package_length_cm
 * @property string|null $package_width_cm
 * @property string|null $package_height_cm
 * @property string|null $delivery_note
 * @property int|null $low_stock_threshold
 * @property ProductStatus $status
 * @property string|null $moderation_note
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 * @property Carbon|CarbonImmutable|null $archived_at
 * @property Carbon|CarbonImmutable|null $content_updated_at
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable([
    'name', 'category', 'subcategory', 'slug', 'description', 'price', 'compare_at_price', 'stock_quantity', 'min_order_quantity',
    'is_resellable', 'broker_earning_model', 'broker_earning_percent', 'max_brokers', 'broker_requires_approval', 'status', 'visibility', 'request_offer_id', 'moderation_note', 'reviewed_by', 'reviewed_at', 'archived_at',
    'short_description', 'sku', 'weight_kg', 'length_cm', 'width_cm', 'height_cm',
    'package_weight_kg', 'package_length_cm', 'package_width_cm', 'package_height_cm',
    'delivery_note', 'low_stock_threshold', 'content_updated_at',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
#[ObservedBy([ModerationObserver::class, StockObserver::class])]
class Product extends Model
{
    use ProtectsHistory;

    /** @var array<string, mixed> */
    protected $attributes = [
        'min_order_quantity' => 1,
        'is_resellable' => true,
        'broker_earning_model' => 'markup',
        'broker_requires_approval' => false,
    ];

    /** What a search engine can see of a product. Moving stock around is not one of them. */
    public const SEO_FIELDS = ['name', 'category', 'subcategory', 'description', 'short_description', 'price', 'compare_at_price', 'status', 'visibility', 'archived_at', 'sku', 'content_updated_at'];

    protected static function booted(): void
    {
        static::saving(function (Product $product): void {
            $stock = $product->isDirty('stock_quantity')
                && (((int) $product->getOriginal('stock_quantity') === 0) !== ((int) $product->stock_quantity === 0));

            if (! $product->exists || $stock || $product->isDirty(array_diff(self::SEO_FIELDS, ['content_updated_at']))) {
                $product->content_updated_at = now();
            }
        });

        static::creating(function (Product $product): void {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name).'-'.Str::lower(Str::random(6));
            }
            if (empty($product->category)) {
                $product->category = 'general';
            }
        });
    }

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'compare_at_price' => 'decimal:2',
            'stock_quantity' => 'integer',
            'min_order_quantity' => 'integer',
            'is_resellable' => 'boolean',
            'broker_earning_percent' => 'decimal:2',
            'max_brokers' => 'integer',
            'broker_requires_approval' => 'boolean',
            'low_stock_threshold' => 'integer',
            'weight_kg' => 'decimal:3',
            'length_cm' => 'decimal:2',
            'width_cm' => 'decimal:2',
            'height_cm' => 'decimal:2',
            'package_weight_kg' => 'decimal:3',
            'package_length_cm' => 'decimal:2',
            'package_width_cm' => 'decimal:2',
            'package_height_cm' => 'decimal:2',
            'status' => ProductStatus::class,
            'reviewed_at' => 'datetime',
            'archived_at' => 'datetime',
            'content_updated_at' => 'datetime',
        ];
    }

    /** Whether buyers may see and order this product. */
    /**
     * What a product still needs before it can be reviewed: a description and
     * at least one photo (the name, category and price are required on save).
     *
     * @return list<string>
     */
    public function missingRequirements(): array
    {
        $missing = [];

        if (trim((string) $this->description) === '') {
            $missing[] = 'a description';
        }

        if (! $this->images()->exists()) {
            $missing[] = 'at least one photo';
        }

        if ((float) $this->price <= 0) {
            $missing[] = 'a price';
        }

        return $missing;
    }

    /** Whether the product is in the public catalogue: approved, sold by an active shop, and not request-only. */
    public function isPublished(): bool
    {
        return $this->visibility === 'public'
            && $this->isOfferPurchasable();
    }

    public function isRequestOnly(): bool
    {
        return $this->visibility !== 'public';
    }

    /**
     * Whether the shop and product are in good standing, public or not. A customer's chosen offer is bought on
     * this test, so a product made for one request can be ordered by that customer and nobody else.
     */
    public function isOfferPurchasable(): bool
    {
        return $this->status === ProductStatus::Approved
            && $this->archived_at === null
            && $this->seller->canSell()
            && ! $this->seller->isSuspended()
            && $this->seller->sellerProfile?->status !== 'paused';
    }

    /** @param Builder<Product> $query */
    public function scopePublished(Builder $query): void
    {
        $query->where('products.status', ProductStatus::Approved)
            ->where('products.visibility', 'public')
            ->whereNull('products.archived_at')
            // Only shops that may sell now: not suspended, selling not turned off.
            ->whereHas('seller', fn (Builder $seller) => $seller
                ->whereNull('suspended_at')
                ->where(fn (Builder $access) => $access
                    ->where('role', UserRole::Seller)
                    ->orWhere('can_sell', true))
                // A shop paused by its owner or by staff shows nothing.
                ->whereDoesntHave('sellerProfile', fn (Builder $shop) => $shop->where('status', 'paused')));
    }

    /** Products that exist for one request only, whether or not they were sent to be made public. */
    /** @param Builder<Product> $query */
    public function scopeRequestOnly(Builder $query): void
    {
        $query->where('products.visibility', '!=', 'public');
    }

    /** @return BelongsTo<RequestOffer, $this> */
    public function requestOffer(): BelongsTo
    {
        return $this->belongsTo(RequestOffer::class);
    }

    /** @return BelongsTo<User, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<BrokerListing, $this> */
    public function brokerListings(): HasMany
    {
        return $this->hasMany(BrokerListing::class);
    }

    /** @return HasMany<ProductReview, $this> */
    public function reviews(): HasMany
    {
        // Reviews hidden by moderators leave the page and the averages.
        return $this->hasMany(ProductReview::class)->where('product_reviews.status', 'published');
    }

    /** @return HasMany<ProductImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderByDesc('is_primary')->orderBy('position');
    }

    /** @return HasOne<ProductImage, $this> */
    public function primaryImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    /** @return HasMany<ProductDetail, $this> Brand, condition, material and similar facts. */
    public function details(): HasMany
    {
        return $this->hasMany(ProductDetail::class);
    }

    /**
     * Details grouped by name, e.g. ['brand' => ['Tecno'], 'occasion' => ['wedding', 'party']].
     *
     * @return array<string, list<string>>
     */
    public function detailValues(): array
    {
        $values = [];

        foreach ($this->details as $detail) {
            $values[$detail->name][] = $detail->value;
        }

        return $values;
    }

    /** Whole-number percentage off the original price, or null when not discounted. */
    public function discountPercent(): ?int
    {
        $was = (float) $this->compare_at_price;
        $now = (float) $this->price;

        return $was > $now && $now > 0 ? (int) round(($was - $now) / $was * 100) : null;
    }

    /** @return HasMany<ProductVariant, $this> Variants currently on sale. */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->whereNull('archived_at')->orderBy('id');
    }

    /**
     * Products a shopper can still buy, in SQL: the same answer as
     * totalFreeStock() !== 0. Untracked stock (null) counts as available, a
     * product with variants is available when any variant is untracked or has
     * a free unit, and live holds are taken off the count.
     *
     * @param  Builder<Product>  $query
     */
    public function scopeInStock(Builder $query): void
    {
        $held = fn (string $variantColumn) => DB::table('stock_reservations')
            ->selectRaw('COALESCE(SUM(stock_reservations.quantity), 0)')
            ->whereColumn('stock_reservations.product_id', 'products.id')
            ->where('stock_reservations.status', StockReservation::HELD)
            ->where('stock_reservations.expires_at', '>', now())
            ->when(
                $variantColumn === '',
                fn ($reservations) => $reservations->whereNull('stock_reservations.product_variant_id'),
                fn ($reservations) => $reservations->whereColumn('stock_reservations.product_variant_id', $variantColumn),
            );

        $query->where(fn (Builder $stock) => $stock
            ->where(fn (Builder $plain) => $plain
                ->whereNotExists(fn ($variants) => $variants->select(DB::raw(1))
                    ->from('product_variants')
                    ->whereNull('product_variants.archived_at')
                    ->whereColumn('product_variants.product_id', 'products.id'))
                ->where(fn (Builder $free) => $free
                    ->whereNull('products.stock_quantity')
                    ->orWhere('products.stock_quantity', '>', $held(''))))
            ->orWhereExists(fn ($variants) => $variants->select(DB::raw(1))
                ->from('product_variants')
                ->whereNull('product_variants.archived_at')
                ->whereColumn('product_variants.product_id', 'products.id')
                ->where(fn ($free) => $free
                    ->whereNull('product_variants.stock_quantity')
                    ->orWhere('product_variants.stock_quantity', '>', $held('product_variants.id')))));
    }

    /** @return HasMany<StockReservation, $this> */
    public function activeReservations(): HasMany
    {
        return $this->hasMany(StockReservation::class)
            ->where('status', StockReservation::HELD)
            ->where('expires_at', '>', now());
    }

    /**
     * Free units for one variant, or the product itself. Null means untracked.
     * Uses loaded relations, for listing pages.
     */
    public function freeStock(?ProductVariant $variant = null): ?int
    {
        $stock = $variant !== null ? $variant->stock_quantity : $this->stock_quantity;

        if ($stock === null) {
            return null;
        }

        $held = (int) $this->activeReservations->where('product_variant_id', $variant?->id)->sum('quantity');

        return max(0, $stock - $held);
    }

    /** Free units across the whole product; null if any part is untracked. */
    public function totalFreeStock(): ?int
    {
        if ($this->variants->isEmpty()) {
            return $this->freeStock();
        }

        $total = 0;

        foreach ($this->variants as $variant) {
            $free = $this->freeStock($variant);

            if ($free === null) {
                return null;
            }

            $total += $free;
        }

        return $total;
    }
}
