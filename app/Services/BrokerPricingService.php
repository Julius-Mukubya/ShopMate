<?php

namespace App\Services;

use App\Enums\BrokerPricingModel;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\PlatformSetting;
use App\Models\Product;
use Illuminate\Validation\ValidationException;

class BrokerPricingService
{
    public function effectiveMaxMarkup(BrokerApplication $application): float
    {
        $platformCap = (float) PlatformSetting::getValue(
            'broker_markup_cap',
            config('marketplace.broker_markup_cap', 20),
        );
        $sellerCap = $application->max_markup_percent !== null
            ? (float) $application->max_markup_percent
            : $platformCap;

        return max(0.0, min($platformCap, $sellerCap));
    }

    public function validateMarkupForApplication(BrokerApplication $application, float $markupPercent): void
    {
        $model = $application->pricing_model ?? BrokerPricingModel::Commission;

        if (! $model->allowsMarkup() && $markupPercent > 0) {
            throw ValidationException::withMessages([
                'markup_percent' => 'This seller only accepts commission-based brokering; markup must be 0%.',
            ]);
        }

        $maxMarkup = $this->effectiveMaxMarkup($application);
        if ($markupPercent < 0 || $markupPercent > $maxMarkup) {
            throw ValidationException::withMessages([
                'markup_percent' => "Markup must be between 0% and {$maxMarkup}%.",
            ]);
        }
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
     *     seller_net_amount: string
     * }
     */
    public function calculateOrderSplit(
        Product $product,
        ?BrokerListing $listing,
        ?BrokerApplication $application,
        int $quantity,
    ): array {
        $baseUnit = (float) $product->price;
        $unitPrice = $listing !== null ? (float) $listing->listing_price : $baseUnit;
        $gross = round($unitPrice * $quantity, 2);

        $platformFeePercent = (float) PlatformSetting::getValue(
            'platform_fee_percent',
            config('marketplace.platform_fee_percent', 5),
        );
        $platformFee = round($gross * ($platformFeePercent / 100), 2);

        $brokerEarning = 0.0;
        if ($listing !== null && $application !== null) {
            $model = $application->pricing_model ?? BrokerPricingModel::Commission;

            if ($model->allowsCommission() && $application->commission_rate !== null) {
                $brokerEarning += round(($baseUnit * $quantity) * ((float) $application->commission_rate / 100), 2);
            }

            if ($model->allowsMarkup()) {
                $brokerEarning += round(max(0.0, $unitPrice - $baseUnit) * $quantity, 2);
            }

            $brokerEarning = round($brokerEarning, 2);
        }

        $sellerNet = round($gross - $platformFee - $brokerEarning, 2);

        return [
            'unit_price' => number_format($unitPrice, 2, '.', ''),
            'gross_amount' => number_format($gross, 2, '.', ''),
            'platform_fee_amount' => number_format($platformFee, 2, '.', ''),
            'broker_earning_amount' => number_format($brokerEarning, 2, '.', ''),
            'seller_net_amount' => number_format($sellerNet, 2, '.', ''),
        ];
    }
}
