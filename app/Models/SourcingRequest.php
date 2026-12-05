<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $buyer_id
 * @property string $title
 * @property string $category
 * @property string|null $description
 * @property int $quantity
 * @property string $budget_min
 * @property string $budget_max
 * @property string $status
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'buyer_id',
    'title',
    'category',
    'description',
    'quantity',
    'budget_min',
    'budget_max',
    'status',
])]
class SourcingRequest extends Model
{
    use HasReference;

    public function referenceType(): string
    {
        return 'sourcing_request';
    }

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'budget_min' => 'decimal:2',
            'budget_max' => 'decimal:2',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** @return HasMany<RequestOffer, $this> */
    public function offers(): HasMany
    {
        return $this->hasMany(RequestOffer::class);
    }
}
