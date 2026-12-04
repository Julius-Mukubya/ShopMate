<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Validation\ValidationException;

class BrokerPricingService
{
    /**
     * The admin-controlled ceiling on broker markup. Every markup check must
     * read it from here so that no code path falls back to the config default.
     */
    public function platformMarkupCap(): float
    {
        return (float) PlatformSetting::getValue(
            'broker_markup_cap',
            config('marketplace.broker_markup_cap', 20),
        );
    }

    public function effectiveMaxMarkup(BrokerApplication $application): float
    {
        $platformCap = $this->platformMarkupCap();
        $sellerCap = $application->max_markup_percent !== null
            ? (float) $application->max_markup_percent
            : $platformCap;

        return max(0.0, min($platformCap, $sellerCap));
    }

    public function validateMarkupForApplication(BrokerApplication $application, float $markupPercent): void
    {
        if (! $this->allowsBrokering($application)) {
            throw ValidationException::withMessages([
                'markup_percent' => 'This partnership uses old commission terms. Ask the supplier to approve markup terms.',
            ]);
        }

        $maxMarkup = $this->effectiveMaxMarkup($application);
        if ($markupPercent < 0 || $markupPercent > $maxMarkup) {
            throw ValidationException::withMessages([
                'markup_percent' => "Markup must be between 0% and {$maxMarkup}%.",
            ]);
        }
    }

    /**
     * Brokers earn from markup only, so commission-only partnerships are paused
     * until the supplier approves them again on markup terms.
     */
    public function allowsBrokering(BrokerApplication $application): bool
    {
        return $application->pricing_model?->allowsMarkup() ?? false;
    }

    /**
     * Whether a broker listing may be bought right now: the partnership is
     * still approved and the stored price is within the current markup cap.
     */
    public function isListingSellable(BrokerListing $listing, Product $product): bool
    {
        $application = $listing->application;

        $broker = $listing->broker;

        if ($listing->status !== BrokerListingStatus::Active
            || $broker === null
            || ! $broker->canBroker()
            || $broker->isSuspended()
            || ! $product->isPublished()
            || ! $product->is_resellable
            || $application === null
            || $application->status !== BrokerApplicationStatus::Approved
            || ! $this->allowsBrokering($application)) {
            return false;
        }

        $maxPrice = $this->calculateListingPrice($product->price, $this->effectiveMaxMarkup($application));
        $price = (float) $listing->listing_price;

        return $price >= (float) $product->price && $price <= (float) $maxPrice;
    }

    /**
     * What a buyer pays per unit. A variant may have its own price; a broker's
     * markup percentage applies on top of whichever price is being sold.
     */
    public function unitPrice(Product $product, ?BrokerListing $listing, ?ProductVariant $variant = null): string
    {
        $base = (string) ($variant->price ?? $product->price);

        if ($listing === null) {
            return number_format((float) $base, 2, '.', '');
        }

        return $variant?->price === null
            ? number_format((float) $listing->listing_price, 2, '.', '')
            : $this->calculateListingPrice($base, (float) $listing->markup_percent);
    }

    public function calculateListingPrice(string $basePrice, float $markupPercent): string
    {
        $price = round((float) $basePrice * (1 + ($markupPercent / 100)), 2);

        return number_format($price, 2, '.', '');
    }

    /**
     * @return array{
     *     unit_price: string,
     *     gross_amount: string,
     *     platform_fee_amount: string,
     *     broker_earning_amount: string,
     *     seller_net_amount: string,
     *     base_unit_price: string,
     *     platform_fee_percent: string,
     *     broker_markup_percent: string|null
     * }
     */
    public function calculateOrderSplit(
        Product $product,
        ?BrokerListing $listing,
        int $quantity,
        ?ProductVariant $variant = null,
    ): array {
        $baseUnit = (float) ($variant->price ?? $product->price);
        $unitPrice = (float) $this->unitPrice($product, $listing, $variant);
        $gross = round($unitPrice * $quantity, 2);

        $platformFeePercent = (float) PlatformSetting::getValue(
            'platform_fee_percent',
            config('marketplace.platform_fee_percent', 5),
        );
        $platformFee = round($gross * ($platformFeePercent / 100), 2);

        // Markup is the broker's only earning. No commission is added on top.
        $brokerEarning = $listing !== null
            ? round(max(0.0, $unitPrice - $baseUnit) * $quantity, 2)
            : 0.0;

        $sellerNet = round($gross - $platformFee - $brokerEarning, 2);

        return [
            'unit_price' => number_format($unitPrice, 2, '.', ''),
            'gross_amount' => number_format($gross, 2, '.', ''),
            'platform_fee_amount' => number_format($platformFee, 2, '.', ''),
            'broker_earning_amount' => number_format($brokerEarning, 2, '.', ''),
            'seller_net_amount' => number_format($sellerNet, 2, '.', ''),
            // The rates this split used, kept on the order as sold.
            'base_unit_price' => number_format($baseUnit, 2, '.', ''),
            'platform_fee_percent' => number_format($platformFeePercent, 2, '.', ''),
            'broker_markup_percent' => $listing === null ? null : number_format((float) $listing->markup_percent, 2, '.', ''),
        ];
    }
}
