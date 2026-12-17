<?php

namespace App\Models;

use App\Exceptions\ProtectedRecordException;
use App\Models\Concerns\AppendOnly;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Which debt a commission payment paid. Written once. */
#[Fillable(['commission_payment_id', 'commission_receivable_id', 'amount'])]
class CommissionAllocation extends Model
{
    use AppendOnly;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        static::deleting(function (): void {
            throw new ProtectedRecordException('Commission records are financial records and are never deleted.');
        });
    }
}
