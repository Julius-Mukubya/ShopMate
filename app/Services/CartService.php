<?php

namespace App\Services;

use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class CartService
{
    private const MAX_QUANTITY = 1000;

    private const ATTEMPTS = 5;

    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * Add units to the buyer's line for this item, creating the line if needed.
     * Safe when the same buyer sends several requests at once.
     */
    public function add(User $buyer, Product $product, ?ProductVariant $variant, ?int $brokerListingId, int $quantity): CartItem
    {
        $lineKey = CartItem::lineKey($product->id, $brokerListingId, $variant?->id);

        for ($attempt = 1; ; $attempt++) {
            try {
                return DB::transaction(function () use ($buyer, $product, $variant, $brokerListingId, $quantity, $lineKey): CartItem {
                    // One cart change per buyer at a time. Without this, two
                    // requests can both read the same quantity and one is lost.
                    User::query()->whereKey($buyer->id)->lockForUpdate()->first();

                    $line = CartItem::query()
                        ->where('user_id', $buyer->id)
                        ->where('line_key', $lineKey)
                        ->lockForUpdate()
                        ->first();

                    $total = min(self::MAX_QUANTITY, ($line->quantity ?? 0) + $quantity);

                    // Nothing is held while in the cart; this only stops impossible amounts.
                    $this->inventory->assertCanBuy($product, $variant, $total);

                    if ($line === null) {
                        return CartItem::query()->create([
                            'user_id' => $buyer->id,
                            'product_id' => $product->id,
                            'product_variant_id' => $variant?->id,
                            'broker_listing_id' => $brokerListingId,
                            'quantity' => $total,
                        ]);
                    }

                    $line->quantity = $total;
                    $line->save();

                    return $line;
                }, self::ATTEMPTS);
            } catch (UniqueConstraintViolationException $e) {
                // Another writer made the line first. Try again and add to it.
                if ($attempt >= self::ATTEMPTS) {
                    throw $e;
                }
            }
        }
    }
}
