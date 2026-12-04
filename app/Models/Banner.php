<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A homepage banner managed by staff.
 *
 * @property int $id
 * @property string $title
 * @property string|null $subtitle
 * @property string|null $image_path
 * @property string|null $link_url
 * @property string $placement
 * @property int $position
 * @property bool $is_active
 * @property CarbonInterface|null $starts_on
 * @property CarbonInterface|null $ends_on
 * @property int|null $created_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['title', 'subtitle', 'image_path', 'link_url', 'placement', 'position', 'is_active', 'starts_on', 'ends_on', 'created_by'])]
class Banner extends Model
{
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'position' => 'integer',
            'starts_on' => 'date',
            'ends_on' => 'date',
        ];
    }
}
