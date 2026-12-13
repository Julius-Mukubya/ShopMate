<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property int $product_id
 * @property int|null $broker_listing_id
 * @property int|null $request_offer_id
 * @property int|null $product_variant_id
 * @property string $line_key
 * @property int $quantity
 */
#[Fillable(['user_id', 'product_id', 'product_variant_id', 'broker_listing_id', 'request_offer_id', 'quantity'])]
class CartItem extends Model
{
    /**
     * What a cart line is for, with no NULLs, so the database can keep it unique
     * per buyer. A line's item never changes, so this is set once.
     */
    public static function lineKey(int $productId, ?int $brokerListingId, ?int $variantId, ?int $offerId = null): string
    {
        // A line bought through a request offer is never merged with an ordinary line for the same product.
        return implode(':', [$productId, $brokerListingId ?? 0, $variantId ?? 0]).($offerId === null ? '' : ':o'.$offerId);
    }

    protected static function booted(): void
    {
        static::creating(function (CartItem $item): void {
            $item->line_key = self::lineKey(
                (int) $item->product_id,
                $item->broker_listing_id === null ? null : (int) $item->broker_listing_id,
                $item->product_variant_id === null ? null : (int) $item->product_variant_id,
                $item->request_offer_id === null ? null : (int) $item->request_offer_id,
            );
        });
    }

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return BelongsTo<ProductVariant, $this> */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /** @return BelongsTo<RequestOffer, $this> */
    public function requestOffer(): BelongsTo
    {
        return $this->belongsTo(RequestOffer::class);
    }

    /** @return BelongsTo<BrokerListing, $this> */
    public function brokerListing(): BelongsTo
    {
        return $this->belongsTo(BrokerListing::class);
    }
}
