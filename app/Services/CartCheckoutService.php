<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\PaymentGroup;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockReservation;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\CheckoutLine;
use App\Support\PaymentMethods;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Checks out a whole cart with one payment. Each product line stays its own
 * order (its seller or broker, price, earnings, refunds and settlement are
 * unchanged); the payment group only ties their one payment together.
 *
 * Every amount the customer sees or pays is worked out here, on the server,
 * from the same pricing service the single-order checkout uses.
 */
class CartCheckoutService
{
    /** How long an unpaid payment page is reused for the same checkout. */
    public const REUSE_MINUTES = 30;

    /** The only way an order reaches the customer today: the seller arranges it. */
    public const DELIVERY_BY_SELLER = 'supplier';

    public function __construct(
        private readonly BrokerPricingService $pricing,
        private readonly InventoryService $inventory,
        private readonly OrderPlacementService $placement,
        private readonly FlutterwaveService $flutterwave,
        private readonly RequestPurchaseService $requestPurchases,
        private readonly CouponService $coupons,
    ) {}

    /**
     * What this customer would pay now, line by line. Nothing is created.
     *
     * @param  Collection<int, CartItem>|null  $only  a single "buy now" offer in place of the saved cart
     * @return array{lines: list<array<string, mixed>>, subtotal: string, discount: string, couponCode: string|null, couponMessage: string|null, currency: string, deliveryOptions: list<array<string, mixed>>, blocked: bool}
     */
    public function quote(User $buyer, ?Collection $only = null, string $method = Order::PAY_ONLINE, ?string $couponCode = null): array
    {
        $all = $this->lines($buyer, $only, $method);
        $lines = array_values($all->map(fn (CheckoutLine $line): array => $line->view)->all());
        $subtotal = $all->sum(fn (CheckoutLine $line): float => $line->gross());
        $coupon = $this->coupons->discount($buyer, $couponCode, $all);

        return [
            'lines' => $lines,
            'subtotal' => number_format($subtotal, 2, '.', ''),
            'discount' => number_format($coupon['total'], 2, '.', ''),
            'couponCode' => $coupon['coupon']?->code,
            'couponMessage' => $coupon['message'],
            'currency' => (string) config('services.flutterwave.currency', 'UGX'),
            'deliveryOptions' => $this->deliveryOptions($lines),
            'blocked' => $lines === [] || collect($lines)->contains(fn (array $line): bool => $line['problem'] !== null),
        ];
    }

    /**
     * The delivery choices that are genuinely on offer for these lines. Sellers
     * arrange delivery and Aire adds no delivery charge, so there is one choice.
     * A new service (pickup, a courier) is added here with its own cost.
     *
     * @param  list<array<string, mixed>>  $lines
     * @return list<array<string, mixed>>
     */
    public function deliveryOptions(array $lines): array
    {
        $shops = collect($lines)->pluck('fulfilledBy')->unique()->values()->all();
        $notes = collect($lines)->pluck('deliveryNote')->filter()->unique()->values()->all();

        return [[
            'key' => self::DELIVERY_BY_SELLER,
            'label' => 'Delivery by the seller',
            'cost' => '0.00',
            'detail' => 'No delivery charge is added here. '.(count($shops) > 1 ? 'Each seller delivers their own items.' : 'The seller delivers to your address.'),
            'fulfilledBy' => $shops,
            'notes' => $notes,
        ]];
    }

    /**
     * @param  list<array<string, mixed>>  $options
     * @return array<string, mixed>
     */
    private function optionFor(string $key, array $options): array
    {
        foreach ($options as $option) {
            if ($option['key'] === $key) {
                return $option;
            }
        }

        throw ValidationException::withMessages(['delivery_option' => 'Choose how you want this delivered.']);
    }

