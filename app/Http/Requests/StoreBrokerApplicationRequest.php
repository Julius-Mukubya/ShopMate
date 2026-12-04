<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Foundation\Http\FormRequest;

class StoreBrokerApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        // Only brokers an Aire administrator has approved may ask a supplier
        // to let them resell. Customers become brokers first.
        return $user instanceof User && BusinessAccess::partnershipBlock($user) === null;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'seller_id' => ['required', 'integer', 'exists:users,id'],
            'pitch_note' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
