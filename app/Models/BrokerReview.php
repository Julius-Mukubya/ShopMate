<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * What a customer thought of buying from a broker, tied to the delivered order.
 *
 * @property int $id
 * @property int $broker_id
 * @property int $user_id
 * @property int $order_id
 * @property int $rating
 * @property string|null $comment
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['broker_id', 'user_id', 'order_id', 'rating', 'comment'])]
class BrokerReview extends Model
{
    protected function casts(): array
    {
        return ['rating' => 'integer'];
    }

    /** @return BelongsTo<User, $this> */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function broker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'broker_id');
    }
}
