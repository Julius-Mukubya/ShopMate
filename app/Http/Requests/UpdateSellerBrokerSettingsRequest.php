<?php

namespace App\Http\Requests;

use App\Enums\BrokerPricingModel;
use App\Services\BrokerPricingService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSellerBrokerSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canSell() === true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $platformCap = app(BrokerPricingService::class)->platformMarkupCap();

        return [
            'business_name' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_accepting_brokers' => ['required', 'boolean'],
            'broker_pricing_model' => ['sometimes', Rule::in([BrokerPricingModel::Markup->value])],
            'max_markup_percent' => ['required', 'numeric', 'min:0', "max:{$platformCap}"],
            'min_order_value' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
        ];
    }
}
