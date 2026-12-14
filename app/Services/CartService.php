<?php

namespace App\Services;

use App\Analytics\Recorder;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RequestOffer;
use App\Models\User;
use Illuminate\Contracts\Session\Session;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CartService
{
    public const GUEST_KEY = 'cart.guest';

    private const MAX_QUANTITY = 1000;

    private const ATTEMPTS = 5;

    public function __construct(private readonly InventoryService $inventory) {}

    /** @return array<string, array{product_id: int, product_variant_id: int|null, broker_listing_id: int|null, quantity: int}> */
    public function guestLines(Session $session): array
    {
        return $session->get(self::GUEST_KEY, []);
    }

    public function addGuest(Session $session, Product $product, ?ProductVariant $variant, ?int $brokerListingId, int $quantity): void
    {
        $lines = $this->guestLines($session);
        $key = CartItem::lineKey($product->id, $brokerListingId, $variant?->id);
        if (! isset($lines[$key]) && count($lines) >= 100) {
            throw ValidationException::withMessages(['quantity' => 'Your cart is full. Remove an item before adding more.']);
        }
        $total = min(self::MAX_QUANTITY, ($lines[$key]['quantity'] ?? 0) + $quantity);
        $this->inventory->assertCanBuy($product, $variant, $total);
        $lines[$key] = [
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'broker_listing_id' => $brokerListingId,
            'quantity' => $total,
        ];
        $session->put(self::GUEST_KEY, $lines);
        Recorder::record('cart_add', ['product_id' => $product->id, 'listing_id' => $brokerListingId, 'variant_id' => $variant?->id], 'gc+:'.$session->getId().':'.$key.':'.now()->format('YmdHi'));
    }

    public function updateGuest(Session $session, string $key, int $quantity): void
    {
        $lines = $this->guestLines($session);
        abort_unless(isset($lines[$key]), 404);
        $line = $lines[$key];
        $product = Product::query()->findOrFail($line['product_id']);
        if (! $product->isPublished()) {
            throw ValidationException::withMessages(['product_id' => 'This product is no longer available. Please remove it from your cart.']);
        }
        $variant = $this->inventory->variantFor($product, $line['product_variant_id']);
        $this->inventory->assertCanBuy($product, $variant, $quantity);
        $lines[$key]['quantity'] = $quantity;
        $session->put(self::GUEST_KEY, $lines);
    }

    public function removeGuest(Session $session, string $key): void
    {
        $lines = $this->guestLines($session);
        abort_unless(isset($lines[$key]), 404);
        Recorder::record('cart_remove', ['product_id' => $lines[$key]['product_id'], 'listing_id' => $lines[$key]['broker_listing_id'] ?? null], 'gc-:'.$session->getId().':'.$key.':'.now()->format('YmdHi'));
        unset($lines[$key]);
        $session->put(self::GUEST_KEY, $lines);
    }

    /** @return list<array<string, mixed>> */
    public function guestItems(Session $session, BrokerPricingService $pricing): array
    {
        $lines = $this->guestLines($session);
        $products = Product::query()->with(['primaryImage', 'seller:id,name,role,can_sell,suspended_at', 'variants'])
            ->whereIn('id', array_column($lines, 'product_id'))->get()->keyBy('id');
        $listings = BrokerListing::query()->with(['application', 'broker:id,name,role,can_broker,suspended_at'])
            ->whereIn('id', array_filter(array_column($lines, 'broker_listing_id')))->get()->keyBy('id');
        $items = [];
        foreach ($lines as $key => $line) {
            $product = $products->get($line['product_id']);
            if ($product === null) {
                unset($lines[$key]);

                continue;
            }
            $variant = $product->variants->firstWhere('id', $line['product_variant_id']);
            $listing = $listings->get($line['broker_listing_id']);
            $unitPrice = (float) $pricing->unitPrice($product, $listing, $variant);
            $items[] = [
                'id' => $key,
                'productId' => $product->id,
                'brokerListingId' => $line['broker_listing_id'],
                'variantId' => $line['product_variant_id'],
                'variantLabel' => $variant?->label(),
                'image' => $product->primaryImage?->thumbnailUrl(),
                'unavailable' => ! $product->isPublished()
                    || ($line['product_variant_id'] !== null && $variant === null)
                    || ($line['broker_listing_id'] !== null && ($listing === null || $listing->product_id !== $product->id || ! $pricing->isListingSellable($listing, $product))),
                'productName' => $product->name,
                'description' => Str::limit((string) $product->short_description, 70),
                'sellerName' => $product->seller->name,
                'brokerName' => $listing?->broker->name,
                'quantity' => $line['quantity'],
                'unitPrice' => $unitPrice,
                'lineTotal' => round($unitPrice * $line['quantity'], 2),
            ];
        }
        $session->put(self::GUEST_KEY, $lines);

        return $items;
    }

    /** Move guest items into the existing account cart after login or registration. */
    public function mergeGuest(User $buyer, Session $session): void
    {
        $lines = $this->guestLines($session);
        $pricing = app(BrokerPricingService::class);
        $adjusted = false;
        foreach ($lines as $key => $line) {
            try {
                $product = Product::query()->find($line['product_id']);
                if ($product === null || ! $product->isPublished()) {
                    $adjusted = true;

                    continue;
                }
                $variant = $this->inventory->variantFor($product, $line['product_variant_id']);
                if ($line['broker_listing_id'] !== null) {
                    $listing = BrokerListing::query()->with('application')->find($line['broker_listing_id']);
                    if ($listing === null || $listing->product_id !== $product->id || ! $pricing->isListingSellable($listing, $product)) {
                        $adjusted = true;

                        continue;
                    }
                }
                $existing = (int) CartItem::query()->where('user_id', $buyer->id)->where('line_key', $key)->value('quantity');
                $available = min(self::MAX_QUANTITY, $this->inventory->available($product, $variant) ?? self::MAX_QUANTITY);
                $quantity = min($line['quantity'], max(0, $available - $existing));
                if ($quantity !== $line['quantity']) {
                    $adjusted = true;
                }
                if ($quantity > 0) {
                    $this->add($buyer, $product, $variant, $line['broker_listing_id'], $quantity);
                }
            } catch (ValidationException) {
                // Catalog choices or stock may have changed while the buyer signed in.
                $adjusted = true;
            }
        }
        $session->forget(self::GUEST_KEY);
        if ($adjusted) {
            $session->flash('cart_notice', 'Your cart was updated to reflect current availability. Please review it before checking out.');
        }
    }

    /**
     * The one cart line a selected offer makes. Its quantity and price are the offer's and cannot be changed in the
     * cart. It never merges with an ordinary line for the same product, and a request has at most one such line.
     */
    public function addOffer(User $buyer, RequestOffer $offer): CartItem
    {
        return DB::transaction(function () use ($buyer, $offer): CartItem {
            User::query()->whereKey($buyer->id)->lockForUpdate()->first();

            // Only the chosen offer of this request may be in the cart.
            CartItem::query()->where('user_id', $buyer->id)->whereIn('request_offer_id', RequestOffer::query()
                ->where('sourcing_request_id', $offer->sourcing_request_id)->where('id', '!=', $offer->id)->select('id'))->delete();

            $line = CartItem::query()->where('user_id', $buyer->id)->where('request_offer_id', $offer->id)->lockForUpdate()->first();

            if ($line !== null) {
                return $line;
            }

            return CartItem::query()->create([
                'user_id' => $buyer->id,
                'product_id' => (int) $offer->product_id,
                'product_variant_id' => $offer->product_variant_id,
                'broker_listing_id' => $offer->broker_listing_id,
                'request_offer_id' => $offer->id,
                'quantity' => (int) $offer->quantity,
            ]);
        });
    }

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
