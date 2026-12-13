<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerEarningModel;
use App\Enums\BrokerListingStatus;
use App\Enums\OfferKind;
use App\Enums\OfferStatus;
use App\Enums\ProductStatus;
use App\Enums\RequestStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\RequestRules;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Turns a request's offer into a purchase, using the same cart, checkout, stock and order services as any other sale.
 *
 * - The customer selects one offer. Selecting holds the *offer* (its price and terms) for a set time; it never holds
 *   stock, and it does not reject the other offers. Stock is checked again when selecting and again at checkout.
 * - A product that has to be sourced becomes buyable only once its supplier confirms real stock; that creates a
 *   request-only product (never listed publicly) with that stock, and only then does the offer reach the cart.
 * - Placing the order marks the offer ordered, the request order placed and the other offers unsuccessful, in the
 *   same transaction as the order, so a failed checkout leaves nothing half done.
 * - A cancelled order does not reopen anything by itself. The customer may reopen the request; the offers it ended
 *   come back needing their traders to confirm them again.
 *
 * Locks are always taken request first, then offer. Cart changes are made in their own transaction, never while a
 * request is locked, so checkout (cart, then product, then request) and selection cannot wait on each other.
 */
class RequestPurchaseService
{
    public function __construct(
        private readonly SourcingRequestService $requests,
        private readonly CartService $cart,
        private readonly BrokerPricingService $pricing,
        private readonly InventoryService $inventory,
    ) {}

    // ---- Selecting ---------------------------------------------------------------------------------------------------

    /** The customer selects an offer. It is held for them for the configured time, and put in their cart once it can be bought. */
    public function select(RequestOffer $offer, User $buyer): RequestOffer
    {
        $selected = DB::transaction(function () use ($offer, $buyer): RequestOffer {
            [$request, $locked] = $this->lock($offer);
            abort_unless($request->buyer_id === $buyer->id, 403);
            $this->releaseIfLapsed($request);
            $request->refresh();
            $locked->refresh();
            $this->requests->expireIfDue($request);

            if ($request->status === RequestStatus::OfferSelected->value) {
                throw ValidationException::withMessages(['offer' => 'You have already chosen an offer. Release it first to choose another.']);
            }

            if ($request->status !== RequestStatus::OffersReceived->value) {
                throw ValidationException::withMessages(['offer' => 'This request is not taking a choice right now.']);
            }

            $this->assertSelectable($request, $locked);

            $locked->fill([
                'status' => OfferStatus::Selected->value,
                'selected_at' => now(),
                'selection_expires_at' => now()->addHours(RequestRules::selectionHoldHours()),
                'selected_slot' => 1,
            ])->save();

            $request->status = RequestStatus::OfferSelected->value;
            $request->save();

            $sourced = $locked->kind === OfferKind::Sourced->value;
            $this->requests->notify(
                array_values(array_filter([$locked->user_id, $sourced ? $locked->supplier_id : null])),
                $request,
                'Your offer was selected',
                $sourced
                    ? "The customer chose your offer for “{$request->title}”. Confirm that you have the stock to let them check out."
                    : "The customer chose your offer for “{$request->title}”. They can now check out.",
            );

            return $locked;
        });

        if ($selected->kind === OfferKind::Existing->value) {
            $this->putInCart($selected, $buyer);
        }

        return $selected;
    }

    /** The customer lets go of their choice. The other offers were never touched, so they can choose again. */
    public function release(RequestOffer $offer, User $buyer): RequestOffer
    {
        $released = DB::transaction(function () use ($offer, $buyer): RequestOffer {
            [$request, $locked] = $this->lock($offer);
            abort_unless($request->buyer_id === $buyer->id, 403);

            if ($locked->status !== OfferStatus::Selected->value) {
                throw ValidationException::withMessages(['offer' => 'This offer is not the one you chose.']);
            }

            $this->unselect($request, $locked, 'The customer released their choice of your offer for “'.$request->title.'”. It stays open.');

            return $locked;
        });

        $this->clearCart($released);

        return $released;
    }

