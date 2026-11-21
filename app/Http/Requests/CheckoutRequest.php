<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'broker_listing_id' => ['nullable', 'integer', 'exists:broker_listings,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'shipping_address' => ['nullable', 'string', 'max:255'],
            'shipping_city' => ['nullable', 'string', 'max:100'],
            'shipping_phone' => ['nullable', 'string', 'max:50'],
        ];
    }
}
