<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuthEventRecorder;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Socialite\Contracts\User as SocialiteUser;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\AbstractProvider;
use Laravel\Socialite\Two\InvalidStateException;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirect;
use Throwable;

/**
 * "Continue with Google". Off until GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET are set (see config/services.php).
 *
 * Rules: Google must say the email is verified; a new person becomes an
 * ordinary customer and never anything else; an existing Aire account is
 * never linked on the strength of an email address alone, its owner proves
 * it with the account password first; suspended and closed accounts stay
 * out; two-factor sign-in still applies; roles are never changed here.
 */
class GoogleAuthController extends Controller
{
    /** Where a Google account waits, in the session, while its owner confirms the password. */
    private const PENDING = 'google.pending';

    /** Set while a signed-in Google account confirms its identity instead of typing a password. */
    private const CONFIRM = 'google.confirm';

    /** Whether the person asked to stay signed in on this device. */
    private const REMEMBER = 'google.remember';

    /** Minutes the password confirmation stays open. */
    private const PENDING_MINUTES = 10;

    public static function enabled(): bool
    {
        return filled(config('services.google.client_id')) && filled(config('services.google.client_secret'));
    }

    public function redirect(Request $request): SymfonyRedirect|RedirectResponse
    {
        abort_unless(self::enabled(), 404);

        // Staying signed in is the person's choice, as it is for email sign-in.
        $request->session()->put(self::REMEMBER, $request->boolean('remember', true));

        return Socialite::driver('google')->redirect();
    }

    /** A signed-in Google account proves it is them again, in place of typing a password they never set. */
    public function confirm(Request $request): SymfonyRedirect|RedirectResponse
    {
        abort_unless(self::enabled(), 404);
        abort_if($request->user()?->google_id === null, 403);

        $request->session()->put(self::CONFIRM, $request->user()->getAuthIdentifier());

        $driver = Socialite::driver('google');

        // Make them pick the account, so an open Google session cannot confirm silently.
        return ($driver instanceof AbstractProvider ? $driver->with(['prompt' => 'select_account']) : $driver)->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        abort_unless(self::enabled(), 404);

        if ($request->user() !== null) {
            return $request->session()->has(self::CONFIRM)
                ? $this->finishConfirm($request)
                : redirect()->to(config('fortify.home'));
        }

        // The person pressed Cancel or refused access on Google's page.
        if ($request->filled('error')) {
            return $this->back('Google sign-in was cancelled. You can try again or use another way to sign in.');
        }

        try {
            $google = Socialite::driver('google')->user();
        } catch (InvalidStateException) {
            return $this->back('That Google sign-in took too long or was not started here. Please try again.');
        } catch (Throwable $e) {
            // Class name only: never the response, which can hold tokens.
            Log::warning('Google sign-in failed', ['exception' => $e::class]);

            return $this->back('Google sign-in did not work. Please try again.');
        }

        $email = Str::lower(trim((string) $google->getEmail()));

        if ($email === '' || ! $this->emailVerified($google)) {
            return $this->back('Google has not verified the email address of that account, so we cannot use it. Verify it with Google or sign in another way.');
        }

        $user = User::query()->where('google_id', $google->getId())->first();

        if ($user === null) {
            $existing = User::query()->where('email', $email)->first();

            if ($existing === null) {
                return $this->signIn($this->register($google, $email));
            }

            if ($existing->google_id !== null) {
                return $this->back('That email address is already connected to a different Google account.');
            }

            // An Aire account already uses this email: its owner must prove it.
            $request->session()->put(self::PENDING, [
                'google_id' => (string) $google->getId(),
                'user_id' => $existing->id,
                'email' => $email,
                'expires' => now()->addMinutes(self::PENDING_MINUTES)->getTimestamp(),
            ]);

            return to_route('auth.google.link');
        }

        return $this->signIn($user);
    }

    private function finishConfirm(Request $request): RedirectResponse
    {
        $user = $request->user();
        $expected = $request->session()->pull(self::CONFIRM);
        $fail = fn (string $message): RedirectResponse => to_route('password.confirm')->withErrors(['password' => $message]);

        if ($user === null || $expected !== $user->getAuthIdentifier() || $request->filled('error')) {
            return $fail('Google confirmation was cancelled. Try again.');
        }

        try {
            $google = Socialite::driver('google')->user();
        } catch (Throwable $e) {
            Log::warning('Google confirmation failed', ['exception' => $e::class]);

            return $fail('Google confirmation did not work. Try again.');
        }

        if ((string) $google->getId() !== (string) $user->google_id || ! $this->emailVerified($google)) {
            return $fail('That is not the Google account connected to this Aire account.');
        }

        // The same marker Laravel sets when a password is confirmed.
        $request->session()->put('auth.password_confirmed_at', time());
        app(AuthEventRecorder::class)->record('google_confirmed', $user, 'google');

        return redirect()->intended(config('fortify.home'));
    }