    /** Lets a selection that ran out of time go, whoever looks at the request next. */
    public function refresh(SourcingRequest $request): SourcingRequest
    {
        if ($request->status !== RequestStatus::OfferSelected->value) {
            return $request;
        }

        $lapsed = RequestOffer::query()->where('sourcing_request_id', $request->id)->where('status', OfferStatus::Selected->value)
            ->where('selection_expires_at', '<=', now())->first();

        if ($lapsed === null) {
            return $request;
        }

        DB::transaction(function () use ($request): void {
            $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
            $this->releaseIfLapsed($locked);
        });

        $this->clearCart($lapsed);

        return $request->refresh();
    }

    /** Every request whose choice has run out of time. For the scheduled tidy-up; nothing depends on it running. */
    public function releaseLapsed(): int
    {
        $count = 0;

        RequestOffer::query()->where('status', OfferStatus::Selected->value)->where('selection_expires_at', '<=', now())->orderBy('id')->get()
            ->each(function (RequestOffer $offer) use (&$count): void {
                $request = SourcingRequest::query()->find($offer->sourcing_request_id);

                if ($request !== null && $this->refresh($request)->status !== RequestStatus::OfferSelected->value) {
                    $count++;
                }
            });

        return $count;
    }

    // ---- Stock for sourced products ---------------------------------------------------------------------------------

    /**
     * The party who will really supply a sourced product confirms the stock they hold. This creates the request-only
     * product with exactly that stock, and only then can the customer check out. Nothing is invented: no confirmation,
     * no product, no purchase.
     */
    public function confirmStock(RequestOffer $offer, User $actor, int $quantity): RequestOffer
    {
        $confirmed = DB::transaction(function () use ($offer, $actor, $quantity): RequestOffer {
            [$request, $locked] = $this->lock($offer);
            $this->releaseIfLapsed($request);
            $request->refresh();
            $locked->refresh();

            $supplierId = $locked->supplier_id ?? $locked->user_id;
            abort_unless($actor->id === $supplierId && $actor->canSell() && ! $actor->isSuspended(), 403);

            if ($locked->kind !== OfferKind::Sourced->value || $locked->status !== OfferStatus::Selected->value || $request->status !== RequestStatus::OfferSelected->value) {
                throw ValidationException::withMessages(['quantity' => 'This offer is not waiting for stock to be confirmed.']);
            }

            if ($locked->availability_confirmed_at !== null) {
                throw ValidationException::withMessages(['quantity' => 'The stock for this offer is already confirmed.']);
            }

            if ($quantity < (int) $locked->quantity || $quantity > 1_000_000) {
                throw ValidationException::withMessages(['quantity' => "The customer needs {$locked->quantity}. Confirm only the stock you really have."]);
            }

            $product = $this->requestProduct($request, $locked, $actor, $quantity);

            $locked->fill([
                'product_id' => $product->id,
                'broker_listing_id' => $locked->supplier_id !== null ? $this->listingFor($locked, $product)->id : null,
                'availability_confirmed_at' => now(),
                // Checking out gets its own full period now that the product can really be bought.
                'selection_expires_at' => now()->addHours(RequestRules::selectionHoldHours()),
            ])->save();

            $this->requests->notify([$request->buyer_id], $request, 'Your chosen product is ready', "“{$locked->name}” is confirmed in stock. You can check out now.", '/cart');

            return $locked;
        });

        $this->putInCart($confirmed, $confirmed->sourcingRequest->buyer);

        return $confirmed;
    }

