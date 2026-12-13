<?php

namespace App\Console\Commands;

use App\Models\ProductImage;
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
        $count = 0;

        // Request photos are public; photos of offers and of request-only products are on the private disk.
        foreach (array_unique([(string) config('catalog.images.disk', 'public'), (string) config('catalog.images.private_disk', 'local')]) as $disk) {
            $count += $this->prune($disk);
        }

        $this->components->info($count.' unused file(s) '.($this->option('dry-run') ? 'found.' : 'removed.'));

        return self::SUCCESS;
    }

    private function prune(string $disk): int
    {
        // A photo is in use while a request, an offer or a product made from an offer refers to it, whatever the status.
        $used = RequestImage::query()->where('disk', $disk)->get(['path', 'thumbnail_path'])
            ->flatMap(fn (RequestImage $image): array => [$image->path, $image->thumbnail_path])
            ->merge(RequestOfferImage::query()->where('disk', $disk)->get(['path', 'thumbnail_path'])
                ->flatMap(fn (RequestOfferImage $image): array => [$image->path, $image->thumbnail_path]))
            ->merge(ProductImage::query()->where('disk', $disk)->where('path', 'like', 'request-offers/%')->get(['path', 'thumbnail_path'])
                ->flatMap(fn (ProductImage $image): array => [$image->path, $image->thumbnail_path]))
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

        return count($unused);
    }
}
