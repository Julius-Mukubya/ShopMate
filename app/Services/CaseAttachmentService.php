<?php

namespace App\Services;

use App\Models\CaseAttachment;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** Stores the evidence people attach to tickets and reports on a private disk. */
class CaseAttachmentService
{
    public const MAX_FILES = 3;

    public const MAX_KILOBYTES = 5120;

    public const TYPES = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];

    /**
     * Validation rules for an `attachments` field; use with `attachments.*`.
     *
     * @return array<string, list<string>>
     */
    public static function rules(): array
    {
        return [
            'attachments' => ['nullable', 'array', 'max:'.self::MAX_FILES],
            'attachments.*' => ['file', 'max:'.self::MAX_KILOBYTES, 'mimes:'.implode(',', self::TYPES)],
        ];
    }

    public static function disk(): string
    {
        return (string) config('support.attachments_disk', 'local');
    }

    /**
     * @param  iterable<UploadedFile>  $files
     * @return list<CaseAttachment>
     */
    public function store(iterable $files, Model $owner, ?User $by): array
    {
        $saved = [];

        foreach ($files as $file) {
            if (! $file->isValid() || count($saved) >= self::MAX_FILES) {
                continue;
            }

            // The stored name never comes from the person: only a random name and a type the check allowed.
            $extension = strtolower((string) ($file->guessExtension() ?: $file->extension()));
            $path = $file->storeAs('case-attachments/'.now()->format('Y/m'), Str::uuid().'.'.$extension, self::disk());

            if ($path === false) {
                continue;
            }

            $saved[] = CaseAttachment::query()->create([
                'attachable_type' => $owner::class,
                'attachable_id' => $owner->getKey(),
                'user_id' => $by?->id,
                'path' => $path,
                'original_name' => Str::limit(preg_replace('/[^\w .()-]/u', '_', $file->getClientOriginalName()) ?: 'file', 120, ''),
                'mime' => (string) ($file->getMimeType() ?? 'application/octet-stream'),
                'size' => (int) $file->getSize(),
            ]);
        }

        return $saved;
    }

    public function delete(CaseAttachment $attachment): void
    {
        Storage::disk(self::disk())->delete($attachment->path);
        $attachment->delete();
    }
}
