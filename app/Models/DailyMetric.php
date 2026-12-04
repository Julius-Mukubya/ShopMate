<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A derived daily figure, rebuilt from source tables.
 *
 * @property int $id
 * @property CarbonInterface $date
 * @property string $metric
 * @property string $dimension
 * @property string $value
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['date', 'metric', 'dimension', 'value'])]
class DailyMetric extends Model
{
    protected function casts(): array
    {
        return [
            'date' => 'date',
            'value' => 'decimal:2',
        ];
    }
}
