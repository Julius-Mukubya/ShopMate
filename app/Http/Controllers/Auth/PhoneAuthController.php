<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\PhoneCodeService;
use App\Support\AuthPage;
use App\Support\UgandanPhone;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * Sign in, or create an account, with a Ugandan mobile number and a
 * six-digit code sent by SMS.
 */
class PhoneAuthController extends Controller
{
    public function __construct(private readonly PhoneCodeService $codes)
    {
        // Switched off for now; see PHONE_SIGN_IN in config/sms.php.
        abort_unless(AuthPage::phoneEnabled(), 404);
    }

    public function sendCode(Request $request): RedirectResponse
    {
        $request->validate(['purpose' => ['required', 'in:login,register']]);
        $phone = $this->phone($request);
        $exists = User::query()->where('mobile_number', $phone)->exists();

        if ($request->input('purpose') === 'login' && ! $exists) {
            throw ValidationException::withMessages([
                'phone' => 'There is no account with this number yet. Create an account instead.',
            ]);
        }

        if ($request->input('purpose') === 'register' && $exists) {
            throw ValidationException::withMessages([
                'phone' => 'This number already has an account. Sign in instead.',
            ]);
        }

        $this->codes->send($phone, $request->input('purpose'));

        return back()->with('status', 'code-sent');
    }

    public function login(Request $request): RedirectResponse
    {
        $request->validate(['code' => ['required', 'digits:6']]);
        $phone = $this->phone($request);
        $this->codes->verify($phone, 'login', (string) $request->input('code'));

        $user = User::query()->where('mobile_number', $phone)->firstOrFail();
        Auth::login($user, $request->boolean('remember', true));
        $request->session()->regenerate();

        return redirect()->intended(config('fortify.home'));
    }

    public function register(Request $request): RedirectResponse
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', Password::default()],
            'code' => ['required', 'digits:6'],
        ]);
        $phone = $this->phone($request);

        if (User::query()->where('mobile_number', $phone)->exists()) {
            throw ValidationException::withMessages(['phone' => 'This number already has an account. Sign in instead.']);
        }

        $this->codes->verify($phone, 'register', (string) $request->input('code'));

        $user = User::query()->create([
            'name' => $request->input('name'),
            'password' => $request->input('password'),
            // Also the delivery contact until the shopper changes it.
            'phone' => $phone,
        ]);
        // Set apart from create(): not mass assignable.
        $user->forceFill(['mobile_number' => $phone, 'mobile_verified_at' => now()])->save();

        event(new Registered($user));
        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(config('fortify.home'));
    }

    private function phone(Request $request): string
    {
        $phone = UgandanPhone::normalize($request->string('phone')->toString());

        if ($phone === null) {
            throw ValidationException::withMessages([
                'phone' => 'Enter a Ugandan mobile number, e.g. 772 123 456.',
            ]);
        }

        return $phone;
    }
}
