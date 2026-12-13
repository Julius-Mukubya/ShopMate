<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $product_id
 * @property string $disk
 * @property string $path
 * @property string $thumbnail_path
 * @property int $position
 * @property bool $is_primary
 */
#[Fillable(['product_id', 'disk', 'path', 'thumbnail_path', 'position', 'is_primary'])]
class ProductImage extends Model
{
    protected function casts(): array
    {
        return ['is_primary' => 'boolean', 'position' => 'integer'];
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** Whether the file is kept off the public web and served only to the people involved. */
    public function isPrivate(): bool
    {
        return $this->disk === config('catalog.images.private_disk');
    }

    public function url(): string
    {
        return $this->isPrivate() ? route('media.product-image', $this) : Storage::disk($this->disk)->url($this->path);
    }

    public function thumbnailUrl(): string
    {
        return $this->isPrivate() ? route('media.product-image', [$this, 'size' => 'thumb']) : Storage::disk($this->disk)->url($this->thumbnail_path);
    }
}
