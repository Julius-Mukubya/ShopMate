<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One line of an application's history. Never edited after it is written.
 *
 * @property int $id
 * @property int $supplier_application_id
 * @property int|null $actor_id
 * @property string $type
 * @property string|null $from_status
 * @property string|null $to_status
 * @property string|null $note
 * @property array<string, mixed>|null $meta
 * @property Carbon|null $created_at
 */
#[Fillable(['supplier_application_id', 'actor_id', 'type', 'from_status', 'to_status', 'note', 'meta'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class SupplierApplicationEvent extends Model
{
    use ProtectsHistory;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return ['meta' => 'array'];
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
