<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SaveRequestOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array{unit_price: float, delivery_estimate: string, notes: string|null} */
    public function offerData(): array
    {
        $notes = $this->string('notes')->trim()->toString();

        return [
            'unit_price' => $this->float('unit_price'),
            'delivery_estimate' => $this->string('delivery_estimate')->toString(),
            'notes' => $notes === '' ? null : $notes,
        ];
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'unit_price' => ['required', 'numeric', 'min:0.01', 'max:999999999'],
            'delivery_estimate' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1500'],
        ];
    }
}
