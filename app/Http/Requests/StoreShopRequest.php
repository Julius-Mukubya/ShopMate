<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreShopRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'business_name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'user_id' => ['prohibited'],
            'owner_id' => ['prohibited'],
            'shop_id' => ['prohibited'],
            'role' => ['prohibited'],
            'can_sell' => ['prohibited'],
            'can_broker' => ['prohibited'],
            'is_verified' => ['prohibited'],
            'is_accepting_brokers' => ['prohibited'],
            'broker_pricing_model' => ['prohibited'],
            'default_commission_rate' => ['prohibited'],
            'max_markup_percent' => ['prohibited'],
            'min_order_value' => ['prohibited'],
        ];
    }
}
