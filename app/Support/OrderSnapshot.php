<?php

namespace App\Support;

use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;

/**
 * What an order records about the sale at checkout, so the order still
 * reads correctly after the product, shop, listing or prices change.
 */
final class OrderSnapshot
{
    public const VERSION = 1;

    /**
     * @param  array{base_unit_price: string, platform_fee_percent: string, commission_rule_id: int|null, commission_standard_amount: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}  $rates
     * @return array<string, mixed>
     */
    public static function for(Product $product, ?ProductVariant $variant, ?BrokerListing $listing, User $buyer, array $rates): array
    {
        $product->loadMissing(['seller.sellerProfile', 'images', 'details']);
        $image = $product->images->first();

        return [
            'snapshot_version' => self::VERSION,
            'base_unit_price' => $rates['base_unit_price'],
            'platform_fee_percent' => $rates['platform_fee_percent'],
            'commission_rule_id' => $rates['commission_rule_id'],
            'commission_standard_amount' => $rates['commission_standard_amount'],
            'broker_markup_percent' => $rates['broker_markup_percent'],
            'broker_earning_model' => $rates['broker_earning_model'],
            'broker_commission_percent' => $rates['broker_commission_percent'],
            'shop_name' => $product->seller->sellerProfile->business_name ?? $product->seller->name,
            'buyer_name' => $buyer->name,
            // The trader's shop name, as the customer saw it when buying.
            'broker_name' => $listing === null ? null : ($listing->broker->brokerProfile->display_name ?? $listing->broker->name),
            'snapshot' => array_filter([
                'product_slug' => $product->slug,
                'description' => mb_substr((string) $product->description, 0, 2000),
                'category' => $product->category,
                'subcategory' => $product->subcategory,
                'image' => $image?->path,
                'variant' => $variant === null ? null : ['size' => $variant->size, 'color' => $variant->color],
                'details' => $product->details->groupBy('name')->map(fn ($values) => $values->pluck('value')->values()->all())->all(),
            ], fn ($value): bool => $value !== null && $value !== '' && $value !== []),
        ];
    }
}
