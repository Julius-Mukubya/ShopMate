<?php

namespace App\Models;

use App\Enums\ProductStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $seller_id
 * @property string $name
 * @property string $category
 * @property string|null $slug
 * @property string|null $description
 * @property string $price
 * @property ProductStatus $status
 * @property string|null $moderation_note
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['name', 'category', 'slug', 'description', 'price', 'status', 'moderation_note', 'reviewed_by', 'reviewed_at'])]
class Product extends Model
{
    protected static function booted(): void
    {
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
            'status' => ProductStatus::class,
            'reviewed_at' => 'datetime',
        ];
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
        return $this->hasMany(ProductReview::class);
    }

    /** @param Builder<Product> $query */
    public function scopeApproved(Builder $query): void
    {
        $query->where('status', ProductStatus::Approved);
    }
}
