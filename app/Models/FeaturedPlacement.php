<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A product or shop featured in a slot.
 *
 * @property int $id
 * @property string $subject_type
 * @property int $subject_id
 * @property string $slot
 * @property int $position
 * @property CarbonInterface|null $starts_on
 * @property CarbonInterface|null $ends_on
 * @property int|null $created_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['subject_type', 'subject_id', 'slot', 'position', 'starts_on', 'ends_on', 'created_by'])]
class FeaturedPlacement extends Model
{
    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'starts_on' => 'date',
            'ends_on' => 'date',
        ];
    }
}
