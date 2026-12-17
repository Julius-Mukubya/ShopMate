<?php

namespace App\Models;

use App\Exceptions\ProtectedRecordException;
use App\Models\Concerns\AppendOnly;
use App\Models\Concerns\HasReference;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** Money received from, or set off against, a supplier for commission. Written once. */
#[Fillable(['supplier_id', 'amount', 'method', 'external_reference', 'note', 'recorded_by'])]
class CommissionPayment extends Model
{
    use AppendOnly;
    use HasReference;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        static::deleting(function (): void {
            throw new ProtectedRecordException('Commission records are financial records and are never deleted.');
        });
    }

    public function referenceType(): string
    {
        return 'commission_payment';
    }
}
