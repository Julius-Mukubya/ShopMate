<?php

namespace App\Services;

use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Support\SupplierDocuments;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Keeps an applicant's identity and business papers on a private disk.
 *
 * The file is checked by what it is, not by what its name says. Photos are
 * decoded and saved again (so camera location data and anything hidden in
 * the original are dropped); PDFs are kept as they are after a signature
 * check. The stored name is random and is never shown to anyone.
 */
class SupplierDocumentStore
{
    public function store(SupplierApplication $application, string $type, UploadedFile $file): SupplierApplicationDocument
    {
        if (! SupplierDocuments::accepts($type)) {
            throw ValidationException::withMessages(['file' => 'This paper is not needed.']);
        }

        $max = SupplierDocuments::TYPES[$type]['max'];

        if ($application->documents()->where('type', $type)->count() >= $max) {
            throw ValidationException::withMessages([
                'file' => $max === 1 ? 'Remove the current file first, then add a new one.' : "You can add up to {$max} files here.",
            ]);
        }

        $disk = (string) config('onboarding.disk', 'local');
        $directory = trim((string) config('onboarding.directory', 'supplier-applications'), '/')."/{$application->id}";
        $mime = $this->detectMime($file);

        if ($mime === 'application/pdf') {
            $path = "{$directory}/".Str::random(40).'.pdf';
            Storage::disk($disk)->put($path, (string) file_get_contents($file->getRealPath()));
            $size = (int) $file->getSize();
        } else {
            $encoded = $this->reencode($file);
            $path = "{$directory}/".Str::random(40).'.jpg';
            Storage::disk($disk)->put($path, $encoded);
            $mime = 'image/jpeg';
            $size = strlen($encoded);
        }

        return $application->documents()->create([
            'type' => $type,
            'disk' => $disk,
            'path' => $path,
            'original_name' => Str::limit(preg_replace('/[^\pL\pN ._\-]+/u', '', $file->getClientOriginalName()) ?: 'document', 100, ''),
            'mime' => $mime,
            'size' => $size,
        ]);
    }

    public function delete(SupplierApplicationDocument $document): void
    {
        Storage::disk($document->disk)->delete($document->path);
        $document->delete();
    }

    /** Sends one paper to someone who has already been checked, never cached or guessed at. */
    public function respond(SupplierApplicationDocument $document): StreamedResponse
    {
        abort_unless(Storage::disk($document->disk)->exists($document->path), 404);

        return Storage::disk($document->disk)->response($document->path, $document->original_name, [
            'Content-Type' => $document->mime,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }

    /** The real type of the file: a JPEG, PNG, WebP or PDF, or an error. */
    private function detectMime(UploadedFile $file): string
    {
        $path = (string) $file->getRealPath();
        $info = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $info !== false ? (string) finfo_file($info, $path) : '';

        if ($mime === 'application/pdf' && str_starts_with((string) file_get_contents($path, false, null, 0, 5), '%PDF-')) {
            return $mime;
        }

        if (in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return $mime;
        }

        throw ValidationException::withMessages(['file' => 'Send a photo (JPG, PNG or WebP) or a PDF.']);
    }

    private function reencode(UploadedFile $file): string
    {
        $path = (string) $file->getRealPath();
        $size = @getimagesize($path);

        if ($size === false) {
            throw ValidationException::withMessages(['file' => 'That photo could not be read. Try taking it again.']);
        }

        if ((int) config('onboarding.max_megapixels', 40) * 1_000_000 < $size[0] * $size[1]) {
            throw ValidationException::withMessages(['file' => 'That photo is too large. Try a smaller one.']);
        }

        $image = @imagecreatefromstring((string) file_get_contents($path));

        if (! $image instanceof GdImage) {
            throw ValidationException::withMessages(['file' => 'That photo could not be read. Try taking it again.']);
        }

        $image = $this->turnUpright($image, $path);
        $image = $this->fit($image, (int) config('onboarding.max_side', 2200));

        // JPEG has no transparency: put a PNG's clear parts on white.
        $flat = imagecreatetruecolor(imagesx($image), imagesy($image));
        imagefill($flat, 0, 0, (int) imagecolorallocate($flat, 255, 255, 255));
        imagecopy($flat, $image, 0, 0, 0, 0, imagesx($image), imagesy($image));

        ob_start();
        imagejpeg($flat, null, (int) config('onboarding.quality', 85));

        return (string) ob_get_clean();
    }

    /** Phones store photos sideways and note it in EXIF; show them the right way up. */
    private function turnUpright(GdImage $image, string $path): GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $angle = match ((int) ($exif['Orientation'] ?? 1)) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $turned = imagerotate($image, $angle, 0);

        return $turned instanceof GdImage ? $turned : $image;
    }

    private function fit(GdImage $image, int $max): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);

        if (max($width, $height) <= $max) {
            return $image;
        }

        $scale = $max / max($width, $height);
        $scaled = imagescale($image, max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));

        return $scaled instanceof GdImage ? $scaled : $image;
    }
}
