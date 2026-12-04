<?php

namespace App\Http\Requests;

use App\Models\SupplierApplication;
use App\Models\User;
use App\Support\SupplierApplicationRules;
use Illuminate\Foundation\Http\FormRequest;

class SupplierApplicationStepRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() instanceof User;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $step = (int) $this->route('step');

        // Where the business operates decides what step 2 must ask for.
        $operationType = $step === 2
            ? SupplierApplication::query()->where('user_id', $this->user()?->id)->where('kind', SupplierApplication::KIND_SUPPLIER)->latest('id')->value('operation_type')
            : null;

        $rules = SupplierApplicationRules::step($step, is_string($operationType) ? $operationType : null);

        if ($step === 1) {
            $rules['logo'] = ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.(int) config('catalog.images.max_kilobytes', 5120)];
            $rules['remove_logo'] = ['nullable', 'boolean'];
        }

        return $rules;
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return SupplierApplicationRules::messages();
    }
}