    /**
     * Places the orders for the cart. Cash on delivery confirms them at once; an online payment
     * leaves them waiting and starts one payment for all of them.
     *
     * @param  array{shipping_address: string, shipping_city: string, shipping_phone: string}  $delivery
     * @param  Collection<int, CartItem>|null  $only  a single "buy now" offer in place of the saved cart; the saved cart is left alone
     */
    public function place(User $buyer, array $delivery, string $optionKey, ?string $idempotencyKey, string $redirectUrl, string $method = Order::PAY_ONLINE, ?Collection $only = null, ?string $couponCode = null): PaymentGroup
    {
        if (! PaymentMethods::accepts($method === Order::PAY_ONLINE ? PaymentMethods::ONLINE : $method, $this->flutterwave)) {
            throw ValidationException::withMessages(['payment_method' => 'This payment method is not available.']);
        }

        // The same checkout sent again (double tap, retry) is the same order, never a second one.
        if ($idempotencyKey !== null) {
            $done = PaymentGroup::query()->where('buyer_id', $buyer->id)->where('idempotency_key', $idempotencyKey)
                ->whereIn('status', [PaymentGroup::CASH_ON_DELIVERY, PaymentGroup::SUCCESSFUL])->first();

            if ($done !== null) {
                return $done;
            }
        }

        $quote = $this->quote($buyer, $only, $method, $couponCode);
        $option = $this->optionFor($optionKey, $quote['deliveryOptions']);

        // A code that was asked for and cannot be used stops the checkout; the customer is never charged without it silently.
        if (CouponService::normalise($couponCode) !== '' && $quote['couponCode'] === null) {
            throw ValidationException::withMessages(['coupon_code' => $quote['couponMessage'] ?? 'This code can’t be used.']);
        }

        if ($quote['lines'] === []) {
            throw ValidationException::withMessages(['cart' => 'Your cart is empty.']);
        }

        foreach ($quote['lines'] as $line) {
            if ($line['problem'] !== null) {
                throw ValidationException::withMessages(['cart' => "{$line['name']}: {$line['problem']}"]);
            }
        }

        $total = number_format((float) $quote['subtotal'] + (float) $option['cost'] - (float) $quote['discount'], 2, '.', '');
        $fingerprint = $this->fingerprint($quote['lines'], $delivery, $optionKey, $total, $quote['couponCode']);

        if ($method === Order::PAY_ON_DELIVERY) {
            $this->refuseOverdueShops($quote['lines']);
            $group = $this->createGroup($buyer, $delivery, $idempotencyKey, $fingerprint, $total, $quote['currency'], $method, $only, $quote['couponCode'], (float) $option['cost']);
            $this->notifyPlaced($group);

            return $group;
        }

        if (($existing = $this->reusable($buyer, $idempotencyKey, $fingerprint)) !== null) {
            return $existing;
        }

        $group = $this->createGroup($buyer, $delivery, $idempotencyKey, $fingerprint, $total, $quote['currency'], $method, $only, $quote['couponCode'], (float) $option['cost']);

        try {
            $link = $this->flutterwave->initializeGroupPayment($group, $buyer, $redirectUrl);
        } catch (Throwable $exception) {
            report($exception);
            $this->fail($group);

            throw ValidationException::withMessages(['payment' => 'We could not start the payment. You have not been charged. Please try again.']);
        }

        $group->update(['payment_link' => $link]);

        return $group;
    }

    /**
     * "Buy now": one offer, bought on its own through exactly the same checks, prices, stock locks,
     * payment methods, orders and notices as the cart. The saved cart is not touched, except that
     * the cart line the customer bought from (if they say which) leaves it once the order is placed.
     *
     * @param  array{product_id: int, product_variant_id: int|null, broker_listing_id: int|null, quantity: int, cart_item_id?: int|null}  $offer
     * @param  array{shipping_address: string, shipping_city: string, shipping_phone: string}  $delivery
     */
    public function placeBuyNow(User $buyer, array $offer, array $delivery, string $optionKey, ?string $idempotencyKey, string $redirectUrl, string $method): PaymentGroup
    {
        $item = new CartItem([
            'user_id' => $buyer->id,
            'product_id' => $offer['product_id'],
            'product_variant_id' => $offer['product_variant_id'],
            'broker_listing_id' => $offer['broker_listing_id'],
            'quantity' => $offer['quantity'],
        ]);

        $group = $this->place($buyer, $delivery, $optionKey, $idempotencyKey, $redirectUrl, $method, new Collection([$item]));

        if ($group->method === Order::PAY_ON_DELIVERY && ! empty($offer['cart_item_id'])) {
            CartItem::query()->whereKey((int) $offer['cart_item_id'])->where('user_id', $buyer->id)
                ->where('product_id', $offer['product_id'])->where('broker_listing_id', $offer['broker_listing_id'])->where('product_variant_id', $offer['product_variant_id'])
                ->delete();
        }

        return $group;
    }