    /** The request-only product behind a sourced offer, with the confirmed stock. A returning offer reuses its product. */
    private function requestProduct(SourcingRequest $request, RequestOffer $offer, User $supplier, int $quantity): Product
    {
        $terms = $offer->supplier_terms ?? [];
        $price = $offer->supplier_id !== null ? (string) ($terms['supplier_unit_price'] ?? $offer->unit_price) : (string) $offer->unit_price;
        $existing = $offer->product_id === null ? null : Product::query()->whereKey($offer->product_id)->lockForUpdate()->first();

        if ($existing !== null) {
            $existing->fill(['stock_quantity' => $quantity, 'price' => $price])->save();

            return $existing;
        }

        $specifications = collect($offer->specifications ?? [])->map(fn (array $row): string => $row['label'].': '.$row['value'])->implode("\n");
        $product = $supplier->products()->create([
            'name' => (string) $offer->name,
            'category' => $request->category,
            'subcategory' => $request->subcategory,
            'description' => trim((string) $offer->description.($specifications !== '' ? "\n\n".$specifications : '')),
            'short_description' => mb_substr((string) $offer->description, 0, 160),
            'price' => $price,
            'stock_quantity' => $quantity,
            'min_order_quantity' => 1,
            // Approved so the customer can buy it, and request-only so nobody else can see or buy it.
            'status' => ProductStatus::Approved,
            'visibility' => 'request_only',
            'request_offer_id' => $offer->id,
            'is_resellable' => false,
            'broker_earning_model' => $offer->supplier_id !== null ? ($terms['earning_model'] ?? 'markup') : 'markup',
            'broker_earning_percent' => $offer->supplier_id !== null ? ($terms['earning_percent'] ?? 0) : 0,
        ]);

        // The photos the trader attached become the product's photos. The files are shared, not copied.
        foreach ($offer->images as $position => $image) {
            $product->images()->create([
                'disk' => $image->disk, 'path' => $image->path, 'thumbnail_path' => $image->thumbnail_path,
                'position' => $position, 'is_primary' => $position === 0,
            ]);
        }

        return $product;
    }

    /** The broker's listing on a supplier's request-only product, at the price the customer was offered. */
    private function listingFor(RequestOffer $offer, Product $product): BrokerListing
    {
        $existing = BrokerListing::query()->where('broker_id', $offer->user_id)->where('product_id', $product->id)->first();

        if ($existing !== null) {
            return $existing;
        }

        $application = BrokerApplication::query()->where('broker_id', $offer->user_id)->where('seller_id', $product->seller_id)
            ->where('status', BrokerApplicationStatus::Approved->value)->first();

        if ($application === null) {
            throw ValidationException::withMessages(['quantity' => 'The broker is no longer partnered with this supplier.']);
        }

        $terms = $offer->supplier_terms ?? [];
        $commission = ($terms['earning_model'] ?? '') === BrokerEarningModel::Commission->value;

        return BrokerListing::query()->create([
            'broker_id' => $offer->user_id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'earning_model' => $commission ? BrokerEarningModel::Commission->value : BrokerEarningModel::Markup->value,
            'markup_percent' => $commission ? 0 : (float) ($terms['earning_percent'] ?? 0),
            'commission_percent' => $commission ? (float) ($terms['earning_percent'] ?? 0) : null,
            'listing_price' => $offer->unit_price,
            'status' => BrokerListingStatus::Active,
        ]);
    }

    // ---- Cart and checkout ------------------------------------------------------------------------------------------

    /**
     * Why a cart line made from an offer cannot be bought right now, or null. Checkout asks this for every such line,
     * so an expired, released, changed, withdrawn or someone else's offer cannot be bought from an old cart.
     */
    public function cartProblem(User $buyer, CartItem $item): ?string
    {
        $offer = $item->requestOffer;
        $request = $offer?->sourcingRequest;

        if ($offer === null || $request === null || $request->buyer_id !== $buyer->id || $item->user_id !== $buyer->id) {
            return 'This offer is no longer available.';
        }

        if ($offer->status !== OfferStatus::Selected->value || $request->status !== RequestStatus::OfferSelected->value) {
            return 'This offer is no longer selected.';
        }

        if ($offer->selection_expires_at === null || $offer->selection_expires_at->lte(now())) {
            return 'Your hold on this offer ran out. Choose it again to buy it.';
        }

        if ($offer->reconfirm_required_at !== null) {
            return 'The trader has to confirm this offer again.';
        }

        if ($item->quantity !== (int) $offer->quantity || $item->product_id !== $offer->product_id
            || $item->product_variant_id !== $offer->product_variant_id || $item->broker_listing_id !== $offer->broker_listing_id) {
            return 'This offer changed. Choose it again.';
        }

        if ($offer->kind === OfferKind::Sourced->value && $offer->availability_confirmed_at === null) {
            return 'The supplier has not confirmed the stock yet.';
        }

        try {
            $this->assertBuyable($offer);
        } catch (ValidationException $exception) {
            return (string) collect($exception->errors())->flatten()->first();
        }

        return null;
    }

