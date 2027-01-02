<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One security event on an account (sign-in, failure, Google link, password
 * change, two-factor). Old rows are removed by `model:prune`.
 *
 * @property int $id
 * @property int|null $user_id
 * @property string $event
 * @property string|null $method
 * @property string|null $ip
 * @property string|null $user_agent
 * @property array<string, mixed>|null $details
 * @property Carbon|null $created_at
 */
#[Fillable(['user_id', 'event', 'method', 'ip', 'user_agent', 'details'])]
class AuthEvent extends Model
{
    use Prunable;

    public const UPDATED_AT = null;

    /** How many days the events are kept. */
    public const KEEP_DAYS = 365;

    /** Plain words for the Admin Centre. */
    public const LABELS = [
        'signed_in' => 'Signed in',
        'sign_in_failed' => 'Failed sign-in',
        'sign_in_locked' => 'Sign-in blocked after too many tries',
        'password_reset' => 'Password reset',
        'password_changed' => 'Password changed',
        'google_linked' => 'Connected a Google account',
        'google_link_failed' => 'Wrong password while connecting Google',
        'google_confirmed' => 'Confirmed identity with Google',
        'two_factor_failed' => 'Wrong two-factor code',
        'two_factor_enabled' => 'Turned on two-factor',
        'two_factor_disabled' => 'Turned off two-factor',
        'recovery_code_used' => 'Used a recovery code',
    ];

    protected function casts(): array
    {
        return ['details' => 'array', 'created_at' => 'datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return Builder<static> */
    public function prunable(): Builder
    {
        return static::query()->where('created_at', '<', now()->subDays(self::KEEP_DAYS));
    }
}