    /** The unpaid payment this same checkout already started, if its stock is still held. */
    private function reusable(User $buyer, ?string $key, string $fingerprint): ?PaymentGroup
    {
        $fresh = PaymentGroup::query()
            ->where('buyer_id', $buyer->id)
            ->where('status', PaymentGroup::PENDING)
            ->whereNotNull('payment_link')
            ->where('created_at', '>=', now()->subMinutes(self::REUSE_MINUTES));

        if ($key !== null && ($byKey = PaymentGroup::query()->where('buyer_id', $buyer->id)->where('idempotency_key', $key)->first()) !== null) {
            if ($byKey->fingerprint !== $fingerprint) {
                throw ValidationException::withMessages(['payment' => 'This checkout has changed. Please review it and try again.']);
            }

            if ($byKey->status === PaymentGroup::SUCCESSFUL) {
                return $byKey;
            }
        }

        $group = $fresh->where('fingerprint', $fingerprint)->latest('id')->first();

        if ($group === null) {
            return null;
        }

        $held = $group->orders()->with('product')->get()
            ->every(fn (Order $order): bool => $this->inventory->isHeld($order, $order->product, $order->product_variant_id === null ? null : ProductVariant::query()->find($order->product_variant_id)));

        return $held ? $group : null;
    }

    /**
     * @param  array{shipping_address: string, shipping_city: string, shipping_phone: string}  $delivery
     * @param  Collection<int, CartItem>|null  $only
     */
    private function createGroup(User $buyer, array $delivery, ?string $key, string $fingerprint, string $total, string $currency, string $method, ?Collection $only = null, ?string $couponCode = null, float $deliveryCost = 0.0): PaymentGroup
    {
        try {
            // A deadlock (two carts after the same stock) is retried: the buyer who loses then gets a clear answer.
            return DB::transaction(function () use ($buyer, $delivery, $key, $fingerprint, $total, $currency, $method, $only, $couponCode, $deliveryCost): PaymentGroup {
                // Locking reads only, and the first thing done: a plain read here would fix this transaction's
                // view of the stock before the locks are held, and two carts would both see the last unit free.
                // A "buy now" offer is not in the cart, so only its own product and option are locked.
                $cart = $only ?? CartItem::query()->where('user_id', $buyer->id)->orderBy('id')->lockForUpdate()->get(['id', 'product_id', 'product_variant_id']);

                // Every product and variant of the cart is locked next, always in id order, so two carts cannot wait on each other.
                Product::query()->whereIn('id', $cart->pluck('product_id')->unique()->sort()->values()->all())->orderBy('id')->lockForUpdate()->get(['id']);
                ProductVariant::query()->whereIn('id', $cart->pluck('product_variant_id')->filter()->unique()->sort()->values()->all())->orderBy('id')->lockForUpdate()->get(['id']);

                $group = PaymentGroup::query()->create([
                    'buyer_id' => $buyer->id,
                    'tx_ref' => 'flw-'.Str::uuid()->toString(),
                    'idempotency_key' => $key,
                    'fingerprint' => $fingerprint,
                    'amount' => $total,
                    'currency' => $currency,
                    'method' => $method === Order::PAY_ON_DELIVERY ? Order::PAY_ON_DELIVERY : Order::PAY_ONLINE,
                    'status' => $method === Order::PAY_ON_DELIVERY ? PaymentGroup::CASH_ON_DELIVERY : PaymentGroup::PENDING,
                ]);

                $paid = 0.0;
                $lines = $this->lines($buyer, $only, $method);
                // Worked out again under the lock, from the same lines the orders are made from.
                $coupon = $this->coupons->discount($buyer, $couponCode, $lines);

                // Lines are re-read under the lock, so the stock they are checked against is the stock they will hold.
                foreach ($lines->sortBy(fn (CheckoutLine $line): int => $line->item->product_id) as $line) {
                    if ($line->problem !== null) {
                        throw ValidationException::withMessages(['cart' => "{$line->view['name']}: {$line->problem}"]);
                    }

                    $item = $line->item;
                    $off = $coupon['perLine'][$item->id] ?? 0;
                    $order = $this->placement->create($buyer, $item->product, $item->variant, $item->brokerListing, $item->id, $item->quantity, $line->mustSplit(), $delivery, null, $group->id, $method, number_format($off, 2, '.', ''));

                    if ($off > 0 && $coupon['coupon'] !== null) {
                        $this->coupons->redeem($buyer, $coupon['coupon'], $order, $off);
                    }

                    // A line bought from a request's offer ties the offer, the request and the order together, or the checkout fails.
                    $this->requestPurchases->markOrdered($item, $order, $buyer);
                    $paid += $line->gross() - $off;
                }

                // The amount the customer is asked to pay is what the orders add up to, never a figure sent by the browser.
                if (abs($paid + $deliveryCost - (float) $total) > 0.001) {
                    throw ValidationException::withMessages(['payment' => 'The prices changed while you were checking out. Please review your cart.']);
                }

                // Nothing is left to pay online, so the bought lines leave the cart now.
                if ($method === Order::PAY_ON_DELIVERY && $only === null) {
                    CartItem::query()->whereIn('id', $cart->pluck('id')->all())->delete();
                }

                return $group;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            // A simultaneous request with the same key won; answer with its payment.
            return PaymentGroup::query()->where('buyer_id', $buyer->id)->where('idempotency_key', $key)->firstOrFail();
        }
    }

    /** The shops, any broker and the customer are told the moment a cash on delivery order is placed. */
    private function notifyPlaced(PaymentGroup $group): void
    {
        $orders = $group->orders()->get();

        DB::afterCommit(function () use ($orders): void {
            foreach ($orders as $order) {
                $amount = number_format((float) $order->payableAmount(), 0);
                $number = $order->order_number;

                User::query()->find($order->seller_id)?->notify(new AppNotice(
                    'orders',
                    "New order {$number}",
                    "Pay on delivery: collect {$order->currency} {$amount} in cash from the customer when you deliver, then record it. Pack the order and mark it as shipped.",
                    '/seller/dashboard?view=orders',
                ));

                if ($order->broker_id !== null) {
                    User::query()->find($order->broker_id)?->notify(new AppNotice('orders', "New order {$number}", 'A customer ordered through your listing. The supplier will deliver it.', '/broker/dashboard?section=orders'));
                }

                User::query()->find($order->buyer_id)?->notify(new AppNotice(
                    'orders',
                    "Order {$number} placed",
                    "Pay {$order->currency} {$amount} in cash when it is delivered. ".($order->confirmationMessage() ?? ''),
                    '/orders',
                ));
            }
        });
    }

    /** Free the stock and keep the records, as the single-order checkout does when payment cannot start. */
    private function fail(PaymentGroup $group): void
    {
        foreach ($group->orders as $order) {
            $this->inventory->release($order);
            $order->update(['status' => OrderStatus::Cancelled, 'payment_status' => PaymentStatus::Failed]);
        }

        $group->update(['status' => PaymentGroup::FAILED, 'idempotency_key' => null]);
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     * @param  array<string, string>  $delivery
     */
    private function fingerprint(array $lines, array $delivery, string $optionKey, string $total, ?string $couponCode = null): string
    {
        return hash('sha256', json_encode([
            array_map(fn (array $line): array => [$line['id'], $line['productId'], $line['listingId'], $line['variantId'], $line['quantity'], $line['lineTotal']], $lines),
            $delivery, $optionKey, $total, $couponCode,
        ], JSON_THROW_ON_ERROR));
    }

    /**
     * Cash orders are refused for a shop with commission long overdue, only when that switch is on.
     *
     * @param  list<array<string, mixed>>  $lines
     */
    private function refuseOverdueShops(array $lines): void
    {
        $sellers = Product::query()->whereIn('id', array_column($lines, 'productId'))->pluck('seller_id', 'id');
        $blocked = app(CommissionCollectionService::class)->blocked(array_values(array_map('intval', $sellers->unique()->all())));

        foreach ($lines as $line) {
            if (in_array((int) ($sellers[$line['productId']] ?? 0), $blocked, true)) {
                throw ValidationException::withMessages(['payment_method' => "Cash on delivery is not available for {$line['name']}. Please pay online."]);
            }
        }
    }

    /**
     * Each cart line with its current price, split and any reason it can't be bought.
     *
     * @param  Collection<int, CartItem>|null  $only
     * @return Collection<int, CheckoutLine>
     */
    private function lines(User $buyer, ?Collection $only = null, string $method = Order::PAY_ONLINE): Collection
    {
        $relations = ['product.primaryImage', 'product.seller.sellerProfile', 'variant', 'brokerListing.application', 'requestOffer.sourcingRequest'];
        $items = $only !== null
            ? (new EloquentCollection($only->all()))->load($relations)
            : CartItem::query()->with($relations)->where('user_id', $buyer->id)->orderBy('id')->get();

        return $items
            ->map(function (CartItem $item) use ($buyer, $method): CheckoutLine {
                $problem = $this->problem($buyer, $item);
                $product = $item->product;
                // A line bought from an offer is priced at the price that was agreed, not the product's current one.
                $agreed = $this->requestPurchases->agreedPrice($item);
                $split = $problem === null
                    ? $this->pricing->calculateOrderSplit($product, $item->brokerListing, $item->quantity, $item->variant, $agreed, $method === Order::PAY_ON_DELIVERY ? 'cod' : 'online')
                    : null;
                $unit = $agreed !== null ? (float) $agreed : (float) $this->pricing->unitPrice($product, $item->brokerListing, $item->variant);

                return new CheckoutLine($item, $split, $problem, [
                    'id' => $item->id,
                    'productId' => $item->product_id,
                    'listingId' => $item->broker_listing_id,
                    'variantId' => $item->product_variant_id,
                    'name' => $product->name,
                    'variantLabel' => $item->variant?->label(),
                    'image' => $product->primaryImage?->thumbnailUrl(),
                    'quantity' => $item->quantity,
                    'unitPrice' => number_format($unit, 2, '.', ''),
                    'lineTotal' => number_format($unit * $item->quantity, 2, '.', ''),
                    // The delivering business, for the delivery step only; the cart never shows it.
                    'fulfilledBy' => $product->seller->sellerProfile->business_name ?? $product->seller->name,
                    'deliveryNote' => $product->delivery_note,
                    'requestOfferId' => $item->request_offer_id,
                    'problem' => $problem,
                ]);
            })
            ->values();
    }

    private function problem(User $buyer, CartItem $item): ?string
    {
        $product = $item->product;

        if ($item->request_offer_id !== null) {
            return $this->requestPurchases->cartProblem($buyer, $item);
        }

        if (! $product->isPublished() || $item->variant?->archived_at !== null) {
            return 'This item is no longer available.';
        }

        if ($item->broker_listing_id !== null && ($item->brokerListing === null || ! $this->pricing->isListingSellable($item->brokerListing, $product))) {
            return 'This offer is no longer available.';
        }

        if ($item->quantity < $product->min_order_quantity) {
            return "The smallest order is {$product->min_order_quantity}.";
        }

        $available = $this->inventory->available($product, $item->variant);

        if ($available !== null) {
            // Units held by this customer's own unpaid orders are theirs to buy again.
            $available += $this->ownHeld($buyer, $product, $item->product_variant_id);

            if ($item->quantity > $available) {
                return $available === 0 ? 'Out of stock.' : "Only {$available} left.";
            }
        }

        return null;
    }

    private function ownHeld(User $buyer, Product $product, ?int $variantId): int
    {
        return (int) StockReservation::query()->active()
            ->where('product_id', $product->id)
            ->where('product_variant_id', $variantId)
            ->whereIn('order_id', Order::query()->select('id')->where('buyer_id', $buyer->id)->where('payment_status', PaymentStatus::Pending))
            ->sum('quantity');
    }
}
