<?php

namespace App\Support;

use App\Models\CartItem;
use RuntimeException;

/**
 * One cart line as checkout sees it: what it costs now, and either the
 * split that would be recorded or the reason it can't be bought.
 */
final class CheckoutLine
{
    /**
     * @param  array{unit_price: string, gross_amount: string, platform_fee_amount: string, broker_earning_amount: string, seller_net_amount: string, base_unit_price: string, platform_fee_percent: string, commission_rule_id: int|null, commission_standard_amount: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}|null  $split  null when there is a problem
     * @param  array<string, mixed>  $view  what the customer's page shows (no traders' earnings)
     */
    public function __construct(
        public readonly CartItem $item,
        public readonly ?array $split,
        public readonly ?string $problem,
        public readonly array $view,
    ) {}

    /**
     * @return array{unit_price: string, gross_amount: string, platform_fee_amount: string, broker_earning_amount: string, seller_net_amount: string, base_unit_price: string, platform_fee_percent: string, commission_rule_id: int|null, commission_standard_amount: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}
     */
    public function mustSplit(): array
    {
        return $this->split ?? throw new RuntimeException('A line that cannot be bought has no split.');
    }

    public function gross(): float
    {
        return $this->split === null ? 0.0 : (float) $this->split['gross_amount'];
    }
}
