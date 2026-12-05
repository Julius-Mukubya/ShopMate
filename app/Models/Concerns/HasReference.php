<?php

namespace App\Models\Concerns;

use App\Services\ReferenceService;
use Illuminate\Database\Eloquent\Model;

/**
 * Gives a record its reference when it is created, through ReferenceService.
 * The model names its kind with referenceType(), and its column with
 * referenceColumn() when that is not `reference`. A value that is already set
 * is kept (and registered), never replaced.
 *
 * @mixin Model
 */
trait HasReference
{
    protected static function bootHasReference(): void
    {
        static::creating(function (self $model): void {
            $service = app(ReferenceService::class);
            $column = $model->referenceColumn();
            $current = $model->getAttribute($column);

            if (is_string($current) && $current !== '') {
                $service->claim($model->referenceType(), $current);

                return;
            }

            $model->setAttribute($column, $service->issue($model->referenceType()));
        });
    }

    /** The kind of record, a key of ReferenceService::PREFIXES. */
    abstract public function referenceType(): string;

    public function referenceColumn(): string
    {
        return 'reference';
    }
}
