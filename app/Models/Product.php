<?php

namespace App\Models;

use App\Enums\ProductStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $seller_id
 * @property string $name
 * @property string|null $description
 * @property string $price
 * @property ProductStatus $status
 * @property string|null $moderation_note
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 */
#[Fillable(['name', 'description', 'price', 'status', 'moderation_note', 'reviewed_by', 'reviewed_at'])]
class Product extends Model
{
    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'status' => ProductStatus::class,
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