    /** Asks the owner of an existing account for its password before Google is connected to it. */
    public function confirmLinkPage(Request $request): Response|RedirectResponse
    {
        $pending = $this->pending($request);

        if ($pending === null) {
            return $this->back('That Google sign-in has expired. Please start again.');
        }

        return Inertia::render('auth/google-link', ['email' => $pending['email']]);
    }

    public function confirmLink(Request $request): RedirectResponse
    {
        $pending = $this->pending($request);

        if ($pending === null) {
            return $this->back('That Google sign-in has expired. Please start again.');
        }

        $request->validate(['password' => ['required', 'string']]);

        $key = 'google-link:'.$pending['user_id'].'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages([
                'password' => 'Too many attempts. Try again in '.RateLimiter::availableIn($key).' seconds.',
            ]);
        }

        $user = User::query()->whereKey($pending['user_id'])->first();

        if ($user === null || ! Hash::check((string) $request->input('password'), $user->password)) {
            RateLimiter::hit($key, 60);
            app(AuthEventRecorder::class)->record('google_link_failed', $pending['user_id'], 'google');

            throw ValidationException::withMessages(['password' => 'That password is not right.']);
        }

        RateLimiter::clear($key);

        // The Google id may have been taken while the page was open.
        if (User::query()->where('google_id', $pending['google_id'])->exists()) {
            return $this->back('That Google account is already connected to an Aire account.');
        }

        $request->session()->forget(self::PENDING);
        $user->forceFill(['google_id' => $pending['google_id']])->save();
        app(AuthEventRecorder::class)->record('google_linked', $user, 'google');

        return $this->signIn($user);
    }

    /** A new person: an ordinary customer, as if they had registered normally. */
    private function register(SocialiteUser $google, string $email): User
    {
        $user = User::query()->create([
            'name' => $google->getName() ?: Str::before($email, '@'),
            'email' => $email,
            // Never used: they sign in with Google, or reset it later.
            'password' => Str::password(32),
        ]);
        $user->forceFill([
            'role' => UserRole::Customer,
            'google_id' => (string) $google->getId(),
            'email_verified_at' => now(),
        ])->save();
        event(new Registered($user));

        return $user;
    }

    private function signIn(User $user): RedirectResponse
    {
        if ($user->isClosed()) {
            return $this->back('This account is closed.');
        }

        if ($user->isSuspended()) {
            return $this->back('This account is suspended. Contact support@ugaire.com if you think this is a mistake.');
        }

        $request = request();
        $remember = (bool) $request->session()->pull(self::REMEMBER, true);

        // Two-factor sign-in still applies, exactly as for a password.
        if ($user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->put(['login.id' => $user->getKey(), 'login.remember' => $remember]);

            return to_route('two-factor.login');
        }

        $request->attributes->set('auth.method', 'google');
        Auth::login($user, $remember);
        $request->session()->regenerate();

        return redirect()->intended(config('fortify.home'));
    }

    /**
     * The pending link, or null when there is none or it ran out.
     *
     * @return array{google_id: string, user_id: int, email: string, expires: int}|null
     */
    private function pending(Request $request): ?array
    {
        $pending = $request->session()->get(self::PENDING);

        if (
            is_array($pending)
            && is_string($pending['google_id'] ?? null)
            && is_int($pending['user_id'] ?? null)
            && is_string($pending['email'] ?? null)
            && is_int($pending['expires'] ?? null)
            && $pending['expires'] >= now()->getTimestamp()
        ) {
            return [
                'google_id' => $pending['google_id'],
                'user_id' => $pending['user_id'],
                'email' => $pending['email'],
                'expires' => $pending['expires'],
            ];
        }

        $request->session()->forget(self::PENDING);

        return null;
    }

    /** Google says so in `email_verified`, for every account whose email it vouches for. */
    private function emailVerified(SocialiteUser $google): bool
    {
        $raw = method_exists($google, 'getRaw') ? $google->getRaw() : ($google->user ?? []);
        $verified = $raw['email_verified'] ?? $raw['verified_email'] ?? false;

        return $verified === true || $verified === 'true' || $verified === 1;
    }

    private function back(string $message): RedirectResponse
    {
        return to_route('login')->with('status', $message);
    }
}
