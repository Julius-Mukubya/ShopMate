<?php

namespace App\Console\Commands;

use App\Models\RequestImage;
use App\Models\RequestOfferImage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Removes request and offer photo files that nothing refers to, for example after a photo was replaced or an upload
 * failed. A photo that belongs to a request is never touched, whatever the request's status: cancelled,
 * expired and finished requests keep their pictures as history.
 */
class PruneRequestImages extends Command
{
    protected $signature = 'shopmate:prune-request-images {--dry-run : List unused files without deleting them}';

    protected $description = 'Delete stored request photos that no request image record refers to.';

    public function handle(): int
    {
        $disk = (string) config('catalog.images.disk', 'public');

        // A photo is in use while a request or an offer refers to it, whatever the status of either.
        $used = RequestImage::query()->where('disk', $disk)->get(['path', 'thumbnail_path'])
            ->flatMap(fn (RequestImage $image): array => [$image->path, $image->thumbnail_path])
            ->merge(RequestOfferImage::query()->where('disk', $disk)->get(['path', 'thumbnail_path'])
                ->flatMap(fn (RequestOfferImage $image): array => [$image->path, $image->thumbnail_path]))
            ->flip();

        // Very new files may belong to an upload that is still being saved.
        $unused = array_values(array_filter(
            [...Storage::disk($disk)->allFiles('requests'), ...Storage::disk($disk)->allFiles('request-offers')],
            fn (string $file): bool => ! $used->has($file)
                && Storage::disk($disk)->lastModified($file) < now()->subHour()->getTimestamp(),
        ));

        foreach ($unused as $file) {
            $this->line($file);
        }

        if (! $this->option('dry-run') && $unused !== []) {
            Storage::disk($disk)->delete($unused);
        }

        $this->components->info(count($unused).' unused file(s) '.($this->option('dry-run') ? 'found.' : 'removed.'));

        return self::SUCCESS;
    }
}
