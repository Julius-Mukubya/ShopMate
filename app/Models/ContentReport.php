<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Something a user reported for moderators.
 *
 * @property int $id
 * @property int|null $reporter_id
 * @property string $subject_type
 * @property int $subject_id
 * @property string $reason
 * @property string|null $details
 * @property string $status
 * @property int|null $resolved_by
 * @property CarbonInterface|null $resolved_at
 * @property string|null $resolution_note
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['reporter_id', 'subject_type', 'subject_id', 'reason', 'details', 'status', 'resolved_by', 'resolved_at', 'resolution_note'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class ContentReport extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'resolved_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }
}
