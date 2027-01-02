<?php

namespace App\Services;

use App\Models\AuthEvent;
use App\Models\User;
use Illuminate\Support\Str;
use Throwable;

/**
 * Writes security events. It stores who, what, how, from which address and
 * browser, and never an email address, password, code or token. A failure to
 * write is swallowed: keeping a record must never stop someone signing in.
 */
class AuthEventRecorder
{
    /** Route name to the way the person signed in. */
    private const METHODS = [
        'login.store' => 'password',
        'register.store' => 'password',
        'two-factor.login.store' => 'two_factor',
        'passkey.login' => 'passkey',
        'auth.phone.login' => 'phone',
        'auth.phone.register' => 'phone',
        'password.update' => 'password',
    ];

    /** @param array<string, scalar|null> $details */
    public function record(string $event, User|int|null $user = null, ?string $method = null, array $details = []): void
    {
        try {
            $request = request();

            AuthEvent::query()->create([
                'user_id' => $user instanceof User ? $user->id : $user,
                'event' => $event,
                'method' => $method ?? $this->method(),
                'ip' => $request->ip(),
                'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
                'details' => $details === [] ? null : $details,
            ]);
        } catch (Throwable) {
            // Deliberately silent.
        }
    }

    private function method(): ?string
    {
        $request = request();
        $set = $request->attributes->get('auth.method');

        if (is_string($set)) {
            return $set;
        }

        $name = $request->route()?->getName();

        return is_string($name) ? (self::METHODS[$name] ?? null) : null;
    }
}
