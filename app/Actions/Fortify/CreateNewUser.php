<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use App\Support\UgandanPhone;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        // One phone number belongs to one account, whatever way it was typed.
        $input['phone'] = UgandanPhone::normalize($input['phone'] ?? null) ?? '';

        Validator::make($input, [
            ...$this->profileRules(),
            'phone' => ['required', 'string', Rule::unique(User::class, 'mobile_number')],
            // No "confirm password" box: the field has a show/hide eye instead.
            'password' => array_values(array_filter($this->passwordRules(), fn ($rule) => $rule !== 'confirmed')),
        ], [
            'phone.required' => 'Enter a Ugandan mobile number, e.g. 772 123 456.',
            'phone.unique' => 'This number already belongs to another account.',
        ])->validate();

        $user = User::create([
            'name' => $input['name'],
            'email' => $input['email'],
            'password' => $input['password'],
            // Also the delivery contact until the shopper changes it.
            'phone' => $input['phone'],
        ]);
        // Set apart from create(): not mass assignable.
        $user->forceFill(['mobile_number' => $input['phone']])->save();

        return $user;
    }
}
