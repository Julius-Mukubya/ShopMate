<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\UgandanPhone;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * An account's phone number: asked for once, from people who have none, and
 * never shared with another account. Once set it is changed only by a
 * superadmin from the Admin Centre, like the email address.
 */
class PhoneNumberController extends Controller
{
    private function account(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    public function edit(Request $request): Response|RedirectResponse
    {
        if ($this->account($request)->mobile_number !== null) {
            return redirect()->intended(config('fortify.home'));
        }

        return Inertia::render('auth/phone');
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $this->account($request);

        abort_if($user->mobile_number !== null, 403, 'Your phone number is already set. Contact support to change it.');

        $phone = UgandanPhone::normalize($request->string('phone')->toString());

        if ($phone === null) {
            throw ValidationException::withMessages(['phone' => 'Enter a Ugandan mobile number, e.g. 772 123 456.']);
        }

        $taken = ValidationException::withMessages(['phone' => 'This number already belongs to another account.']);

        if (User::query()->where('mobile_number', $phone)->exists()) {
            throw $taken;
        }

        try {
            // Set apart from fill(): not mass assignable. It also becomes the delivery contact if there is none.
            $user->forceFill(['mobile_number' => $phone, 'phone' => $user->getAttribute('phone') ?: $phone])->save();
        } catch (UniqueConstraintViolationException) {
            throw $taken;
        }

        return redirect()->intended(config('fortify.home'))->with('success', 'Phone number saved.');
    }
}
