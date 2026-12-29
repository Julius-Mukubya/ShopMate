<?php

namespace App\Console\Commands;

use App\Services\AboProductSeederService;
use Illuminate\Console\Command;
use RuntimeException;

class SeedAboProducts extends Command
{
    protected $signature = 'shopmate:seed-abo-products
        {--count=1000 : Total number of ABO-seeded products to reach}
        {--batch= : Maximum number of new products to create in this run}
        {--cache-dir= : Directory for cached ABO metadata shards and images.csv.gz}
        {--dry-run : Plan selection and category distribution without writing products or downloading images}
        {--purge : Delete all ABO-tagged products, their stored images, and ABO demo shops}';

    protected $description = 'Seed or purge realistic test products from the Amazon Berkeley Objects (ABO) dataset (CC BY 4.0).';

    public function handle(AboProductSeederService $seeder): int
    {
        if (app()->isProduction()) {
            $this->components->error('Refusing to run ABO test seeding or purging in production.');

            return self::FAILURE;
        }

        // High-resolution ABO photos can require >128MB during GD resampling.
        @ini_set('memory_limit', '512M');

        $progress = function (string $message): void {
            $this->line($message);
        };

        try {
            if ((bool) $this->option('purge')) {
                $result = $seeder->purge($progress);
                $this->table(
                    ['Metric', 'Value'],
                    [
                        ['ABO products deleted', (string) $result['products_deleted']],
                        ['Product images deleted', (string) $result['images_deleted']],
                        ['ABO seller accounts deleted', (string) $result['sellers_deleted']],
                        ['Skipped (protected history)', (string) $result['protected_skipped']],
                    ],
                );

                return self::SUCCESS;
            }

            $count = (int) $this->option('count');

            if ($count < 1) {
                $this->components->error('--count must be at least 1.');

                return self::FAILURE;
            }

            $batchRaw = $this->option('batch');
            $batch = $batchRaw !== null && $batchRaw !== '' ? max(1, (int) $batchRaw) : null;
            $cacheDirRaw = $this->option('cache-dir');
            $cacheDir = is_string($cacheDirRaw) && trim($cacheDirRaw) !== '' ? trim($cacheDirRaw) : null;
            $dryRun = (bool) $this->option('dry-run');

            $result = $seeder->seed(
                targetTotal: $count,
                batchLimit: $batch,
                cacheDir: $cacheDir,
                dryRun: $dryRun,
                progress: $progress,
            );

            $this->newLine();
            $this->components->info($dryRun ? 'ABO seed dry-run summary' : 'ABO seed completed');

            $this->table(
                ['Metric', 'Value'],
                [
                    ['New products created (this run)', (string) $result['created']],
                    ['Existing ABO products kept', (string) $result['skipped_existing']],
                    ['Total ABO products', (string) $result['total_abo_products']],
                    ['Images stored (this run)', (string) $result['images_stored']],
                    ['Total ABO images stored', (string) $result['total_abo_images']],
                    ['Failed image downloads / retries', (string) $result['failed_image_downloads']],
                    ['Candidates replaced after failure', (string) $result['replaced_products']],
                ],
            );

            $rows = [];
            $total = max(1, $result['total_abo_products']);

            foreach ($result['by_category'] as $slug => $catCount) {
                $label = (string) config("catalog.categories.{$slug}.name", $slug);
                $rows[] = [
                    "{$label} ({$slug})",
                    (string) $catCount,
                    sprintf('%.1f%%', ($catCount / $total) * 100),
                ];
            }

            if ($rows !== []) {
                $this->table(['Category', 'Products', 'Share'], $rows);
            }

            return self::SUCCESS;
        } catch (RuntimeException $e) {
            $this->components->error($e->getMessage());

            return self::FAILURE;
        }
    }
}
