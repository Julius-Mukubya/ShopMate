<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Database\Eloquent\Builder;

/**
 * Decides which traders a product request is relevant to, in both directions: the traders to tell about a
 * request, and the requests to show a trader. What a trader sells is read from their real products (a seller)
 * or from the products they resell and may resell (a broker), so a trader who works across several categories
 * is matched in each of them and nothing needs to be declared twice.
 *
 * A product matches a request when it is in the same category and either has the same type or has no type set.
 */
class RequestMatchingService
{
    /**
     * Ids of every trader a request is relevant to, with no cap. The customer is never included.
     *
     * @return list<int>
     */
    public function eligibleTraderIds(SourcingRequest $request): array
    {
        // A request without a type (an earlier one) is matched on its category alone, and so is a product without one.
        $products = Product::query()->published()->where('products.category', $request->category)
            ->when(trim((string) $request->subcategory) !== '', fn (Builder $query) => $query
                ->where(fn (Builder $type) => $type->whereNull('products.subcategory')->orWhere('products.subcategory', (string) $request->subcategory)));

        $sellers = (clone $products)->pluck('products.seller_id')->all();

        $brokers = BrokerListing::query()
            ->whereIn('broker_listings.status', [BrokerListingStatus::Active->value, BrokerListingStatus::Paused->value])
            ->whereIn('product_id', (clone $products)->select('products.id'))
            ->pluck('broker_id')->all();

        // A broker with an approved partnership is relevant to what that supplier sells, even before listing anything.
        $partners = BrokerApplication::query()->where('status', BrokerApplicationStatus::Approved->value)
            ->whereIn('seller_id', $sellers)->pluck('broker_id')->all();

        // A supplier's registered business category counts too, so a new supplier hears about relevant requests
        // before uploading any product. Brokers with no listing and no approved partnership are not notified.
        $registered = SellerProfile::query()->whereIn('category', $this->categoryNames((string) $request->category))
            ->where(fn (Builder $profile) => $profile->whereNull('status')->orWhere('status', '!=', 'paused'))->pluck('user_id')->all();

        $ids = array_values(array_unique(array_map('intval', [...$sellers, ...$registered, ...$brokers, ...$partners])));

        return array_values(array_filter($ids, fn (int $id): bool => $id !== $request->buyer_id));
    }

    /**
     * The ways a category may be written in a supplier's profile: its id or its display name, in any case.
     *
     * @return list<string>
     */
    private function categoryNames(string $category): array
    {
        $names = [$category, mb_strtolower($category)];

        foreach (Catalog::categories() as $item) {
            if ($item['id'] === $category) {
                $names[] = $item['name'];
                $names[] = mb_strtolower($item['name']);
            }
        }

        return array_values(array_unique($names));
    }

    /**
     * The category and type pairs a trader works in. A null type means every type in that category.
     *
     * @return array<string, list<string>|null> category id => the types, or null for all types
     */
    public function interestsOf(User $trader): array
    {
        $own = Product::query()->published()->where('products.seller_id', $trader->id)->select('products.category', 'products.subcategory')->get();

        $resold = Product::query()->published()->whereIn('products.id', BrokerListing::query()->where('broker_id', $trader->id)
            ->whereIn('status', [BrokerListingStatus::Active->value, BrokerListingStatus::Paused->value])->select('product_id'))
            ->select('products.category', 'products.subcategory')->get();

        $partnered = Product::query()->published()->whereIn('products.seller_id', BrokerApplication::query()->where('broker_id', $trader->id)
            ->where('status', BrokerApplicationStatus::Approved->value)->select('seller_id'))
            ->select('products.category', 'products.subcategory')->get();

        $interests = [];

        // The business category a supplier registered with, for every type in it.
        $registered = $trader->sellerProfile?->category;

        if ($trader->canSell() && is_string($registered) && trim($registered) !== '') {
            foreach (Catalog::categories() as $item) {
                if (in_array(mb_strtolower(trim($registered)), [mb_strtolower($item['id']), mb_strtolower($item['name'])], true)) {
                    $interests[$item['id']] = null;
                }
            }
        }

        foreach ($own->concat($resold)->concat($partnered) as $product) {
            $category = (string) $product->category;

            if (! array_key_exists($category, $interests)) {
                $interests[$category] = [];
            }

            if ($interests[$category] === null) {
                continue;
            }

            if ($product->subcategory === null || $product->subcategory === '') {
                $interests[$category] = null;
            } else {
                $interests[$category][] = (string) $product->subcategory;
            }
        }

        return $interests;
    }

    /**
     * Live requests that are relevant to a trader, newest first. Their own requests are left out.
     *
     * @return Builder<SourcingRequest>
     */
    public function relevantRequests(User $trader): Builder
    {
        $interests = $this->interestsOf($trader);

        return SourcingRequest::query()->live()->where('buyer_id', '!=', $trader->id)
            ->where(function (Builder $match) use ($interests): void {
                // No products yet means nothing is relevant, rather than everything.
                $match->whereRaw('1 = 0');

                foreach ($interests as $category => $types) {
                    $list = $types === null ? [] : array_values(array_unique($types));

                    $match->orWhere(fn (Builder $one) => $one->where('category', $category)
                        ->when($types !== null, fn (Builder $q) => $q->where(fn (Builder $type) => $type->whereIn('subcategory', $list)->orWhereNull('subcategory'))));
                }
            });
    }
}
