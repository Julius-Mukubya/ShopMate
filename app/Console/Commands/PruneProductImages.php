<?php

namespace App\Console\Commands;

use App\Models\ProductImage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PruneProductImages extends Command
{
    protected $signature = 'shopmate:prune-product-images {--dry-run : List unused files without deleting them}';

    protected $description = 'Delete stored product photos that no product image record refers to.';

    public function handle(): int
    {
        $disk = (string) config('catalog.images.disk', 'public');
        $directory = trim((string) config('catalog.images.directory', 'products'), '/');

        if ($directory === '') {
            $this->components->error('Refusing to prune the root of a disk.');

            return self::FAILURE;
        }

        $used = ProductImage::query()->where('disk', $disk)->get(['path', 'thumbnail_path'])
            ->flatMap(fn (ProductImage $image): array => [$image->path, $image->thumbnail_path])
            ->flip();

        // Very new files may belong to an upload that is still being saved.
        $unused = array_values(array_filter(
            Storage::disk($disk)->allFiles($directory),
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
