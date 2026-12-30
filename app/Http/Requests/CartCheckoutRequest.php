<?php

namespace App\Http\Requests;

use App\Location\DeliveryLocation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class CartCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        return [
            // Chosen by the checkout page; the same key always gives the same payment.
            'idempotency_key' => ['nullable', 'string', 'min:16', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'delivery_option' => ['required', 'string', 'max:30'],
            'payment_method' => ['required', 'string', 'in:cod,flutterwave'],
            // Required unless the order says where it goes some other way (see withValidator).
            'shipping_address' => ['nullable', 'string', 'max:255'],
            'shipping_city' => ['nullable', 'string', 'max:100'],
            // 9 to 15 digits, optionally written with +, spaces, dashes or brackets.
            'shipping_phone' => ['required', 'string', 'max:50', 'regex:/^\\+?(?:[\\s()-]*\\d){9,15}[\\s()-]*$/'],
            // Where this order goes, as confirmed at checkout (device position or a chosen district). Optional.
            ...DeliveryLocation::rules(),
            'save_address' => ['nullable', 'boolean'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
        ];
    }

    /** A typed address is needed only when no position was confirmed and no directions were written. */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            // Saving a located delivery as an address needs words for it: a position alone is not an address book entry.
            if ($this->boolean('save_address') && $this->input('delivery_location_source') === 'gps' && trim((string) $this->input('delivery_note')) === ''
                && trim((string) $this->input('shipping_address')) === '') {
                $validator->errors()->add('delivery_note', 'Enter a nearby landmark to save this address.');
            }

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

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'shipping_address.required' => 'Enter the delivery address.',
            'shipping_city.required' => 'Enter the town or city.',
            'shipping_phone.required' => 'Enter a phone number for delivery.',
            'shipping_phone.regex' => 'Enter a valid phone number, for example +256 700 000000.',
            'delivery_option.required' => 'Choose how you want this delivered.',
            'payment_method.in' => 'Choose a payment method.',
        ];
    }
}
