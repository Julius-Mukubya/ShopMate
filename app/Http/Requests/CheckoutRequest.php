<?php

namespace App\Http\Requests;

use App\Location\DeliveryLocation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Delivery details saved on the account count when the form omits them.
     */
    protected function prepareForValidation(): void
    {
        $user = $this->user();

        if ($user === null) {
            return;
        }

        $this->merge([
            'shipping_address' => $this->input('shipping_address') ?: $user->shipping_address,
            'shipping_city' => $this->input('shipping_city') ?: $user->shipping_city,
            'shipping_phone' => $this->input('shipping_phone') ?: $user->phone,
        ]);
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
            'cart_item_id' => ['nullable', 'integer'],
            // Chosen by the checkout page; the same key always returns the same order.
            'idempotency_key' => ['nullable', 'string', 'min:16', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'product_variant_id' => ['nullable', 'integer'],
            // Omitted: cash on delivery while online payment is off.
            'payment_method' => ['nullable', 'string', 'in:cod,online'],
            // Required unless the order says where it goes some other way (see withValidator).
            'shipping_address' => ['nullable', 'string', 'max:255'],
            'shipping_city' => ['nullable', 'string', 'max:100'],
            // 9 to 15 digits, optionally written with +, spaces, dashes or brackets.
            'shipping_phone' => ['required', 'string', 'max:50', 'regex:/^\\+?(?:[\\s()-]*\\d){9,15}[\\s()-]*$/'],
            // Where this order goes, as confirmed at checkout (device position or a chosen district). Optional.
            ...DeliveryLocation::rules(),
        ];
    }

    /** A typed address is needed only when no position was confirmed and no directions were written. */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (DeliveryLocation::standsInForAddress($this->all())) {
                return;
            }

            foreach (['shipping_address' => 'Enter the delivery address, or use your current location.', 'shipping_city' => 'Enter the town or city, or use your current location.'] as $field => $message) {
                if (trim((string) $this->input($field)) === '') {
                    $validator->errors()->add($field, $message);
                }
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'shipping_address.required' => 'Enter the delivery address.',
            'shipping_city.required' => 'Enter the town or city.',
            'shipping_phone.required' => 'Enter a phone number for delivery.',
            'shipping_phone.regex' => 'Enter a valid phone number, for example +256 700 000000.',
        ];
    }
}
