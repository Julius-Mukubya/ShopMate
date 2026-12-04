<?php

namespace App\Models\Concerns;

use App\Services\RecordRetention;

/**
 * Asks RecordRetention before the row is removed. This runs for delete(),
 * deleteQuietly() and destroy() alike, because they all end here, and it
 * runs after any `deleting` listener. Pair it with
 * #[UseEloquentBuilder(ProtectedBuilder::class)] so bulk deletes are refused.
 */
trait ProtectsHistory
{
    protected function performDeleteOnModel(): void
    {
        RecordRetention::ensureDeletable($this);

        $this->setKeysForSaveQuery($this->newModelQuery())->toBase()->delete();

        $this->exists = false;
    }
}
