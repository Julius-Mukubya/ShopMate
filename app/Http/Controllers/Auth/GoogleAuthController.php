<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirect;
use Throwable;

/**
 * "Continue with Google". Off until GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET are set (see config/services.php).
 */
class GoogleAuthController extends Controller
{
    public static function enabled(): bool
    {
        return filled(config('services.google.client_id')) && filled(config('services.google.client_secret'));
    }

    public function redirect(): SymfonyRedirect|RedirectResponse
    {
        abort_unless(self::enabled(), 404);

        return Socialite::driver('google')->redirect();
    }

    public function callback(): RedirectResponse
    {
        abort_unless(self::enabled(), 404);

        try {
            $google = Socialite::driver('google')->user();
        } catch (Throwable) {
            return to_route('login')->with('status', 'Google sign-in was cancelled or failed. Please try again.');
        }

        $email = $google->getEmail();
        // Known Google account, or an existing ShopMate account with the same email.
        $user = User::query()->where('google_id', $google->getId())->first()
            ?? ($email ? User::query()->where('email', $email)->first() : null);

        if ($user === null) {
            $user = User::query()->create([
                'name' => $google->getName() ?: Str::before((string) $email, '@'),
                'email' => $email,
                // Never used: they sign in with Google, or reset it later.
                'password' => Str::password(32),
            ]);
            $user->forceFill(['email_verified_at' => now()])->save();
            event(new Registered($user));
        }

        if ($user->google_id === null) {
            $user->forceFill(['google_id' => $google->getId()])->save();
        }

        Auth::login($user, true);
        session()->regenerate();

        return redirect()->intended(config('fortify.home'));
    }
}
