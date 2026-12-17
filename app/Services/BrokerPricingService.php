<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerEarningModel;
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

    /** The earning model the supplier chose for this product. */
    public function earningModel(Product $product): BrokerEarningModel
    {
        return BrokerEarningModel::tryFrom((string) $product->broker_earning_model) ?? BrokerEarningModel::Markup;
    }

    /**
     * The most a broker may add to a product: the lowest of the platform cap,
     * the partnership's limit and the product's own limit, when each is set.
     */
    public function effectiveMaxMarkup(BrokerApplication $application, ?Product $product = null): float
    {
        $platformCap = $this->platformMarkupCap();
        $sellerCap = $application->max_markup_percent !== null
            ? (float) $application->max_markup_percent
            : $platformCap;
        $cap = min($platformCap, $sellerCap);

        if ($product !== null && $this->earningModel($product) === BrokerEarningModel::Markup && $product->broker_earning_percent !== null) {
            $cap = min($cap, (float) $product->broker_earning_percent);
        }

        return max(0.0, $cap);
    }

    /** The most a commission may be: what is left of a sale once the platform fee is taken. */
    public function maxCommission(): float
    {
        return max(0.0, 100.0 - $this->platformFeePercent());
    }

    public function platformFeePercent(): float
    {
        return (float) PlatformSetting::getValue('platform_fee_percent', config('marketplace.platform_fee_percent', 5));
    }

    /**
     * Whether a product's supplier terms are usable: a commission product needs
     * a percentage above zero that leaves the supplier something after the fee.
     */
    public function validateProductTerms(BrokerEarningModel $model, ?float $percent): void
    {
        if ($model === BrokerEarningModel::Commission && ($percent === null || $percent <= 0 || $percent > $this->maxCommission())) {
            throw ValidationException::withMessages([
                'broker_earning_percent' => 'Commission must be above 0% and at most '.rtrim(rtrim(number_format($this->maxCommission(), 2, '.', ''), '0'), '.').'%.',
            ]);
        }

        if ($model === BrokerEarningModel::Markup && $percent !== null && ($percent < 0 || $percent > $this->platformMarkupCap())) {
            throw ValidationException::withMessages([
                'broker_earning_percent' => "The markup limit must be between 0% and {$this->platformMarkupCap()}%.",
            ]);
        }
    }

    public function validateMarkupForApplication(BrokerApplication $application, float $markupPercent, ?Product $product = null): void
    {
        if (! $this->allowsBrokering($application)) {
            throw ValidationException::withMessages([
                'markup_percent' => 'This partnership uses old commission terms. Ask the supplier to approve markup terms.',
            ]);
        }

        $maxMarkup = $this->effectiveMaxMarkup($application, $product);
        if ($markupPercent < 0 || $markupPercent > $maxMarkup) {
            throw ValidationException::withMessages([
                'markup_percent' => "Markup must be between 0% and {$maxMarkup}%.",
            ]);
        }
    }

    /**
     * Whether a listing was accepted on terms the product no longer has: another
     * earning model, another commission, or a markup above the new limit.
     */
    public function termsNeedAcceptance(BrokerListing $listing, Product $product): bool
    {
        if ($listing->earning_model !== $this->earningModel($product)->value) {
            return true;
        }

        if ($listing->earning_model === BrokerEarningModel::Commission->value) {
            return (float) $listing->commission_percent !== (float) $product->broker_earning_percent;
        }

        $application = $listing->application;

        return $application !== null && (float) $listing->markup_percent > $this->effectiveMaxMarkup($application, $product);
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
            || $application->status !== BrokerApplicationStatus::Approved) {
            return false;
        }

        // A markup listing also needs markup terms on the partnership (older
        // commission-only partnerships stay paused for markup, as before).
        if ($this->earningModel($product) === BrokerEarningModel::Markup && ! $this->allowsBrokering($application)) {
            return false;
        }

        if ($this->earningModel($product) === BrokerEarningModel::Commission) {
            // Sold at the supplier's price, on the commission the supplier set now.
            return $listing->earning_model === BrokerEarningModel::Commission->value
                && $product->broker_earning_percent !== null
                && (float) $listing->commission_percent === (float) $product->broker_earning_percent;
        }

        if ($listing->earning_model !== BrokerEarningModel::Markup->value) {
            return false;
        }

        $maxPrice = $this->calculateListingPrice($product->price, $this->effectiveMaxMarkup($application, $product));
        $price = (float) $listing->listing_price;

        return $price >= (float) $product->price && $price <= (float) $maxPrice;
    }

    /**
     * The highest price a broker may offer for a product: the supplier's price for commission products, and the
     * supplier's price plus the largest markup the partnership, the product and the platform allow for markup ones.
     */
    public function highestOfferPrice(BrokerListing $listing, Product $product, ?ProductVariant $variant = null): float
    {
        $base = (string) ($variant->price ?? $product->price);

        if ($listing->earning_model === BrokerEarningModel::Commission->value || $listing->application === null) {
            return (float) $base;
        }

        return (float) $this->calculateListingPrice($base, $this->effectiveMaxMarkup($listing->application, $product));
    }

    /**
     * What a buyer pays per unit. A variant may have its own price; a broker's
     * markup percentage applies on top of whichever price is being sold.
     */
    public function unitPrice(Product $product, ?BrokerListing $listing, ?ProductVariant $variant = null): string
    {
        $base = (string) ($variant->price ?? $product->price);

        if ($listing === null || $listing->earning_model === BrokerEarningModel::Commission->value) {
            // A commission is taken from the supplier's price; it never raises it.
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
     *     commission_rule_id: int|null,
     *     commission_standard_amount: string,
     *     broker_markup_percent: string|null,
     *     broker_earning_model: string|null,
     *     broker_commission_percent: string|null
     * }
     */
    public function calculateOrderSplit(
        Product $product,
        ?BrokerListing $listing,
        int $quantity,
        ?ProductVariant $variant = null,
        ?string $agreedUnitPrice = null,
        string $paymentMethod = 'online',
    ): array {
        $baseUnit = (float) ($variant->price ?? $product->price);
        // A price agreed on a request offer replaces the listing's price; the split is worked out the same way from it.
        $unitPrice = $agreedUnitPrice !== null ? (float) $agreedUnitPrice : (float) $this->unitPrice($product, $listing, $variant);
        $gross = round($unitPrice * $quantity, 2);

        $quote = app(CommissionEngine::class)->quote($product, $gross, $paymentMethod, $listing?->broker_id);
        $platformFeePercent = $quote['percent'];

        // One earning per sale: the markup the broker added, or the commission
        // taken out of the supplier's price. Never both.
        $commission = $listing !== null && $listing->earning_model === BrokerEarningModel::Commission->value;
        $brokerEarning = match (true) {
            $listing === null => 0.0,
            $commission => round($gross * ((float) $listing->commission_percent / 100), 2),
            default => round(max(0.0, $unitPrice - $baseUnit) * $quantity, 2),
        };

        // A raised or fixed charge never leaves the supplier owing money on the sale.
        $platformFee = round(min($quote['fee'], max(0.0, $gross - $brokerEarning)), 2);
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
            'commission_rule_id' => $quote['rule']?->id,
            'commission_standard_amount' => number_format($quote['standardFee'], 2, '.', ''),
            'broker_markup_percent' => $listing === null || $commission ? null : number_format($agreedUnitPrice !== null && $baseUnit > 0
                ? round(($unitPrice - $baseUnit) / $baseUnit * 100, 2)
                : (float) $listing->markup_percent, 2, '.', ''),
            'broker_earning_model' => $listing?->earning_model,
            'broker_commission_percent' => $commission ? number_format((float) $listing->commission_percent, 2, '.', '') : null,
        ];
    }
}
