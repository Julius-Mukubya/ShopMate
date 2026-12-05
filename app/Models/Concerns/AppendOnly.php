<?php

namespace App\Models\Concerns;

use App\Exceptions\ProtectedRecordException;

/**
 * History rows are written once and never changed. Corrections are new
 * rows (a reversing ledger entry, a later event), never edits.
 */
trait AppendOnly
{
    protected static function bootAppendOnly(): void
    {
        static::updating(function (): void {
            throw new ProtectedRecordException('This record is part of Aire’s history and can’t be changed. Add a new entry instead.');
        });
    }
}
