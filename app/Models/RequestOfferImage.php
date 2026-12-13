<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * A photo a trader attached to a sourced offer. Seen only by the customer, the trader and staff.
 *
 * @property int $id
 * @property int $request_offer_id
 * @property string $disk
 * @property string $path
 * @property string $thumbnail_path
 * @property int $position
 */
#[Fillable(['request_offer_id', 'disk', 'path', 'thumbnail_path', 'position'])]
class RequestOfferImage extends Model
{
    public const UPDATED_AT = null;

    /** @return BelongsTo<RequestOffer, $this> */
    public function offer(): BelongsTo
    {
        return $this->belongsTo(RequestOffer::class, 'request_offer_id');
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
