<?php

namespace App\Http\Requests;

use App\Enums\BrokerPricingModel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewBrokerApplicationRequest extends FormRequest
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
        return [
            'pricing_model' => ['nullable', Rule::in([BrokerPricingModel::Markup->value])],
            'max_markup_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
