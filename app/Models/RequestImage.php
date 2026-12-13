<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * One photo of the product a customer is asking for.
 *
 * @property int $id
 * @property int $sourcing_request_id
 * @property string $disk
 * @property string $path
 * @property string $thumbnail_path
 * @property int $position
 */
#[Fillable(['sourcing_request_id', 'disk', 'path', 'thumbnail_path', 'position'])]
class RequestImage extends Model
{
    public const UPDATED_AT = null;

    /** @return BelongsTo<SourcingRequest, $this> */
    public function sourcingRequest(): BelongsTo
    {
        return $this->belongsTo(SourcingRequest::class);
    }

    public function url(): string
    {
        return Storage::disk($this->disk)->url($this->path);
    }

    public function thumbnailUrl(): string
    {
        return Storage::disk($this->disk)->url($this->thumbnail_path);
    }
}
