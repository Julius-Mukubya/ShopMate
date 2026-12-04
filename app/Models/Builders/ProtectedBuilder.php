<?php

namespace App\Models\Builders;

use App\Exceptions\ProtectedRecordException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Query builder for records that order, money and audit history depend on.
 * Deleting many rows at once would skip the checks in RecordRetention, so it
 * is refused; delete one model at a time and it is checked.
 *
 * @template TModel of Model
 *
 * @extends Builder<TModel>
 */
class ProtectedBuilder extends Builder
{
    public const MESSAGE = 'These records are part of Aire’s order, payment or audit history and can’t be deleted in bulk.';

    /** @return never */
    public function delete()
    {
        throw new ProtectedRecordException(self::MESSAGE);
    }

    /** @return never */
    public function forceDelete()
    {
        throw new ProtectedRecordException(self::MESSAGE);
    }

    /** @return never */
    public function truncate()
    {
        throw new ProtectedRecordException(self::MESSAGE);
    }
}
