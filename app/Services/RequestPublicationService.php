<?php

namespace App\Services;

use App\Enums\OfferStatus;
use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A request-only product is private. Its owner may send it for the same review every product goes through; nothing is
 * published by submitting an offer. A broker who wants a product published asks its supplier, who keeps ownership.
 */
class RequestPublicationService
{
    public function submit(Product $product, User $actor): Product
    {
        abort_unless($actor->id === $product->seller_id && $actor->canSell() && ! $actor->isSuspended(), 403);

        return DB::transaction(function () use ($product): Product {
            $locked = Product::query()->whereKey($product->id)->lockForUpdate()->firstOrFail();

            if ($locked->visibility !== 'request_only') {
                throw ValidationException::withMessages(['product' => 'This product is already public.']);
            }

            // While a customer is choosing or buying it, it must stay as agreed.
            $inUse = RequestOffer::query()->where('product_id', $locked->id)->whereIn('status', [OfferStatus::Selected->value, ...OfferStatus::live()])->exists();

            if ($inUse) {
                throw ValidationException::withMessages(['product' => 'A customer is still choosing this product. Try again once their request is settled.']);
            }

            $missing = $locked->missingRequirements();

            if (trim((string) $locked->subcategory) === '') {
                $missing[] = 'a type';
            }

            if ($locked->stock_quantity === null) {
                $missing[] = 'tracked stock';
            }

            if ($missing !== []) {
                throw ValidationException::withMessages(['product' => 'Before it can go live it needs '.implode(', ', $missing).'.']);
            }

            // No review: it joins the catalogue now, and staff can still take it down.
            $locked->fill(['status' => ProductStatus::Approved, 'visibility' => 'public'])->save();

            return $locked;
        });
    }
}
