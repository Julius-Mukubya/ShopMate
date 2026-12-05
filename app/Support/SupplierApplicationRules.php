<?php

namespace App\Support;

use App\Models\SupplierApplication;
use Closure;
use Illuminate\Validation\Rule;

/**
 * What each step of the supplier application asks, and what makes an answer
 * acceptable. Used when a step is saved and again when the whole application
 * is sent, so the two can never disagree.
 */
class SupplierApplicationRules
{
    public const OPERATION_TYPES = ['physical_shop', 'online', 'home_based', 'warehouse'];

    public const RELATIONSHIPS = ['owner', 'partner', 'manager', 'representative'];

    public const ID_TYPES = ['national_id', 'passport', 'driving_permit'];

    /** Where customers or couriers collect goods, so a street and pin are needed. */
    public static function needsPremises(?string $operationType): bool
    {
        return in_array($operationType, ['physical_shop', 'warehouse'], true);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public static function step(int $step, ?string $operationType = null): array
    {
        return match ($step) {
            1 => self::business(),
            2 => self::location($operationType),
            3 => self::identity(),
            default => [],
        };
    }

    /**
     * Every step's rules together, for checking a finished application.
     *
     * @return array<string, array<int, mixed>>
     */
    public static function all(?string $operationType): array
    {
        return self::business() + self::location($operationType) + self::identity();
    }

    /** @return array<string, array<int, mixed>> */
    private static function business(): array
    {
        return [
            'shop_name' => ['required', 'string', 'max:120'],
            'business_phone' => ['required', 'string', self::ugandanPhone()],
            'category' => ['required', Rule::in(array_keys((array) config('catalog.categories')))],
            'operation_type' => ['required', Rule::in(self::OPERATION_TYPES)],
            'description' => ['nullable', 'string', 'max:1000'],
            'business_email' => ['nullable', 'email:rfc', 'max:255'],
            'social_links' => ['nullable', 'array'],
            'social_links.facebook' => ['nullable', 'string', 'max:150'],
            'social_links.instagram' => ['nullable', 'string', 'max:150'],
            'social_links.tiktok' => ['nullable', 'string', 'max:150'],
            'social_links.website' => ['nullable', 'string', 'max:150'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    private static function location(?string $operationType): array
    {
        $premises = self::needsPremises($operationType);

        return [
            'district' => ['required', 'string', 'max:100'],
            'town' => ['required', 'string', 'max:100'],
            'street' => [$premises ? 'required' : 'nullable', 'string', 'max:150'],
            'address' => [$premises ? 'required' : 'nullable', 'string', 'max:255'],
            // The pin is optional and can be set without GPS (a pasted map link
            // or coordinates); the street and address are what must be given.
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-1.6,4.4'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:29.5,35.1'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    private static function identity(): array
    {
        return [
            'legal_name' => ['required', 'string', 'min:3', 'max:150'],
            'date_of_birth' => ['required', 'date', 'before_or_equal:'.now()->subYears(18)->toDateString()],
            'nationality' => ['required', 'string', 'max:60'],
            'relationship' => ['required', Rule::in(self::RELATIONSHIPS)],
            'id_type' => ['required', Rule::in(self::ID_TYPES)],
            'id_number' => ['required', 'string', 'regex:/^[A-Za-z0-9][A-Za-z0-9 \-]{3,38}[A-Za-z0-9]$/'],
            'is_registered' => ['required', 'boolean'],
            'registered_name' => ['required_if:is_registered,true', 'nullable', 'string', 'max:150'],
            'registration_number' => ['required_if:is_registered,true', 'nullable', 'string', 'max:60'],
            'tin' => ['nullable', 'string', 'regex:/^[A-Za-z0-9]{6,15}$/'],
            'licences' => ['nullable', 'string', 'max:500'],
        ];
    }

    private static function ugandanPhone(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (UgandanPhone::normalize(is_string($value) ? $value : null) === null) {
                $fail('Enter a Ugandan mobile number, like 0772 123 456.');
            }
        };
    }

    /** @return array<string, string> */
    public static function messages(): array
    {
        return [
            'date_of_birth.before_or_equal' => 'You must be at least 18 to sell on Aire.',
            'id_number.regex' => 'Check the ID number. Use only letters and numbers.',
            'tin.regex' => 'Check the TIN. It is letters and numbers only, 6 to 15 characters.',
            'latitude.between' => 'That pin is outside Uganda. Check the map link or coordinates.',
            'longitude.between' => 'That pin is outside Uganda. Check the map link or coordinates.',
            'street.required' => 'Enter the street.',
            'address.required' => 'Enter the business address.',
            'registered_name.required_if' => 'Enter the name the business is registered under.',
            'registration_number.required_if' => 'Enter the registration number.',
        ];
    }

    /**
     * The saved answers of an application, as the rules see them.
     *
     * @return array<string, mixed>
     */
    public static function answers(SupplierApplication $application): array
    {
        return [
            ...$application->only([
                'shop_name', 'business_phone', 'category', 'operation_type', 'description', 'business_email', 'social_links',
                'district', 'town', 'street', 'address', 'latitude', 'longitude',
                'legal_name', 'nationality', 'relationship', 'id_type', 'id_number', 'is_registered',
                'registered_name', 'registration_number', 'tin', 'licences',
            ]),
            'date_of_birth' => $application->date_of_birth?->toDateString(),
        ];
    }
}
