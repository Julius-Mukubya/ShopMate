<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class GiftCard extends Model
{
    protected $fillable = [
        'code',
        'initial_balance',
        'remaining_balance',
        'issued_to_user_id',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function isRedeemable(): bool
    {
        if (! $this->is_active || $this->remaining_balance <= 0) {
            return false;
        }

        return $this->expires_at === null || Carbon::parse($this->expires_at)->isFuture();
    }
}
