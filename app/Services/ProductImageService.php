<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductImage;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * All product photo handling goes through the configured filesystem disk, so
 * product management does not care whether files are local or in S3.
 *
 * Uploads are decoded and re-encoded: the stored file is always one we wrote,
 * with no camera location data or anything hidden in the original.
 */
class ProductImageService
{
    public function store(Product $product, UploadedFile $file): ProductImage
    {
        $source = $this->decode($file);

        $disk = (string) config('catalog.images.disk', 'public');
        $base = trim((string) config('catalog.images.directory', 'products'), '/')."/{$product->id}/".Str::random(32);
        $extension = function_exists('imagewebp') ? 'webp' : 'jpg';
        $path = "{$base}.{$extension}";
        $thumbnailPath = "{$base}-thumb.{$extension}";

        $full = $this->fit($source, (int) config('catalog.images.full_size', 1600));
        $thumbnail = $this->fit($source, (int) config('catalog.images.thumbnail_size', 480));

        Storage::disk($disk)->put($path, $this->encode($full, $extension), 'public');
        Storage::disk($disk)->put($thumbnailPath, $this->encode($thumbnail, $extension), 'public');

        $hasPrimary = $product->images()->where('is_primary', true)->exists();

        return $product->images()->create([
            'disk' => $disk,
            'path' => $path,
            'thumbnail_path' => $thumbnailPath,
            'position' => (int) $product->images()->max('position') + 1,
            'is_primary' => ! $hasPrimary,
        ]);
    }

    /**
     * A photo of a product a customer is asking for: re-encoded like every upload, with a thumbnail.
     * Returns what the request's image row needs.
     *
     * @return array{disk: string, path: string, thumbnail_path: string}
     */
    public function storeRequestPhoto(UploadedFile $file, int $requestId): array
    {
        $source = $this->decode($file);

        $disk = (string) config('catalog.images.disk', 'public');
        $base = 'requests/'.$requestId.'/'.Str::random(32);
        $extension = function_exists('imagewebp') ? 'webp' : 'jpg';

        Storage::disk($disk)->put("{$base}.{$extension}", $this->encode($this->fit($source, (int) config('catalog.images.full_size', 1600)), $extension), 'public');
        Storage::disk($disk)->put("{$base}-thumb.{$extension}", $this->encode($this->fit($source, (int) config('catalog.images.thumbnail_size', 480)), $extension), 'public');

        return ['disk' => $disk, 'path' => "{$base}.{$extension}", 'thumbnail_path' => "{$base}-thumb.{$extension}"];
    }

    /**
     * A photo on a sourced offer, stored apart from the customer's own photos so each kind is pruned on its own.
     *
     * @return array{disk: string, path: string, thumbnail_path: string}
     */
    public function storeOfferPhoto(UploadedFile $file, int $requestId): array
    {
        $source = $this->decode($file);

        $disk = (string) config('catalog.images.private_disk', 'local');
        $base = 'request-offers/'.$requestId.'/'.Str::random(32);
        $extension = function_exists('imagewebp') ? 'webp' : 'jpg';

        Storage::disk($disk)->put("{$base}.{$extension}", $this->encode($this->fit($source, (int) config('catalog.images.full_size', 1600)), $extension));
        Storage::disk($disk)->put("{$base}-thumb.{$extension}", $this->encode($this->fit($source, (int) config('catalog.images.thumbnail_size', 480)), $extension));

        return ['disk' => $disk, 'path' => "{$base}.{$extension}", 'thumbnail_path' => "{$base}-thumb.{$extension}"];
    }

    /** Removes a request photo's files, unless a product made from the offer still shows the same file. */
    public function deleteRequestPhoto(string $disk, string $path, string $thumbnailPath): void
    {
        if (ProductImage::query()->where('disk', $disk)->where('path', $path)->exists()) {
            return;
        }

        Storage::disk($disk)->delete([$path, $thumbnailPath]);
    }

    /**
     * A shop logo: re-encoded like product photos, at most $max pixels on its
     * longest side. Returns the stored path on the catalogue disk.
     */
    public function storeLogo(UploadedFile $file, int $sellerId, int $max = 320): string
    {
        $extension = function_exists('imagewebp') ? 'webp' : 'jpg';
        $path = "logos/{$sellerId}/".Str::random(32).".{$extension}";
        $image = $this->fit($this->decode($file), $max);

        Storage::disk((string) config('catalog.images.disk', 'public'))->put($path, $this->encode($image, $extension), 'public');

        return $path;
    }

