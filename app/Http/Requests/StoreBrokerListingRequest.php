<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBrokerListingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canBroker() === true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'product_id' => ['required', 'integer', 'exists:products,id'],
            // Not needed for a commission product: the supplier sets the terms.
            'markup_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ];
    }
}