    /** The agreed unit price of an offer line, which checkout uses instead of the product's price. */
    public function agreedPrice(CartItem $item): ?string
    {
        return $item->requestOffer === null ? null : number_format((float) $item->requestOffer->unit_price, 2, '.', '');
    }

    /**
     * Called inside the checkout transaction, after the order exists. The offer, the request and the order change
     * together or not at all.
     */
    public function markOrdered(CartItem $item, Order $order, User $buyer): void
    {
        if ($item->request_offer_id === null) {
            return;
        }

        $offerRow = RequestOffer::query()->find($item->request_offer_id);

        if ($offerRow === null) {
            throw ValidationException::withMessages(['cart' => 'This offer is no longer available to buy.']);
        }

        [$request, $offer] = $this->lock($offerRow);

        if ($request->buyer_id !== $buyer->id || $offer->status !== OfferStatus::Selected->value || $request->status !== RequestStatus::OfferSelected->value
            || $offer->selection_expires_at === null || $offer->selection_expires_at->lte(now())) {
            throw ValidationException::withMessages(['cart' => 'This offer is no longer available to buy.']);
        }

        $offer->fill(['status' => OfferStatus::Ordered->value, 'order_id' => $order->id, 'selected_slot' => null, 'active_slot' => null, 'selection_expires_at' => null])->save();

        $losers = RequestOffer::query()->where('sourcing_request_id', $request->id)->where('id', '!=', $offer->id)->whereIn('status', OfferStatus::live())->get();
        RequestOffer::query()->whereIn('id', $losers->pluck('id'))->update(['status' => OfferStatus::Unsuccessful->value, 'active_slot' => null, 'ended_reason' => 'order_placed']);

        $request->status = RequestStatus::OrderPlaced->value;
        $request->save();

        $this->requests->notify(array_values(array_map('intval', $losers->pluck('user_id')->all())), $request, 'The customer chose another offer', "“{$request->title}” was ordered from another offer. Thank you for responding.");
        $this->requests->notify(array_values(array_filter([$offer->user_id, $offer->supplier_id])), $request, 'Your offer was ordered', "The customer ordered your offer for “{$request->title}”. Order {$order->order_number} is ready to fulfil.", '/seller/dashboard?view=orders');
    }

    // ---- After the order ---------------------------------------------------------------------------------------------

    /** A cancelled order closes the request as cancelled. It is not reopened for the customer; they may do that themselves. */
    public function orderCancelled(Order $order): void
    {
        $offerRow = RequestOffer::query()->where('order_id', $order->id)->where('status', OfferStatus::Ordered->value)->first();

        if ($offerRow === null) {
            return;
        }

        DB::transaction(function () use ($offerRow, $order): void {
            [$request, $offer] = $this->lock($offerRow);

            if ($offer->status !== OfferStatus::Ordered->value || $request->status !== RequestStatus::OrderPlaced->value) {
                return;
            }

            $offer->fill(['status' => OfferStatus::Unsuccessful->value, 'ended_reason' => 'order_cancelled'])->save();
            $request->fill(['status' => RequestStatus::Cancelled->value, 'closed_reason' => 'order_cancelled', 'cancelled_at' => now()])->save();

            $this->requests->notify([$request->buyer_id], $request, 'Your order was cancelled', "Order {$order->order_number} was cancelled. You can reopen your request to get your offers again.");
            $this->requests->notify(array_values(array_filter([$offer->user_id, $offer->supplier_id])), $request, 'An order was cancelled', "Order {$order->order_number} for “{$request->title}” was cancelled.");
        });
    }

    /** A delivered order completes the request. */
    public function orderDelivered(Order $order): void
    {
        $offerRow = RequestOffer::query()->where('order_id', $order->id)->where('status', OfferStatus::Ordered->value)->first();

        if ($offerRow === null) {
            return;
        }

        DB::transaction(function () use ($offerRow, $order): void {
            [$request] = $this->lock($offerRow);

            if ($request->status !== RequestStatus::OrderPlaced->value) {
                return;
            }

            $request->fill(['status' => RequestStatus::Completed->value, 'completed_at' => now()])->save();
            $this->requests->notify([$request->buyer_id], $request, 'Your request is complete', "Order {$order->order_number} was delivered.", '/orders');
        });
    }