    /**
     * A homepage picture: re-encoded like every upload, at most $max pixels on
     * its longest side, and keeping any transparency so it sits on the
     * banner's own background. Returns the stored path on the catalogue disk.
     */
    /** A banner picture, kept as large and as sharp as the page needs; a finished advertisement keeps its small lettering legible. */
    public function storeBanner(UploadedFile $file, int $max = 1600, string $directory = 'banners', int $quality = 90): string
    {
        $source = $this->decode($file);
        $scale = min(1, $max / max(imagesx($source), imagesy($source)));
        $width = max(1, (int) round(imagesx($source) * $scale));
        $height = max(1, (int) round(imagesy($source) * $scale));

        $canvas = imagecreatetruecolor($width, $height);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        imagefill($canvas, 0, 0, (int) imagecolorallocatealpha($canvas, 255, 255, 255, 127));
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $width, $height, imagesx($source), imagesy($source));

        $extension = function_exists('imagewebp') ? 'webp' : 'png';
        $path = "{$directory}/".Str::random(32).".{$extension}";

        ob_start();
        $extension === 'webp' ? imagewebp($canvas, null, $quality) : imagepng($canvas);
        Storage::disk((string) config('catalog.images.disk', 'public'))->put($path, (string) ob_get_clean(), 'public');

        return $path;
    }

    /** A copy of a saved photo for another product, with its own files. */
    public function copy(ProductImage $image, Product $to): ?ProductImage
    {
        $storage = Storage::disk($image->disk);

        if (! $storage->exists($image->path)) {
            return null;
        }

        $base = trim((string) config('catalog.images.directory', 'products'), '/')."/{$to->id}/".Str::random(32);
        $extension = pathinfo($image->path, PATHINFO_EXTENSION);
        $path = "{$base}.{$extension}";
        $thumbnailPath = "{$base}-thumb.{$extension}";

        $storage->copy($image->path, $path);
        $storage->exists($image->thumbnail_path)
            ? $storage->copy($image->thumbnail_path, $thumbnailPath)
            : $storage->copy($image->path, $thumbnailPath);

        return $to->images()->create([
            'disk' => $image->disk,
            'path' => $path,
            'thumbnail_path' => $thumbnailPath,
            'position' => $image->position,
            'is_primary' => $image->is_primary,
        ]);
    }

    public function delete(ProductImage $image): void
    {
        Storage::disk($image->disk)->delete([$image->path, $image->thumbnail_path]);
        $image->delete();

        if ($image->is_primary) {
            ProductImage::query()
                ->where('product_id', $image->product_id)
                ->orderBy('position')
                ->first()
                ?->update(['is_primary' => true]);
        }
    }

    public function makePrimary(Product $product, int $imageId): void
    {
        if (! $product->images()->whereKey($imageId)->exists()) {
            return;
        }

        $product->images()->update(['is_primary' => false]);
        $product->images()->whereKey($imageId)->update(['is_primary' => true]);
    }

    private function decode(UploadedFile $file): GdImage
    {
        $path = (string) $file->getRealPath();
        $size = @getimagesize($path);
        $maxPixels = (int) config('catalog.images.max_megapixels', 25) * 1_000_000;

        // Checked before decoding, which is what uses the memory.
        if ($size === false || $maxPixels < $size[0] * $size[1]) {
            $this->reject('This photo is too large or could not be read.');
        }

        $image = @imagecreatefromstring((string) file_get_contents($path));

        if ($image === false) {
            $this->reject('This file is not a photo we can read.');
        }

        // Phones often store photos sideways and record the rotation separately.
        if ($size[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $exif = @exif_read_data($path);
            $angle = match ($exif['Orientation'] ?? 1) {
                3 => 180,
                6 => -90,
                8 => 90,
                default => 0,
            };

            if ($angle !== 0) {
                $image = imagerotate($image, $angle, 0) ?: $image;
            }
        }

        return $image;
    }

    /** Shrink so the longest side is at most $max. Never enlarges. */
    private function fit(GdImage $source, int $max): GdImage
    {
        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, $max / max($width, $height));
        $newWidth = max(1, (int) round($width * $scale));
        $newHeight = max(1, (int) round($height * $scale));

        $canvas = imagecreatetruecolor($newWidth, $newHeight);
        imagefill($canvas, 0, 0, (int) imagecolorallocate($canvas, 255, 255, 255));
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);

        return $canvas;
    }

    private function encode(GdImage $image, string $extension): string
    {
        $quality = (int) config('catalog.images.quality', 80);

        ob_start();
        $extension === 'webp' ? imagewebp($image, null, $quality) : imagejpeg($image, null, $quality);

        return (string) ob_get_clean();
    }

    private function reject(string $message): never
    {
        throw ValidationException::withMessages(['images' => $message]);
    }
}
