<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerEarningModel;
use App\Enums\BrokerListingStatus;
use App\Enums\OfferKind;
use App\Enums\OfferStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RequestOffer;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Catalog;
use App\Support\RequestRules;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

/**
 * What an offer may contain, and who has to agree to it before the customer can see it.
 *
 * Two kinds of offer exist:
 * - an existing product: one the trader is allowed to sell on Aire. A supplier offers their own product at a
 *   price they choose. A broker offers a product they already resell, at the price their listing sets, so no
 *   broker can go outside the markup or commission terms already agreed with the supplier.
 * - a sourced product: one not listed on Aire. It needs photos and a description, and a broker's sourced offer
 *   must be confirmed by a supplier they are partnered with before the customer sees it.
 *
 * Stock is never invented: an existing product must have tracked stock for the whole quantity asked for, and
 * an offer always covers the full quantity of the request (no partial offers).
 */
class RequestOfferService
{
    public const MAX_SPECIFICATIONS = 12;

    public function __construct(private readonly BrokerPricingService $pricing) {}

    /**
     * Checks an offer and returns what to store. Call it inside the transaction that holds the request lock.
     *
     * @param  array<string, mixed>  $data
     * @param  list<UploadedFile>  $photos
     * @param  int  $keptPhotos  photos that stay on an offer being changed
     * @return array<string, mixed>
     */
    public function prepare(SourcingRequest $request, User $trader, array $data, array $photos = [], int $keptPhotos = 0): array
    {
        $kind = OfferKind::tryFrom((string) ($data['kind'] ?? ''));

        return match ($kind) {
            OfferKind::Existing => $this->existing($request, $trader, $data),
            OfferKind::Sourced => $this->sourced($request, $trader, $data, count($photos) + $keptPhotos),
            default => throw ValidationException::withMessages(['kind' => 'Choose whether the product is on Aire or needs sourcing.']),
        };
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function existing(SourcingRequest $request, User $trader, array $data): array
    {
        $product = Product::query()->published()->with(['variants', 'activeReservations', 'images', 'details'])->find((int) ($data['product_id'] ?? 0));

        if ($product === null) {
            throw ValidationException::withMessages(['product_id' => 'Choose one of your products that is on sale.']);
        }

        $listing = null;

        if ($trader->canSell()) {
            if ($product->seller_id !== $trader->id) {
                throw ValidationException::withMessages(['product_id' => 'You can only offer your own products.']);
            }

        } else {
            $listing = BrokerListing::query()->with('application')->where('broker_id', $trader->id)->where('product_id', $product->id)
                ->where('status', BrokerListingStatus::Active->value)->first();

            if ($listing === null || ! $this->pricing->isListingSellable($listing, $product)) {
                throw ValidationException::withMessages(['product_id' => 'You can only offer products you are allowed to resell.']);
            }
        }

        $variant = $this->variant($product, $data);
        $quantity = (int) $request->quantity;

        if ($quantity < max(1, (int) $product->min_order_quantity)) {
            throw ValidationException::withMessages(['product_id' => "This product is sold from {$product->min_order_quantity} at a time."]);
        }

        $free = $product->freeStock($variant);

        if ($free === null) {
            throw ValidationException::withMessages(['product_id' => 'This product does not track its stock, so it cannot be offered. Set its stock first.']);
        }

        if ($free < $quantity) {
            throw ValidationException::withMessages(['product_id' => "Only {$free} in stock; the request needs {$quantity}."]);
        }

        if ($listing !== null) {
            // A commission broker sells at the supplier's price. A markup broker may offer any price from the
            // supplier's price up to the most their terms allow, so offers can compete without leaving those limits.
            $base = (float) ($variant->price ?? $product->price);
            $highest = $this->pricing->highestOfferPrice($listing, $product, $variant);
            $typed = ($data['unit_price'] ?? null) === null ? null : (float) $data['unit_price'];
            $unit = $listing->earning_model === BrokerEarningModel::Commission->value
                ? $base
                : ($typed ?? (float) $this->pricing->unitPrice($product, $listing, $variant));

            if ($unit < $base || $unit > $highest) {
                throw ValidationException::withMessages(['unit_price' => 'Your price must be between '.number_format($base).' and '.number_format($highest).' UGX, within your terms with this supplier.']);
            }
        } else {
            $unit = (float) ($data['unit_price'] ?? 0);
        }

        if ($unit <= 0) {
            throw ValidationException::withMessages(['unit_price' => 'Enter the price for each item.']);
        }

        return [
            'kind' => OfferKind::Existing->value,
            'unit_price' => number_format($unit, 2, '.', ''),
            'quantity' => $quantity,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'broker_listing_id' => $listing?->id,
            'name' => $product->name,
            'description' => $product->description,
            'specifications' => Catalog::detailRows($product),
            'sourcing_days' => null,
            'publication' => 'private',
            'supplier_id' => $listing !== null ? $listing->seller_id : $product->seller_id,
            'supplier_status' => 'not_required',
            'supplier_terms' => null,
            // What the customer is being offered, as it was at this moment.
            'snapshot' => [
                'product_id' => $product->id,
                'name' => $product->name,
                'variant' => $variant?->label(),
                'list_price' => (string) ($variant->price ?? $product->price),
                'unit_price' => number_format($unit, 2, '.', ''),
                'free_stock' => $free,
                'seller_id' => $product->seller_id,
                'broker_id' => $listing?->broker_id,
                'broker_listing_id' => $listing?->id,
                'earning_model' => $listing?->earning_model,
                'markup_percent' => $listing?->markup_percent,
                'commission_percent' => $listing?->commission_percent,
                'images' => $product->images->take(6)->map(fn ($image): string => $image->thumbnailUrl())->values()->all(),
                'taken_at' => now()->toIso8601String(),
            ],
            'status' => OfferStatus::Pending->value,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function sourced(SourcingRequest $request, User $trader, array $data, int $photoCount): array
    {
        $min = RequestRules::minPhotos();
        $max = RequestRules::maxPhotos();

        if ($photoCount < $min) {
            throw ValidationException::withMessages(['photos' => 'Add at least '.($min === 1 ? 'one photo' : "{$min} photos").' of the product you will source.']);
        }

        if ($photoCount > $max) {
            throw ValidationException::withMessages(['photos' => "You can add up to {$max} photos."]);
        }

        $price = (float) ($data['unit_price'] ?? 0);

        if ($price <= 0) {
            throw ValidationException::withMessages(['unit_price' => 'Enter the price for each item.']);
        }

        $supplier = null;

        if ($trader->canBroker()) {
            $supplier = $this->partnerSupplier($trader, (int) ($data['supplier_id'] ?? 0));
        }

        $specifications = collect((array) ($data['specifications'] ?? []))
            ->map(fn ($row): array => ['label' => trim((string) ($row['label'] ?? '')), 'value' => trim((string) ($row['value'] ?? ''))])
            ->filter(fn (array $row): bool => $row['label'] !== '' && $row['value'] !== '')
            ->take(self::MAX_SPECIFICATIONS)->values()->all();

        return [
            'kind' => OfferKind::Sourced->value,
            'unit_price' => number_format($price, 2, '.', ''),
            'quantity' => (int) $request->quantity,
            'product_id' => null,
            'product_variant_id' => null,
            'broker_listing_id' => null,
            'name' => trim((string) $data['name']),
            'description' => trim((string) $data['description']),
            'specifications' => $specifications,
            'sourcing_days' => (int) $data['sourcing_days'],
            // Private unless the trader asks for it to be published later; nothing is published here.
            'publication' => ($data['publication'] ?? 'private') === 'public' ? 'public' : 'private',
            'supplier_id' => $supplier?->id,
            'supplier_status' => $supplier === null ? 'not_required' : 'pending',
            'supplier_terms' => null,
            'snapshot' => null,
            'status' => $supplier === null ? OfferStatus::Pending->value : OfferStatus::AwaitingSupplier->value,
        ];
    }

    /** A supplier this broker has an approved partnership with: the only kind who can stand behind a sourced offer. */
    private function partnerSupplier(User $broker, int $supplierId): User
    {
        $supplier = User::query()->find($supplierId);
        $application = $supplier === null ? null : BrokerApplication::query()->where('broker_id', $broker->id)->where('seller_id', $supplier->id)
            ->where('status', BrokerApplicationStatus::Approved->value)->first();

        if ($supplier === null || $application === null || ! $supplier->canSell() || $supplier->isSuspended() || ! $this->pricing->allowsBrokering($application)) {
            throw ValidationException::withMessages(['supplier_id' => 'Choose a supplier you are partnered with. They must confirm the offer before the customer sees it.']);
        }

        return $supplier;
    }

    /** @param  array<string, mixed>  $data */
    private function variant(Product $product, array $data): ?ProductVariant
    {
        $id = (int) ($data['product_variant_id'] ?? 0);

        if ($product->variants->isEmpty()) {
            if ($id !== 0) {
                throw ValidationException::withMessages(['product_variant_id' => 'This product has no options to choose.']);
            }

            return null;
        }

        $variant = $product->variants->firstWhere('id', $id);

        if ($variant === null) {
            throw ValidationException::withMessages(['product_variant_id' => 'Choose the size or colour you are offering.']);
        }

        return $variant;
    }

    /**
     * Checks an existing offer still stands for the request as it is now (a new quantity, or stock that sold since).
     * A broker's sourced offer must still be covered by what the supplier confirmed.
     *
     * @return array<string, mixed> the changes to store; empty when nothing changes
     */
    public function revalidate(SourcingRequest $request, RequestOffer $offer, User $trader): array
    {
        if ($offer->kind === OfferKind::Existing->value) {
            $changes = $this->prepare($request, $trader, [
                'kind' => 'existing', 'product_id' => $offer->product_id, 'product_variant_id' => $offer->product_variant_id, 'unit_price' => $offer->unit_price,
            ]);

            return ['quantity' => $changes['quantity'], 'unit_price' => $changes['unit_price'], 'snapshot' => $changes['snapshot']];
        }

        if ($offer->kind === OfferKind::Sourced->value && $offer->supplier_status === 'confirmed'
            && (int) ($offer->supplier_terms['available_quantity'] ?? 0) < (int) $request->quantity) {
            // The supplier confirmed fewer than the request now needs: they have to confirm again.
            return ['quantity' => (int) $request->quantity, 'status' => OfferStatus::AwaitingSupplier->value, 'supplier_status' => 'pending', 'supplier_confirmed_at' => null, 'supplier_terms' => null];
        }

        return ['quantity' => (int) $request->quantity];
    }

    /**
     * The supplier's answer on a broker's sourced offer. Confirming records, in one place, what the supplier agreed:
     * the product is available in the quantity asked for, at their own price, who fulfils the order, and what the
     * broker earns. The broker's price must fit those terms and the limits already set for brokers.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed> the changes to store on the offer
     */
    public function confirmation(SourcingRequest $request, RequestOffer $offer, User $supplier, array $input): array
    {
        $application = BrokerApplication::query()->where('broker_id', $offer->user_id)->where('seller_id', $supplier->id)
            ->where('status', BrokerApplicationStatus::Approved->value)->first();

        if ($application === null) {
            throw ValidationException::withMessages(['offer' => 'You are not partnered with this broker.']);
        }

        $available = (int) ($input['available_quantity'] ?? 0);

        if ($available < (int) $request->quantity) {
            throw ValidationException::withMessages(['available_quantity' => "The request needs {$request->quantity}. Confirm only what you can supply."]);
        }

        $supplierPrice = (float) ($input['supplier_unit_price'] ?? 0);
        $offerPrice = (float) $offer->unit_price;

        if ($supplierPrice <= 0 || $offerPrice < $supplierPrice) {
            throw ValidationException::withMessages(['supplier_unit_price' => 'Your price must be above zero and no higher than the broker’s offer.']);
        }

        $model = BrokerEarningModel::tryFrom((string) ($input['earning_model'] ?? '')) ?? BrokerEarningModel::Markup;

        if ($model === BrokerEarningModel::Markup) {
            // The broker's earning is the markup over the supplier's price, within the limits that already apply.
            // Rounded up to the cent, so the earning recorded always covers the price the customer is offered.
            $percent = ceil(($offerPrice - $supplierPrice) / $supplierPrice * 10000) / 100;
            $max = $this->pricing->effectiveMaxMarkup($application);

            if ($percent > $max) {
                throw ValidationException::withMessages(['supplier_unit_price' => "The broker’s price is {$percent}% above yours. The most allowed is {$max}%."]);
            }
        } else {
            // A commission is taken from the supplier's price, so the customer pays that price.
            $percent = (float) ($input['earning_percent'] ?? 0);

            if (abs($offerPrice - $supplierPrice) > 0.005) {
                throw ValidationException::withMessages(['supplier_unit_price' => 'On commission the customer pays your price. It must equal the broker’s offer.']);
            }

            $this->pricing->validateProductTerms($model, $percent);
        }

        return [
            'status' => OfferStatus::Pending->value,
            'supplier_status' => 'confirmed',
            'supplier_confirmed_at' => now(),
            'supplier_terms' => [
                'available' => true,
                'available_quantity' => $available,
                'supplier_unit_price' => number_format($supplierPrice, 2, '.', ''),
                // The supplier always fulfils; brokers do not deliver.
                'fulfilment' => 'supplier',
                'earning_model' => $model->value,
                'earning_percent' => $percent,
                'confirmed_by' => $supplier->id,
                'confirmed_at' => now()->toIso8601String(),
            ],
        ];
    }

    /**
     * One page of the products a trader may offer on a request, searchable by name. Suppliers see their own published
     * products; brokers see the products they are allowed to resell. Products in the request's category come first.
     * Stock that is not tracked is shown as such and cannot be chosen.
     *
     * @return array{products: array<int, array<string, mixed>>, hasMore: bool, page: int}
     */
    public function optionsFor(User $trader, SourcingRequest $request, string $search = '', int $page = 1, int $perPage = 20): array
    {
        $query = Product::query()->published()->with(['variants', 'activeReservations', 'primaryImage']);

        $listings = collect();

        if ($trader->canSell()) {
            $query->where('products.seller_id', $trader->id);
        } else {
            $listings = BrokerListing::query()->with('application')->where('broker_id', $trader->id)->where('status', BrokerListingStatus::Active->value)->get()->keyBy('product_id');
            $query->whereIn('products.id', $listings->keys()->all());
        }

        $term = trim($search);

        if ($term !== '') {
            $query->where('products.name', 'like', '%'.addcslashes($term, '%_\\').'%');
        }

        $page = max(1, $page);
        $found = $query->orderByRaw('CASE WHEN products.category = ? THEN 0 ELSE 1 END', [$request->category])->orderBy('products.name')->orderBy('products.id')
            ->offset(($page - 1) * $perPage)->limit($perPage + 1)->get();

        $rows = $found->take($perPage)->map(function (Product $product) use ($listings, $request): array {
            $listing = $listings->get($product->id);
            $price = fn (?ProductVariant $variant): float => $listing !== null ? (float) $this->pricing->unitPrice($product, $listing, $variant) : (float) ($variant->price ?? $product->price);
            $highest = fn (?ProductVariant $variant): ?float => $listing !== null ? $this->pricing->highestOfferPrice($listing, $product, $variant) : null;
            $sellable = $listing === null || $this->pricing->isListingSellable($listing, $product);

            return [
                'id' => $product->id,
                'name' => $product->name,
                'image' => $product->primaryImage?->thumbnailUrl(),
                'matches' => $product->category === $request->category,
                'minOrder' => (int) $product->min_order_quantity,
                'price' => $price(null),
                'lowestPrice' => $listing !== null ? (float) $product->price : null,
                'highestPrice' => $highest(null),
                'stock' => $product->freeStock(),
                'variants' => $product->variants->map(fn (ProductVariant $variant): array => [
                    'id' => $variant->id, 'label' => $variant->label(), 'price' => $price($variant), 'lowestPrice' => $listing !== null ? (float) ($variant->price ?? $product->price) : null,
                    'highestPrice' => $highest($variant), 'stock' => $product->freeStock($variant),
                ])->values()->all(),
                'brokerPriced' => $listing !== null,
                'commission' => $listing !== null && $listing->earning_model === BrokerEarningModel::Commission->value,
                'sellable' => $sellable,
            ];
        })->filter(fn (array $row): bool => $row['sellable'])->values();

        return ['products' => $rows->all(), 'hasMore' => $found->count() > $perPage, 'page' => $page];
    }

    /**
     * The partner suppliers a broker may name on a sourced offer.
     *
     * @return array<int, array{id: int, name: string}>
     */
    public function suppliersFor(User $trader): array
    {
        if (! $trader->canBroker()) {
            return [];
        }

        return User::query()->whereIn('id', BrokerApplication::query()->where('broker_id', $trader->id)->where('status', BrokerApplicationStatus::Approved->value)->select('seller_id'))
            ->whereNull('suspended_at')->with('sellerProfile:user_id,business_name')->orderBy('name')->get()
            ->filter(fn (User $supplier): bool => $supplier->canSell())
            ->map(fn (User $supplier): array => ['id' => $supplier->id, 'name' => $supplier->sellerProfile instanceof SellerProfile ? $supplier->sellerProfile->business_name : $supplier->name])->values()->all();
    }
}
