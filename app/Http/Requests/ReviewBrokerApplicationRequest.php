<?php

namespace App\Http\Requests;

use App\Enums\BrokerPricingModel;
use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewBrokerApplicationRequest extends FormRequest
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
        return [
            'pricing_model' => ['nullable', Rule::enum(BrokerPricingModel::class)],
            'commission_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'max_markup_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