    /**
     * The customer reopens a request that was closed by a cancelled order (or cancelled by them) and has not run out.
     * Offers that ended because of that return, but each trader has to confirm theirs again before it can be chosen.
     */
    public function reopen(SourcingRequest $request, User $buyer): SourcingRequest
    {
        abort_unless($request->buyer_id === $buyer->id, 403);

        return DB::transaction(function () use ($request): SourcingRequest {
            $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== RequestStatus::Cancelled->value || ! in_array($locked->closed_reason, ['order_cancelled', 'customer'], true)) {
                throw ValidationException::withMessages(['request' => 'This request cannot be reopened.']);
            }

            // A cancelled order starts a fresh period; a request the customer cancelled keeps the time it had left.
            if ($locked->closed_reason === 'order_cancelled') {
                $locked->expires_at = now()->addDays(RequestRules::expiryDays());
            } elseif ($locked->expires_at === null || $locked->expires_at->lte(now())) {
                throw ValidationException::withMessages(['request' => 'This request has run out of time. Post a new one.']);
            }

            $returning = RequestOffer::query()->where('sourcing_request_id', $locked->id)->where('status', OfferStatus::Unsuccessful->value)
                ->whereIn('ended_reason', ['order_cancelled', 'order_placed', 'request_cancelled'])->orderByDesc('id')->get();

            $restored = [];

            foreach ($returning as $offer) {
                // One live offer per trader: only the newest of a trader's offers comes back.
                if (in_array($offer->user_id, $restored, true) || $offer->kind === OfferKind::Legacy->value) {
                    continue;
                }

                $offer->fill([
                    'status' => $offer->supplier_status === 'pending' ? OfferStatus::AwaitingSupplier->value : OfferStatus::Pending->value,
                    'active_slot' => 1, 'ended_reason' => null, 'selected_at' => null, 'selection_expires_at' => null, 'selected_slot' => null,
                    'availability_confirmed_at' => null, 'reconfirm_required_at' => now(),
                ])->save();
                $restored[] = $offer->user_id;
            }

            $locked->fill(['status' => $restored === [] ? RequestStatus::Open->value : RequestStatus::OffersReceived->value, 'closed_reason' => null, 'cancelled_at' => null])->save();

            $this->requests->notify($restored, $locked, 'A request is open again', "“{$locked->title}” was reopened. Confirm your offer if it still stands.");

            return $locked;
        });
    }

    // ---- Internals ---------------------------------------------------------------------------------------------------

    /**
     * @return array{0: SourcingRequest, 1: RequestOffer}
     */
    private function lock(RequestOffer $offer): array
    {
        $request = SourcingRequest::query()->whereKey($offer->sourcing_request_id)->lockForUpdate()->firstOrFail();
        $locked = RequestOffer::query()->whereKey($offer->id)->lockForUpdate()->firstOrFail();

        return [$request, $locked];
    }

    private function assertSelectable(SourcingRequest $request, RequestOffer $offer): void
    {
        if ($offer->kind === OfferKind::Legacy->value) {
            throw ValidationException::withMessages(['offer' => 'This is an earlier quote and cannot be bought. Ask the trader to send a new offer.']);
        }

        if ($offer->status !== OfferStatus::Pending->value) {
            throw ValidationException::withMessages(['offer' => 'This offer cannot be chosen right now.']);
        }

        if ($offer->reconfirm_required_at !== null) {
            throw ValidationException::withMessages(['offer' => 'You changed the request. The trader must confirm this offer again before you can choose it.']);
        }

        if ((int) $offer->quantity !== (int) $request->quantity) {
            throw ValidationException::withMessages(['offer' => 'This offer does not cover the quantity you now need.']);
        }

        if ($offer->kind === OfferKind::Existing->value) {
            $this->assertBuyable($offer);
        } elseif (! in_array($offer->supplier_status, ['not_required', 'confirmed'], true)) {
            throw ValidationException::withMessages(['offer' => 'This offer is waiting for the supplier.']);
        }
    }

    /** A product is still on sale, still the trader's to sell, still priced within their terms, and in stock. */
    private function assertBuyable(RequestOffer $offer): void
    {
        $product = $offer->product_id === null ? null : Product::query()->with(['variants', 'activeReservations', 'seller.sellerProfile'])->find($offer->product_id);

        if ($product === null || ! $product->isOfferPurchasable()) {
            throw ValidationException::withMessages(['offer' => 'This product is no longer available.']);
        }

        if ($product->isRequestOnly() && $product->request_offer_id !== $offer->id) {
            throw ValidationException::withMessages(['offer' => 'This product is no longer available.']);
        }

        $variant = null;

        if ($product->variants->isNotEmpty()) {
            $variant = $product->variants->firstWhere('id', $offer->product_variant_id);

            if ($variant === null) {
                throw ValidationException::withMessages(['offer' => 'The option in this offer is no longer available.']);
            }
        } elseif ($offer->product_variant_id !== null) {
            throw ValidationException::withMessages(['offer' => 'The option in this offer is no longer available.']);
        }

        if ($offer->broker_listing_id !== null) {
            $listing = BrokerListing::query()->with(['application', 'broker'])->find($offer->broker_listing_id);

            if ($listing === null || $listing->product_id !== $product->id || $listing->broker_id !== $offer->user_id || ! $this->pricing->isListingSellable($listing, $product)) {
                throw ValidationException::withMessages(['offer' => 'This offer is no longer available.']);
            }

            $base = (float) ($variant->price ?? $product->price);

            if ((float) $offer->unit_price < $base - 0.005 || (float) $offer->unit_price > $this->pricing->highestOfferPrice($listing, $product, $variant) + 0.005) {
                throw ValidationException::withMessages(['offer' => 'This offer’s price is no longer within the trader’s terms. Ask them to update it.']);
            }
        } elseif ($offer->user_id !== $product->seller_id) {
            throw ValidationException::withMessages(['offer' => 'This offer is no longer available.']);
        }

        $free = $this->inventory->available($product, $variant);

        if ($free === null) {
            throw ValidationException::withMessages(['offer' => 'This product does not track its stock, so it cannot be bought from an offer.']);
        }

        if ($free < (int) $offer->quantity) {
            throw ValidationException::withMessages(['offer' => $free === 0 ? 'This product is out of stock.' : "Only {$free} left; the offer needs {$offer->quantity}."]);
        }
    }

    /** Puts a selection back to a plain offer. Call with the request and offer locked. */
    private function unselect(SourcingRequest $request, RequestOffer $offer, string $message): void
    {
        $offer->fill(['status' => OfferStatus::Pending->value, 'selected_at' => null, 'selection_expires_at' => null, 'selected_slot' => null])->save();

        $stillOffered = RequestOffer::query()->where('sourcing_request_id', $request->id)->whereIn('status', OfferStatus::counted())->exists();
        $request->status = $stillOffered ? RequestStatus::OffersReceived->value : RequestStatus::Open->value;
        $request->save();

        $this->requests->notify(array_values(array_filter([$offer->user_id, $offer->supplier_id])), $request, 'A selection was released', $message);
    }

    /** Releases the selection if its time ran out. Call with the request locked. */
    private function releaseIfLapsed(SourcingRequest $request): void
    {
        if ($request->status !== RequestStatus::OfferSelected->value) {
            return;
        }

        $offer = RequestOffer::query()->where('sourcing_request_id', $request->id)->where('status', OfferStatus::Selected->value)->lockForUpdate()->first();

        if ($offer === null) {
            // Nothing is selected, so the request should not say it is.
            $request->status = RequestStatus::OffersReceived->value;
            $request->save();

            return;
        }

        if ($offer->selection_expires_at !== null && $offer->selection_expires_at->lte(now())) {
            $this->unselect($request, $offer, "The customer's time to buy your offer for “{$request->title}” ran out. It is open again.");
        }
    }

    private function putInCart(RequestOffer $offer, User $buyer): void
    {
        try {
            $this->cart->addOffer($buyer, $offer->refresh());
        } catch (Throwable $exception) {
            // A selection that cannot reach the cart would be a trap, so it is let go and the error is shown.
            $this->release($offer, $buyer);

            throw $exception;
        }
    }

    private function clearCart(RequestOffer $offer): void
    {
        CartItem::query()->where('request_offer_id', $offer->id)->delete();
    }
}
