<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A message to a group of users.
 *
 * @property int $id
 * @property string $title
 * @property string $body
 * @property string $audience
 * @property string $status
 * @property CarbonInterface|null $published_at
 * @property int $recipients_count
 * @property int|null $created_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['title', 'body', 'audience', 'status', 'published_at', 'recipients_count', 'created_by'])]
class Announcement extends Model
{
    protected function casts(): array
    {
        return [
            'published_at' => 'datetime',
            'recipients_count' => 'integer',
        ];
    }
}
