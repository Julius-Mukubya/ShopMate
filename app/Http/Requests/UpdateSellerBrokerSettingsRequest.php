<?php

namespace App\Http\Requests;

use App\Enums\BrokerPricingModel;
use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSellerBrokerSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Seller;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $platformCap = (float) config('marketplace.broker_markup_cap', 20);

        return [
            'business_name' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'is_accepting_brokers' => ['required', 'boolean'],
            'broker_pricing_model' => ['required', Rule::enum(BrokerPricingModel::class)],
            'default_commission_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'max_markup_percent' => ['required', 'numeric', 'min:0', "max:{$platformCap}"],
            'min_order_value' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
        ];
    }
}
