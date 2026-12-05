<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A photo or PDF an applicant sent as proof. The file lives on a private
 * disk; only SupplierDocumentController hands it out.
 *
 * @property int $id
 * @property int $supplier_application_id
 * @property string $type
 * @property string $disk
 * @property string $path
 * @property string $original_name
 * @property string $mime
 * @property int $size
 */
#[Fillable(['supplier_application_id', 'type', 'disk', 'path', 'original_name', 'mime', 'size'])]
class SupplierApplicationDocument extends Model
{
    /** @return BelongsTo<SupplierApplication, $this> */
    public function application(): BelongsTo
    {
        return $this->belongsTo(SupplierApplication::class, 'supplier_application_id');
    }

    public function isImage(): bool
    {
        return str_starts_with($this->mime, 'image/');
    }
}
