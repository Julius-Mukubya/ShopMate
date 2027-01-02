<?php

namespace App\Listeners;

use App\Models\User;
use App\Services\AuthEventRecorder;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Events\Dispatcher;
use Laravel\Fortify\Events\RecoveryCodeReplaced;
use Laravel\Fortify\Events\TwoFactorAuthenticationDisabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationEnabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;

/** Turns the framework's sign-in events into security records. */
class RecordAuthEvents
{
    public function __construct(private readonly AuthEventRecorder $recorder) {}

    public function subscribe(Dispatcher $events): void
    {
        $events->listen(Login::class, fn (Login $e) => $this->recorder->record('signed_in', $this->id($e->user)));
        $events->listen(Failed::class, fn (Failed $e) => $this->recorder->record('sign_in_failed', $this->id($e->user)));
        $events->listen(Lockout::class, fn () => $this->recorder->record('sign_in_locked'));
        $events->listen(PasswordReset::class, fn (PasswordReset $e) => $this->recorder->record('password_reset', $this->id($e->user), 'password'));
        $events->listen(TwoFactorAuthenticationFailed::class, fn (TwoFactorAuthenticationFailed $e) => $this->recorder->record('two_factor_failed', $this->id($e->user), 'two_factor'));
        $events->listen(TwoFactorAuthenticationEnabled::class, fn (TwoFactorAuthenticationEnabled $e) => $this->recorder->record('two_factor_enabled', $this->id($e->user)));
        $events->listen(TwoFactorAuthenticationDisabled::class, fn (TwoFactorAuthenticationDisabled $e) => $this->recorder->record('two_factor_disabled', $this->id($e->user)));
        $events->listen(RecoveryCodeReplaced::class, fn (RecoveryCodeReplaced $e) => $this->recorder->record('recovery_code_used', $this->id($e->user), 'two_factor'));
    }

    private function id(mixed $user): ?int
    {
        return $user instanceof User ? $user->id : null;
    }
}
