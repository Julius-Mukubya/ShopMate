<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\AppendOnly;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A staff check of one application document.
 *
 * @property int $id
 * @property int $supplier_application_document_id
 * @property int|null $reviewer_id
 * @property string $result
 * @property string|null $note
 * @property CarbonInterface|null $expires_on
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['supplier_application_document_id', 'reviewer_id', 'result', 'note', 'expires_on'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class DocumentReview extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'expires_on' => 'date',
        ];
    }

    /** @return BelongsTo<SupplierApplicationDocument, $this> */
    public function document(): BelongsTo
    {
        return $this->belongsTo(SupplierApplicationDocument::class, 'supplier_application_document_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }
}
