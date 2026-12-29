<?php

namespace App\Services;

use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Exceptions\ProtectedRecordException;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\SellerProfile;
use App\Models\User;
use App\Support\Abo\AboCatalogMap;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Seeds test products from the Amazon Berkeley Objects (ABO) dataset (CC BY 4.0).
 *
 * Downloads only listings metadata (listings_{0..f}.json.gz) and image metadata
 * (images.csv.gz), caches them locally, selects diverse English products across
 * ShopMate categories, downloads ONLY the images of selected products directly
 * into local product storage via ProductImageService, and tags every seeded
 * record for idempotent reruns and single-command cleanup.
 *
 * Attribution: Amazon Berkeley Objects (c) by Amazon.com, licensed under CC BY 4.0
 * (https://creativecommons.org/licenses/by/4.0/). Dataset built by Matthieu
 * Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com),
 * Jasmine Collins and Jitendra Malik (UC Berkeley).
 */
class AboProductSeederService
{
    public const BASE_URL = 'https://amazon-berkeley-objects.s3.amazonaws.com';

    /** @var list<string> */
    public const SHARDS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f'];

    private const MIN_IMAGE_DIMENSION = 200;

    private const MIN_IMAGES_PER_PRODUCT = 2;

    private const MAX_DOWNLOAD_RETRIES = 3;

    private const PREFETCH_PRODUCTS = 6;

    private const POOL_CONCURRENCY = 16;

    public function __construct(
        private readonly ProductImageService $imageService,
    ) {}

    /**
     * Seeds up to $targetTotal ABO products (optionally capped at $batchLimit
     * newly created products in this invocation).
     *
     * @param  null|callable(string): void  $progress
     * @return array{
     *     created: int,
     *     existing: int,
     *     total_abo_products: int,
     *     images_stored: int,
     *     total_abo_images: int,
     *     failed_image_downloads: int,
     *     replaced_products: int,
     *     skipped_existing: int,
     *     by_category: array<string, int>,
     *     dry_run: bool,
     * }
     */
    public function seed(
        int $targetTotal = 1000,
        ?int $batchLimit = null,
        ?string $cacheDir = null,
        bool $dryRun = false,
        ?callable $progress = null,
    ): array {
        if (app()->isProduction()) {
            throw new RuntimeException('Refusing to seed ABO test products in production.');
        }

        $targetTotal = max(1, $targetTotal);
        $cacheDir = $cacheDir ?? storage_path('app/private/abo');
        $this->ensureDirectory($cacheDir);

        $maxImagesPerProduct = min(6, max(2, (int) config('catalog.images.max_per_product', 6)));
        $maxPerCategory = max(1, (int) floor($targetTotal * 0.15));
        $phoneCaseCap = max(1, (int) floor($targetTotal * 0.02));
        $categoryTargets = AboCatalogMap::targetCountsForTotal($targetTotal);

        $existing = Product::query()
            ->where('slug', 'like', AboCatalogMap::SLUG_PREFIX.'%')
            ->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%')
            ->with(['details'])
            ->get(['id', 'sku', 'slug', 'name', 'category']);

        $existingCount = $existing->count();
        $existingByCategory = [];
        $seenItemIds = [];
        $seenTitleKeys = [];

        foreach ($existing as $product) {
            $existingByCategory[$product->category] = ($existingByCategory[$product->category] ?? 0) + 1;
            $itemId = strtoupper(substr((string) $product->sku, strlen(AboCatalogMap::SKU_PREFIX)));

            if ($itemId !== '') {
                $seenItemIds[$itemId] = true;
            }

            $brandDetail = $product->details->firstWhere('name', 'brand');
            $brand = $brandDetail !== null ? (string) $brandDetail->value : '';
            $stem = $this->normalizeTitleStem($product->name, $brand);

            if ($stem !== '') {
                $seenTitleKeys["{$product->category}|{$stem}"] = true;
            }
        }

        $remainingGlobal = max(0, $targetTotal - $existingCount);
        $maxToCreateNow = $batchLimit !== null ? min($remainingGlobal, max(0, $batchLimit)) : $remainingGlobal;

        if ($maxToCreateNow === 0) {
            return $this->summary(
                created: 0,
                existing: $existingCount,
                imagesStored: 0,
                failedDownloads: 0,
                replacedProducts: 0,
                skippedExisting: $existingCount,
                dryRun: $dryRun,
            );
        }

        $this->report($progress, 'Downloading/loading ABO image metadata (images.csv.gz)...');
        $imageIndex = $this->loadImageMetadata($cacheDir);
        $this->report($progress, sprintf('Loaded %s valid image records from images.csv.gz.', number_format(count($imageIndex))));

        // Compute remaining slots per category for the overall $targetTotal.
        $neededByCategory = [];

        foreach ($categoryTargets as $slug => $target) {
            $have = $existingByCategory[$slug] ?? 0;
            $neededByCategory[$slug] = max(0, min($maxPerCategory, $target) - $have);
        }

        // Collect a generous pool per category (3x needed, minimum 40) to allow
        // replacement when any image download fails.
        $poolLimits = [];

        foreach ($categoryTargets as $slug => $target) {
            $need = $neededByCategory[$slug];
            $poolLimits[$slug] = $need > 0 ? max(40, $need * 3) : 40;
        }

        $pools = $this->collectCandidatePools(
            cacheDir: $cacheDir,
            imageIndex: $imageIndex,
            poolLimits: $poolLimits,
            seenItemIds: $seenItemIds,
            seenTitleKeys: $seenTitleKeys,
            phoneCaseCap: $phoneCaseCap,
            maxImagesPerProduct: $maxImagesPerProduct,
            progress: $progress,
        );

        // Release the ~396k image metadata index before GD image decoding begins.
        unset($imageIndex);
        gc_collect_cycles();

        // Rebalance shortfall if any small category has fewer candidates than needed,
        // without ever exceeding the 15% per-category cap.
        $neededByCategory = $this->rebalanceNeeds(
            neededByCategory: $neededByCategory,
            existingByCategory: $existingByCategory,
            pools: $pools,
            maxPerCategory: $maxPerCategory,
            remainingGlobal: $remainingGlobal,
        );

        // If this invocation is a partial batch, distribute $maxToCreateNow evenly
        // across categories that still need products.
        $runTargets = $this->scaleRunTargets($neededByCategory, $maxToCreateNow);

        $sellers = $dryRun ? [] : $this->ensureDemoShops(array_keys($categoryTargets));

        $created = 0;
        $imagesStored = 0;
        $failedDownloads = 0;
        $replacedProducts = 0;
        $plannedByCategory = $existingByCategory;

        // Track remaining pool cursor per category so shortfalls during download
        // can seamlessly spill over to another category below the 15% cap.
        $cursors = array_fill_keys(array_keys($pools), 0);
        $createdByCategory = array_fill_keys(array_keys($categoryTargets), 0);

        foreach ($runTargets as $category => $goal) {
            if ($goal <= 0) {
                continue;
            }

            $pool = $pools[$category] ?? [];

            while ($createdByCategory[$category] < $goal && $cursors[$category] < count($pool)) {
                $remainingForCat = $goal - $createdByCategory[$category];

                if ($dryRun) {
                    $candidate = $pool[$cursors[$category]++];
                    $created++;
                    $createdByCategory[$category]++;
                    $plannedByCategory[$category] = ($plannedByCategory[$category] ?? 0) + 1;
                    $imagesStored += count($candidate['images']);

                    continue;
                }

                $chunkSize = min(self::PREFETCH_PRODUCTS, $remainingForCat, count($pool) - $cursors[$category]);
                $chunk = array_slice($pool, $cursors[$category], $chunkSize);
                $cursors[$category] += $chunkSize;

                $downloadedMatrix = $this->downloadCandidateBatchImages($chunk, $failedDownloads);

                foreach ($chunk as $cIdx => $candidate) {
                    $result = $this->persistCandidateWithImages(
                        $candidate,
                        $downloadedMatrix[$cIdx] ?? [],
                        $sellers[$category],
                        $failedDownloads,
                    );

                    if ($result === null) {
                        $replacedProducts++;

                        continue;
                    }

                    $created++;
                    $createdByCategory[$category]++;
                    $imagesStored += $result;

                    if ($created % 10 === 0 || $created === $maxToCreateNow) {
                        gc_collect_cycles();
                        $this->report(
                            $progress,
                            sprintf(
                                'Progress: %d/%d created (%d images stored, %d download retries/failures, %d replaced).',
                                $created,
                                $maxToCreateNow,
                                $imagesStored,
                                $failedDownloads,
                                $replacedProducts,
                            ),
                        );
                    }
                }
            }
        }

        // Spillover pass if replacements exhausted one category before hitting $maxToCreateNow.
        while ($created < $maxToCreateNow) {
            $added = false;

            foreach (array_keys($categoryTargets) as $category) {
                if ($created >= $maxToCreateNow) {
                    break;
                }

                $currentInCat = ($existingByCategory[$category] ?? 0) + ($createdByCategory[$category] ?? 0);

                if ($currentInCat >= $maxPerCategory) {
                    continue;
                }

                $pool = $pools[$category] ?? [];

                while ($cursors[$category] < count($pool)) {
                    $candidate = $pool[$cursors[$category]++];

                    if ($dryRun) {
                        $created++;
                        $createdByCategory[$category]++;
                        $plannedByCategory[$category] = ($plannedByCategory[$category] ?? 0) + 1;
                        $imagesStored += count($candidate['images']);
                        $added = true;

                        break;
                    }

                    $result = $this->importCandidate($candidate, $sellers[$category], $failedDownloads);

                    if ($result === null) {
                        $replacedProducts++;

                        continue;
                    }

                    $created++;
                    $createdByCategory[$category]++;
                    $imagesStored += $result;
                    $added = true;

                    break;
                }
            }

            if (! $added) {
                break;
            }
        }

        if ($dryRun) {
            ksort($plannedByCategory);

            return [
                'created' => $created,
                'existing' => $existingCount,
                'total_abo_products' => $existingCount + $created,
                'images_stored' => $imagesStored,
                'total_abo_images' => $imagesStored,
                'failed_image_downloads' => 0,
                'replaced_products' => 0,
                'skipped_existing' => $existingCount,
                'by_category' => $plannedByCategory,
                'dry_run' => true,
            ];
        }

        return $this->summary(
            created: $created,
            existing: $existingCount,
            imagesStored: $imagesStored,
            failedDownloads: $failedDownloads,
            replacedProducts: $replacedProducts,
            skippedExisting: $existingCount,
            dryRun: false,
        );
    }

    /**
     * Deletes all ABO-tagged products, their stored image files, and any
     * ABO-tagged demo shops that hold no order/audit history.
     *
     * @param  null|callable(string): void  $progress
     * @return array{products_deleted: int, images_deleted: int, sellers_deleted: int, protected_skipped: int}
     */
    public function purge(?callable $progress = null): array
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Refusing to purge ABO test products in production.');
        }

        $productsDeleted = 0;
        $imagesDeleted = 0;
        $protectedSkipped = 0;
        $disk = (string) config('catalog.images.disk', 'public');
        $imageDirectory = trim((string) config('catalog.images.directory', 'products'), '/');

        $products = Product::query()
            ->where('slug', 'like', AboCatalogMap::SLUG_PREFIX.'%')
            ->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%')
            ->with('images')
            ->get();

        foreach ($products as $product) {
            if (RecordRetention::productDeletionBlock($product) !== null) {
                $protectedSkipped++;

                continue;
            }

            foreach ($product->images as $image) {
                $this->imageService->delete($image);
                $imagesDeleted++;
            }

            $productDir = "{$imageDirectory}/{$product->id}";

            if (Storage::disk($disk)->exists($productDir)) {
                Storage::disk($disk)->deleteDirectory($productDir);
            }

            try {
                $product->details()->delete();
                $product->delete();
                $productsDeleted++;
            } catch (ProtectedRecordException) {
                $protectedSkipped++;
            }
        }

        $sellersDeleted = 0;
        $aboSellers = User::query()
            ->where('email', 'like', AboCatalogMap::SELLER_EMAIL_PREFIX.'%'.AboCatalogMap::SELLER_EMAIL_DOMAIN)
            ->with('sellerProfile')
            ->get();

        foreach ($aboSellers as $seller) {
            if ($seller->sellerProfile instanceof SellerProfile) {
                if (RecordRetention::deletionBlock($seller->sellerProfile) !== null) {
                    continue;
                }

                $seller->sellerProfile->delete();
            }

            if (RecordRetention::accountDeletionBlock($seller) !== null) {
                continue;
            }

            $seller->delete();
            $sellersDeleted++;
        }

        $this->report(
            $progress,
            sprintf(
                'Purged %d ABO products, %d images, and %d ABO seller accounts (%d skipped due to order/review history).',
                $productsDeleted,
                $imagesDeleted,
                $sellersDeleted,
                $protectedSkipped,
            ),
        );

        return [
            'products_deleted' => $productsDeleted,
            'images_deleted' => $imagesDeleted,
            'sellers_deleted' => $sellersDeleted,
            'protected_skipped' => $protectedSkipped,
        ];
    }

    /**
     * Loads and filters `images/metadata/images.csv.gz` into a compact lookup
     * map of `image_id => path`.
     *
     * @return array<string, string>
     */
    private function loadImageMetadata(string $cacheDir): array
    {
        $path = $cacheDir.DIRECTORY_SEPARATOR.'images.csv.gz';

        if (! is_file($path) || filesize($path) === 0) {
            $this->downloadFile(self::BASE_URL.'/images/metadata/images.csv.gz', $path, 120);
        }

        $handle = @gzopen($path, 'rb');

        if ($handle === false) {
            throw new RuntimeException("Could not open ABO image metadata file: {$path}");
        }

        $maxPixels = (int) config('catalog.images.max_megapixels', 25) * 1_000_000;
        $map = [];
        $lineNumber = 0;

        while (! gzeof($handle)) {
            $line = gzgets($handle);

            if ($line === false) {
                break;
            }

            $lineNumber++;

            if ($lineNumber === 1) {
                continue;
            }

            $parts = str_getcsv(trim($line), ',', '"', '');

            if (count($parts) < 4) {
                continue;
            }

            $imageId = trim((string) $parts[0]);
            $height = (int) $parts[1];
            $width = (int) $parts[2];
            $relPath = trim((string) $parts[3]);

            if ($imageId === '' || $relPath === '') {
                continue;
            }

            if ($width < self::MIN_IMAGE_DIMENSION || $height < self::MIN_IMAGE_DIMENSION) {
                continue;
            }

            if (($width * $height) > $maxPixels) {
                continue;
            }

            $ext = strtolower(pathinfo($relPath, PATHINFO_EXTENSION));

            if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                continue;
            }

            $map[$imageId] = $relPath;
        }

        gzclose($handle);

        return $map;
    }

    /**
     * Streams cached ABO listing shards (`listings_0.json.gz`..`listings_f.json.gz`)
     * and collects diverse, deduplicated English candidates grouped by category.
     *
     * @param  array<string, string>  $imageIndex
     * @param  array<string, int>  $poolLimits
     * @param  array<string, true>  $seenItemIds
     * @param  array<string, true>  $seenTitleKeys
     * @param  null|callable(string): void  $progress
     * @return array<string, list<array{
     *     item_id: string,
     *     product_type: string,
     *     category: string,
     *     subcategory: string,
     *     name: string,
     *     short_description: string,
     *     description: string,
     *     brand: string|null,
     *     materials: list<string>,
     *     audience: string|null,
     *     weight_kg: float|null,
     *     length_cm: float|null,
     *     width_cm: float|null,
     *     height_cm: float|null,
     *     images: list<string>,
     * }>>
     */
    private function collectCandidatePools(
        string $cacheDir,
        array $imageIndex,
        array $poolLimits,
        array $seenItemIds,
        array $seenTitleKeys,
        int $phoneCaseCap,
        int $maxImagesPerProduct,
        ?callable $progress,
    ): array {
        $grouped = [];
        $categoryTotals = [];
        $seenMainImages = [];
        $phoneCaseCount = 0;

        foreach (array_keys($poolLimits) as $slug) {
            $grouped[$slug] = [];
            $categoryTotals[$slug] = 0;
        }

        foreach (self::SHARDS as $shard) {
            if ($this->allPoolsFull($categoryTotals, $poolLimits)) {
                break;
            }

            $shardFile = $cacheDir.DIRECTORY_SEPARATOR."listings_{$shard}.json.gz";

            if (! is_file($shardFile) || filesize($shardFile) === 0) {
                $this->report($progress, "Downloading ABO metadata shard listings_{$shard}.json.gz...");
                $this->downloadFile(self::BASE_URL."/listings/metadata/listings_{$shard}.json.gz", $shardFile, 120);
            }

            $handle = @gzopen($shardFile, 'rb');

            if ($handle === false) {
                continue;
            }

            while (! gzeof($handle)) {
                $line = gzgets($handle);

                if ($line === false || trim($line) === '') {
                    continue;
                }

                $row = json_decode($line, true);

                if (! is_array($row)) {
                    continue;
                }

                $itemId = strtoupper(trim((string) ($row['item_id'] ?? '')));

                if ($itemId === '' || isset($seenItemIds[$itemId])) {
                    continue;
                }

                $productType = $this->extractProductType($row);

                if ($productType === '') {
                    continue;
                }

                if ($productType === 'CELLULAR_PHONE_CASE' && $phoneCaseCount >= $phoneCaseCap) {
                    continue;
                }

                $mapped = AboCatalogMap::mapProductType($productType);

                if ($mapped === null) {
                    continue;
                }

                [$category, $subcategory] = $mapped;

                if (! isset($poolLimits[$category]) || $categoryTotals[$category] >= $poolLimits[$category]) {
                    continue;
                }

                $title = $this->extractEnglishValue($row['item_name'] ?? null);

                if ($title === null || ! $this->isCleanEnglishText($title) || mb_strlen($title) < 4) {
                    continue;
                }

                $title = Str::limit($this->cleanText($title), 255, '');

                $bullets = $this->extractEnglishValues($row['bullet_point'] ?? null);
                $rawDesc = $this->extractEnglishValue($row['product_description'] ?? null);

                if ($bullets === [] && ($rawDesc === null || ! $this->isCleanEnglishText($rawDesc))) {
                    continue;
                }

                $mainImageId = trim((string) ($row['main_image_id'] ?? ''));

                if ($mainImageId === '' || ! isset($imageIndex[$mainImageId]) || isset($seenMainImages[$mainImageId])) {
                    continue;
                }

                $imagePaths = [$imageIndex[$mainImageId]];
                $seenImageIds = [$mainImageId => true];
                $desiredImageCount = min($maxImagesPerProduct, 2 + ((int) sprintf('%u', crc32($itemId)) % 5));

                foreach ((array) ($row['other_image_id'] ?? []) as $otherId) {
                    $otherId = trim((string) $otherId);

                    if ($otherId === '' || isset($seenImageIds[$otherId]) || ! isset($imageIndex[$otherId])) {
                        continue;
                    }

                    $imagePaths[] = $imageIndex[$otherId];
                    $seenImageIds[$otherId] = true;

                    if (count($imagePaths) >= $desiredImageCount) {
                        break;
                    }
                }

                if (count($imagePaths) < self::MIN_IMAGES_PER_PRODUCT) {
                    continue;
                }

                $brand = $this->extractEnglishValue($row['brand'] ?? null);
                $brand = $brand !== null ? Str::limit($this->cleanText($brand), 60, '') : null;

                if ($brand === '') {
                    $brand = null;
                }

                $stem = $this->normalizeTitleStem($title, (string) $brand);
                $titleKey = "{$category}|{$stem}";

                if ($stem !== '' && isset($seenTitleKeys[$titleKey])) {
                    continue;
                }

                // Cap single product_type inside a category pool to keep subcategory variety.
                $perTypeCap = $productType === 'CELLULAR_PHONE_CASE'
                    ? $phoneCaseCap
                    : max(12, (int) ceil($poolLimits[$category] * 0.45));

                if (count($grouped[$category][$productType] ?? []) >= $perTypeCap) {
                    continue;
                }

                $color = $this->extractEnglishValue($row['color'] ?? null);
                $style = $this->extractEnglishValue($row['style'] ?? null);
                $pattern = $this->extractEnglishValue($row['pattern'] ?? null);
                $finish = $this->extractEnglishValue($row['finish_type'] ?? null);
                $modelName = $this->extractEnglishValue($row['model_name'] ?? null);
                $rawMaterials = array_merge(
                    $this->extractEnglishValues($row['material'] ?? null),
                    $this->extractEnglishValues($row['fabric_type'] ?? null),
                );
                $materials = AboCatalogMap::mapMaterials($rawMaterials);
                $weightKg = $this->extractWeightKg($row['item_weight'] ?? null);
                [$lengthCm, $widthCm, $heightCm] = $this->extractDimensionsCm($row['item_dimensions'] ?? null);

                [$shortDescription, $description] = $this->buildDescriptions(
                    title: $title,
                    rawDescription: $rawDesc,
                    bullets: $bullets,
                    attributes: [
                        'Brand' => $brand,
                        'Color' => $color !== null ? $this->cleanText($color) : null,
                        'Material' => $rawMaterials !== [] ? $this->cleanText(implode(', ', array_slice($rawMaterials, 0, 3))) : null,
                        'Style' => $style !== null ? $this->cleanText($style) : null,
                        'Pattern' => $pattern !== null ? $this->cleanText($pattern) : null,
                        'Finish' => $finish !== null ? $this->cleanText($finish) : null,
                        'Model' => $modelName !== null ? $this->cleanText($modelName) : null,
                        'Dimensions' => ($lengthCm !== null && $widthCm !== null && $heightCm !== null)
                            ? sprintf('%.1f x %.1f x %.1f cm', $lengthCm, $widthCm, $heightCm)
                            : null,
                        'Weight' => $weightKg !== null ? sprintf('%.2f kg', $weightKg) : null,
                    ],
                );

                $audienceSource = $title.' '.$this->extractNodePaths($row['node'] ?? null);

                $grouped[$category][$productType][] = [
                    'item_id' => $itemId,
                    'product_type' => $productType,
                    'category' => $category,
                    'subcategory' => $subcategory,
                    'name' => $title,
                    'short_description' => $shortDescription,
                    'description' => $description,
                    'brand' => $brand,
                    'materials' => $materials,
                    'audience' => AboCatalogMap::inferAudience($audienceSource, $category),
                    'weight_kg' => $weightKg,
                    'length_cm' => $lengthCm,
                    'width_cm' => $widthCm,
                    'height_cm' => $heightCm,
                    'images' => $imagePaths,
                ];

                $seenItemIds[$itemId] = true;
                $seenMainImages[$mainImageId] = true;

                if ($stem !== '') {
                    $seenTitleKeys[$titleKey] = true;
                }

                $categoryTotals[$category]++;

                if ($productType === 'CELLULAR_PHONE_CASE') {
                    $phoneCaseCount++;
                }
            }

            gzclose($handle);
        }

        // Round-robin interleave product_types within each category for maximum diversity.
        $pools = [];

        foreach ($grouped as $category => $byType) {
            $interleaved = [];
            $queues = array_values($byType);

            while ($queues !== []) {
                $nextQueues = [];

                foreach ($queues as $queue) {
                    $interleaved[] = array_shift($queue);

                    if ($queue !== []) {
                        $nextQueues[] = $queue;
                    }
                }

                $queues = $nextQueues;
            }

            $pools[$category] = $interleaved;
        }

        return $pools;
    }

    /**
     * Persists a single candidate using its pre-downloaded temp images
     * (main image at index 0), returning stored image count or null if the
     * candidate failed and must be replaced.
     *
     * @param  array{
     *     item_id: string,
     *     product_type: string,
     *     category: string,
     *     subcategory: string,
     *     name: string,
     *     short_description: string,
     *     description: string,
     *     brand: string|null,
     *     materials: list<string>,
     *     audience: string|null,
     *     weight_kg: float|null,
     *     length_cm: float|null,
     *     width_cm: float|null,
     *     height_cm: float|null,
     *     images: list<string>,
     * }  $candidate
     * @param  array<int, string>  $downloaded
     */
    private function persistCandidateWithImages(array $candidate, array $downloaded, User $seller, int &$failedDownloads): ?int
    {
        $tempFiles = [];

        try {
            // Main image (index 0) is mandatory; abort and replace product if it failed.
            if (! isset($downloaded[0])) {
                foreach ($downloaded as $path) {
                    if (is_file($path)) {
                        @unlink($path);
                    }
                }

                return null;
            }

            foreach ($candidate['images'] as $index => $relPath) {
                if (isset($downloaded[$index])) {
                    $tempFiles[] = [$downloaded[$index], basename($relPath)];
                }
            }

            if (count($tempFiles) < self::MIN_IMAGES_PER_PRODUCT) {
                return null;
            }

            $seed = (int) sprintf('%u', crc32($candidate['item_id']));
            [$price, $compareAtPrice] = $this->generatePriceAndDiscount(
                $candidate['category'],
                $candidate['subcategory'],
                $seed,
            );
            $stock = $this->generateStock($seed);

            $slug = AboCatalogMap::SLUG_PREFIX.strtolower($candidate['item_id']);
            $sku = AboCatalogMap::SKU_PREFIX.$candidate['item_id'];

            // Guard idempotency right before creation.
            if (Product::query()->where('slug', $slug)->orWhere('sku', $sku)->exists()) {
                return null;
            }

            /** @var Product $product */
            $product = Product::withoutEvents(function () use ($seller, $candidate, $slug, $sku, $price, $compareAtPrice, $stock): Product {
                $attributes = [
                    'name' => $candidate['name'],
                    'category' => $candidate['category'],
                    'subcategory' => $candidate['subcategory'],
                    'slug' => $slug,
                    'short_description' => $candidate['short_description'],
                    'description' => $candidate['description'],
                    'price' => number_format($price, 2, '.', ''),
                    'compare_at_price' => $compareAtPrice !== null ? number_format($compareAtPrice, 2, '.', '') : null,
                    'stock_quantity' => $stock,
                    'min_order_quantity' => 1,
                    'low_stock_threshold' => (int) config('catalog.inventory.low_stock_at', 5),
                    'sku' => $sku,
                    'weight_kg' => $candidate['weight_kg'] !== null ? number_format($candidate['weight_kg'], 3, '.', '') : null,
                    'length_cm' => $candidate['length_cm'] !== null ? number_format($candidate['length_cm'], 2, '.', '') : null,
                    'width_cm' => $candidate['width_cm'] !== null ? number_format($candidate['width_cm'], 2, '.', '') : null,
                    'height_cm' => $candidate['height_cm'] !== null ? number_format($candidate['height_cm'], 2, '.', '') : null,
                    'is_resellable' => true,
                    'status' => ProductStatus::Approved,
                    'visibility' => 'public',
                    'content_updated_at' => now(),
                ];

                /** @var Product $created */
                $created = $seller->products()->create($attributes);

                return $created;
            });

            $this->attachDetails($product, $candidate);

            $storedImages = 0;

            foreach ($tempFiles as $index => [$tempPath, $originalName]) {
                try {
                    $mime = $this->detectMimeType($tempPath);
                    $upload = new UploadedFile($tempPath, $originalName, $mime, null, true);
                    $this->imageService->store($product, $upload);
                    $storedImages++;
                } catch (Throwable $e) {
                    logger()->warning('ABO image store failed', ['item_id' => $candidate['item_id'], 'error' => $e->getMessage()]);
                    $failedDownloads++;

                    if ($index === 0) {
                        $this->cleanupPartialProduct($product);

                        return null;
                    }
                }
            }

            if ($storedImages < self::MIN_IMAGES_PER_PRODUCT) {
                $this->cleanupPartialProduct($product);

                return null;
            }

            return $storedImages;
        } finally {
            foreach ($tempFiles as [$tempPath]) {
                if (is_file($tempPath)) {
                    @unlink($tempPath);
                }
            }
        }
    }

    /**
     * @param  array{
     *     category: string,
     *     brand: string|null,
     *     materials: list<string>,
     *     audience: string|null,
     * }  $candidate
     */
    private function attachDetails(Product $product, array $candidate): void
    {
        /** @var list<string> $allowedDetails */
        $allowedDetails = array_values((array) config("catalog.categories.{$candidate['category']}.details", []));
        $rows = [];

        if ($candidate['brand'] !== null && in_array('brand', $allowedDetails, true)) {
            $rows[] = ['name' => 'brand', 'value' => $candidate['brand']];
        }

        if (in_array('condition', $allowedDetails, true)) {
            $rows[] = ['name' => 'condition', 'value' => 'new'];
        }

        if (in_array('material', $allowedDetails, true)) {
            foreach (array_slice($candidate['materials'], 0, 3) as $material) {
                $rows[] = ['name' => 'material', 'value' => $material];
            }
        }

        if ($candidate['audience'] !== null && in_array('audience', $allowedDetails, true)) {
            $rows[] = ['name' => 'audience', 'value' => $candidate['audience']];
        }

        foreach ($rows as $row) {
            $product->details()->firstOrCreate($row);
        }
    }

    private function cleanupPartialProduct(Product $product): void
    {
        $product->load('images');

        foreach ($product->images as $image) {
            $this->imageService->delete($image);
        }

        $disk = (string) config('catalog.images.disk', 'public');
        $dir = trim((string) config('catalog.images.directory', 'products'), '/')."/{$product->id}";

        if (Storage::disk($disk)->exists($dir)) {
            Storage::disk($disk)->deleteDirectory($dir);
        }

        $product->details()->delete();
        $product->delete();
    }

    /**
     * Convenience wrapper for single-candidate spillover imports.
     *
     * @param  array{
     *     item_id: string,
     *     product_type: string,
     *     category: string,
     *     subcategory: string,
     *     name: string,
     *     short_description: string,
     *     description: string,
     *     brand: string|null,
     *     materials: list<string>,
     *     audience: string|null,
     *     weight_kg: float|null,
     *     length_cm: float|null,
     *     width_cm: float|null,
     *     height_cm: float|null,
     *     images: list<string>,
     * }  $candidate
     */
    private function importCandidate(array $candidate, User $seller, int &$failedDownloads): ?int
    {
        $matrix = $this->downloadCandidateBatchImages([$candidate], $failedDownloads);

        return $this->persistCandidateWithImages($candidate, $matrix[0] ?? [], $seller, $failedDownloads);
    }

    /**
     * Downloads images for up to PREFETCH_PRODUCTS candidates concurrently via
     * Http::pool() (with POOL_CONCURRENCY cap) and up to MAX_DOWNLOAD_RETRIES
     * retry rounds for any failed slots, preserving exact [candidateIdx][imgIdx]
     * ordering so image index 0 is always the main image.
     *
     * @param  list<array{images: list<string>}>  $candidates
     * @return array<int, array<int, string>>
     */
    private function downloadCandidateBatchImages(array $candidates, int &$failedDownloads): array
    {
        $maxPixels = (int) config('catalog.images.max_megapixels', 25) * 1_000_000;
        $maxBytes = (int) config('catalog.images.max_kilobytes', 5120) * 1024;
        $caBundle = $this->windowsCaBundlePath();

        /** @var array<int, array<int, string>> $downloaded */
        $downloaded = [];
        /** @var array<string, array{0: int, 1: int, 2: string}> $pending */
        $pending = [];

        foreach ($candidates as $cIdx => $candidate) {
            $downloaded[$cIdx] = [];

            foreach ($candidate['images'] as $iIdx => $relPath) {
                $pending["c{$cIdx}_i{$iIdx}"] = [
                    $cIdx,
                    $iIdx,
                    self::BASE_URL.'/images/original/'.ltrim($relPath, '/'),
                ];
            }
        }

        for ($attempt = 1; $attempt <= self::MAX_DOWNLOAD_RETRIES && $pending !== []; $attempt++) {
            $responses = Http::pool(static function (Pool $pool) use ($pending, $caBundle): array {
                $requests = [];

                foreach ($pending as $key => [, , $url]) {
                    $req = $pool->as($key)->timeout(30);

                    if ($caBundle !== null) {
                        $req = $req->withOptions(['verify' => $caBundle]);
                    }

                    $requests[] = $req->get($url);
                }

                return $requests;
            }, self::POOL_CONCURRENCY);

            $nextPending = [];

            foreach ($pending as $key => [$cIdx, $iIdx, $url]) {
                $response = $responses[$key] ?? null;
                $savedPath = null;

                if ($response instanceof Response && $response->successful()) {
                    $body = $response->body();

                    if ($body !== '' && strlen($body) <= $maxBytes) {
                        $temp = @tempnam(sys_get_temp_dir(), 'abo_img_');

                        if ($temp !== false) {
                            file_put_contents($temp, $body);
                            $size = @getimagesize($temp);

                            if ($size !== false && ($size[0] * $size[1]) <= $maxPixels && $size[0] >= 100 && $size[1] >= 100) {
                                $savedPath = $temp;
                            } else {
                                @unlink($temp);
                            }
                        }
                    }
                }

                if ($savedPath !== null) {
                    $downloaded[$cIdx][$iIdx] = $savedPath;
                } else {
                    $failedDownloads++;
                    $nextPending[$key] = [$cIdx, $iIdx, $url];
                }
            }

            $pending = $nextPending;

            if ($pending !== [] && $attempt < self::MAX_DOWNLOAD_RETRIES) {
                usleep($attempt * 300_000);
            }
        }

        return $downloaded;
    }

    private function downloadFile(string $url, string $destination, int $timeoutSeconds): void
    {
        $temp = $destination.'.part';

        for ($attempt = 1; $attempt <= self::MAX_DOWNLOAD_RETRIES; $attempt++) {
            try {
                $response = $this->httpClient($timeoutSeconds)->sink($temp)->get($url);

                if ($response->successful() && is_file($temp) && filesize($temp) > 0) {
                    @rename($temp, $destination);

                    return;
                }
            } catch (Throwable) {
                // Retry below.
            }

            if (is_file($temp)) {
                @unlink($temp);
            }

            if ($attempt < self::MAX_DOWNLOAD_RETRIES) {
                usleep($attempt * 500_000);
            }
        }

        throw new RuntimeException("Failed to download {$url} after ".self::MAX_DOWNLOAD_RETRIES.' attempts.');
    }

    /**
     * Ensures one verified demo seller exists for each ABO category, tagged
     * with email `abo.<category>@shopmate.ug`.
     *
     * @param  list<string>  $categories
     * @return array<string, User>
     */
    private function ensureDemoShops(array $categories): array
    {
        $definitions = AboCatalogMap::demoShops();
        $sellers = [];

        foreach ($categories as $category) {
            $meta = $definitions[$category] ?? [
                'name' => 'Aire '.Str::headline($category).' Test Shop',
                'location' => 'Kampala, Uganda',
                'district' => 'Kampala',
                'town' => 'Kampala',
                'description' => 'Demonstration test storefront seeded from ABO.',
            ];

            $email = AboCatalogMap::SELLER_EMAIL_PREFIX.$category.AboCatalogMap::SELLER_EMAIL_DOMAIN;
            $user = User::query()->firstOrCreate(['email' => $email], [
                'name' => $meta['name'],
                'password' => 'password',
            ]);

            if ($user->role !== UserRole::Seller || $user->email_verified_at === null) {
                $user->forceFill([
                    'role' => UserRole::Seller,
                    'email_verified_at' => $user->email_verified_at ?? now(),
                ])->save();
            }

            SellerProfile::query()->firstOrCreate(['user_id' => $user->id], [
                'business_name' => $meta['name'],
                'category' => $category,
                'location' => $meta['location'],
                'district' => $meta['district'],
                'town' => $meta['town'],
                'description' => $meta['description'],
                'is_accepting_brokers' => true,
                'broker_pricing_model' => BrokerPricingModel::Markup,
                'max_markup_percent' => '20.00',
                'is_verified' => true,
                'status' => 'open',
            ]);

            $sellers[$category] = $user;
        }

        return $sellers;
    }

    /**
     * Generates deterministic realistic UGX price and optional compare_at_price
     * (~15% of products discounted by 12%-35%).
     *
     * @return array{0: int, 1: int|null}
     */
    private function generatePriceAndDiscount(string $category, ?string $subcategory, int $seed): array
    {
        [$min, $max, $step] = AboCatalogMap::priceRange($category, $subcategory);

        // Skew slightly toward lower/mid prices using two averaged uniforms (more realistic distribution).
        $u1 = ($seed % 1000) / 1000.0;
        $u2 = (((int) ($seed / 1000)) % 1000) / 1000.0;
        $ratio = ($u1 * $u2 + $u1) / 2.0;

        $rawPrice = $min + (int) round(($max - $min) * $ratio);
        $price = max($step, (int) round($rawPrice / $step) * $step);

        // ~15% of products receive a realistic discount.
        $hasDiscount = (($seed >> 4) % 100) < 15;

        if (! $hasDiscount) {
            return [$price, null];
        }

        $discountPercent = 12 + (($seed >> 11) % 24); // 12% to 35%
        $rawOriginal = (int) round($price / (1.0 - ($discountPercent / 100.0)));
        $compareAt = (int) (ceil($rawOriginal / $step) * $step);

        if ($compareAt <= $price) {
            $compareAt = $price + $step;
        }

        return [$price, $compareAt];
    }

    /**
     * Realistic stock distribution: ~6% out-of-stock (0), ~14% low stock (1-5),
     * ~80% healthy stock (6-120).
     */
    private function generateStock(int $seed): int
    {
        $bucket = ($seed >> 8) % 100;

        if ($bucket < 6) {
            return 0;
        }

        if ($bucket < 20) {
            return 1 + ($seed % 5);
        }

        return 6 + ($seed % 115);
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function extractProductType(array $row): string
    {
        $raw = $row['product_type'] ?? null;

        if (is_string($raw)) {
            return strtoupper(trim($raw));
        }

        if (is_array($raw)) {
            $first = $raw[0] ?? null;

            if (is_array($first) && isset($first['value'])) {
                return strtoupper(trim((string) $first['value']));
            }

            if (is_string($first)) {
                return strtoupper(trim($first));
            }
        }

        return '';
    }

    private function extractEnglishValue(mixed $entries): ?string
    {
        if (! is_array($entries)) {
            return null;
        }

        $preferred = ['en_US', 'en_GB', 'en_CA', 'en_AU', 'en_IN', 'en_AE', 'en_SG'];
        $bestRank = PHP_INT_MAX;
        $bestValue = null;

        foreach ($entries as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $tag = (string) ($entry['language_tag'] ?? '');
            $val = trim((string) ($entry['value'] ?? ''));

            if ($val === '' || ! str_starts_with(strtolower($tag), 'en')) {
                continue;
            }

            $rank = array_search($tag, $preferred, true);
            $score = $rank === false ? 100 : (int) $rank;

            if ($score < $bestRank) {
                $bestRank = $score;
                $bestValue = $val;
            }
        }

        return $bestValue;
    }

    /** @return list<string> */
    private function extractEnglishValues(mixed $entries): array
    {
        if (! is_array($entries)) {
            return [];
        }

        $byTag = [];

        foreach ($entries as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $tag = (string) ($entry['language_tag'] ?? '');
            $val = trim((string) ($entry['value'] ?? ''));

            if ($val === '' || ! str_starts_with(strtolower($tag), 'en') || ! $this->isCleanEnglishText($val)) {
                continue;
            }

            $byTag[$tag][] = $val;
        }

        if ($byTag === []) {
            return [];
        }

        foreach (['en_US', 'en_GB', 'en_CA', 'en_AU', 'en_IN', 'en_AE', 'en_SG'] as $preferred) {
            if (isset($byTag[$preferred])) {
                return array_values(array_unique($byTag[$preferred]));
            }
        }

        return array_values(array_unique(reset($byTag)));
    }

    private function extractNodePaths(mixed $nodes): string
    {
        if (! is_array($nodes)) {
            return '';
        }

        $paths = [];

        foreach ($nodes as $node) {
            if (is_array($node) && isset($node['path'])) {
                $paths[] = (string) $node['path'];
            }
        }

        return implode(' ', $paths);
    }

    private function extractWeightKg(mixed $weights): ?float
    {
        if (! is_array($weights)) {
            return null;
        }

        foreach ($weights as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $source = is_array($entry['normalized_value'] ?? null) ? $entry['normalized_value'] : $entry;
            $val = (float) ($source['value'] ?? 0);
            $unit = strtolower(trim((string) ($source['unit'] ?? '')));

            if ($val <= 0) {
                continue;
            }

            $kg = match ($unit) {
                'kilograms', 'kilogram', 'kg' => $val,
                'grams', 'gram', 'g' => $val / 1000.0,
                'pounds', 'pound', 'lb', 'lbs' => $val * 0.45359237,
                'ounces', 'ounce', 'oz' => $val * 0.0283495,
                'milligrams', 'mg' => $val / 1_000_000.0,
                default => null,
            };

            if ($kg !== null && $kg >= 0.005 && $kg <= 9999.0) {
                return round($kg, 3);
            }
        }

        return null;
    }

    /** @return array{0: float|null, 1: float|null, 2: float|null} */
    private function extractDimensionsCm(mixed $dimensions): array
    {
        if (! is_array($dimensions)) {
            return [null, null, null];
        }

        $convert = static function (mixed $axis): ?float {
            if (! is_array($axis)) {
                return null;
            }

            $source = is_array($axis['normalized_value'] ?? null) ? $axis['normalized_value'] : $axis;
            $val = (float) ($source['value'] ?? 0);
            $unit = strtolower(trim((string) ($source['unit'] ?? '')));

            if ($val <= 0) {
                return null;
            }

            $cm = match ($unit) {
                'centimeters', 'centimeter', 'cm' => $val,
                'millimeters', 'millimeter', 'mm' => $val / 10.0,
                'inches', 'inch', 'in' => $val * 2.54,
                'feet', 'foot', 'ft' => $val * 30.48,
                'meters', 'meter', 'm' => $val * 100.0,
                default => null,
            };

            return ($cm !== null && $cm >= 0.1 && $cm <= 9999.0) ? round($cm, 2) : null;
        };

        return [
            $convert($dimensions['length'] ?? null),
            $convert($dimensions['width'] ?? null),
            $convert($dimensions['height'] ?? null),
        ];
    }

    /**
     * @param  list<string>  $bullets
     * @param  array<string, string|null>  $attributes
     * @return array{0: string, 1: string}
     */
    private function buildDescriptions(string $title, ?string $rawDescription, array $bullets, array $attributes): array
    {
        $sections = [];
        $cleanDesc = $rawDescription !== null ? $this->cleanText($rawDescription) : '';

        if ($cleanDesc !== '' && $this->isCleanEnglishText($cleanDesc)) {
            $sections[] = $cleanDesc;
        }

        $cleanBullets = [];

        foreach (array_slice($bullets, 0, 8) as $bullet) {
            $cleaned = $this->cleanText($bullet);

            if ($cleaned !== '' && mb_strlen($cleaned) >= 3) {
                $cleanBullets[] = '- '.$cleaned;
            }
        }

        if ($cleanBullets !== []) {
            $sections[] = "Key features:\n".implode("\n", $cleanBullets);
        }

        $specLines = [];

        foreach ($attributes as $label => $value) {
            if ($value !== null && trim($value) !== '') {
                $specLines[] = "{$label}: {$value}";
            }
        }

        if ($specLines !== []) {
            $sections[] = "Specifications:\n".implode("\n", $specLines);
        }

        $description = trim(implode("\n\n", $sections));

        if ($description === '') {
            $description = $title;
        }

        $description = Str::limit($description, 4950, '...');

        $shortSource = $cleanBullets !== []
            ? ltrim($cleanBullets[0], '- ')
            : ($cleanDesc !== '' ? $cleanDesc : $title);
        // products.short_description holds 160 characters, and Str::limit adds its ending after the limit.
        $shortDescription = Str::limit($shortSource, 157, '...');

        return [$shortDescription, $description];
    }

    private function cleanText(string $text): string
    {
        $decoded = html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $collapsed = preg_replace('/\s+/u', ' ', $decoded);

        return trim((string) ($collapsed ?? $decoded));
    }

    /**
     * Rejects non-Latin / heavily corrupted titles or descriptions so all
     * seeded catalog copy is clean English.
     */
    private function isCleanEnglishText(string $text): bool
    {
        $trimmed = trim($text);

        if ($trimmed === '') {
            return false;
        }

        // Reject CJK, Arabic, Hebrew, Cyrillic, Devanagari, Thai, etc.
        if (preg_match('/[\x{0400}-\x{04FF}\x{0590}-\x{06FF}\x{0900}-\x{0E7F}\x{3040}-\x{30FF}\x{4E00}-\x{9FFF}\x{AC00}-\x{D7AF}]/u', $trimmed) === 1) {
            return false;
        }

        // Must contain standard ASCII letters.
        return preg_match('/[A-Za-z]{2,}/', $trimmed) === 1;
    }

    /**
     * Creates a normalized stem from product title + brand to catch near-duplicate
     * variants (different colors, sizes, pack counts, model suffixes).
     */
    private function normalizeTitleStem(string $title, string $brand): string
    {
        $lower = strtolower($title);

        if ($brand !== '') {
            $lower = str_replace(strtolower($brand), ' ', $lower);
        }

        // Strip parentheticals, measurements, pack counts, sizes and common color words.
        $lower = (string) preg_replace('/\([^)]*\)/', ' ', $lower);
        $lower = (string) preg_replace('/\b\d+(\.\d+)?\s*(inch|inches|in|cm|mm|ft|oz|lb|lbs|kg|g|ml|l|pack|pk|count|ct|piece|pieces|pcs|gb|tb|mah|w|v)\b/i', ' ', $lower);
        $lower = (string) preg_replace('/\b(black|white|red|blue|green|yellow|pink|purple|orange|brown|gray|grey|silver|gold|beige|navy|ivory|cream|tan|khaki|teal|turquoise|maroon|burgundy|charcoal|clear|transparent|multicolor|multi|small|medium|large|xl|xxl|xs|s|m|l|mini|plus|pro|max)\b/i', ' ', $lower);
        $lower = (string) preg_replace('/[^a-z0-9\s]/', ' ', $lower);
        $tokens = array_values(array_filter(
            explode(' ', $lower),
            static fn (string $token): bool => strlen($token) >= 2 && ! ctype_digit($token),
        ));

        return implode(' ', array_slice($tokens, 0, 5));
    }

    /**
     * @param  array<string, int>  $counts
     * @param  array<string, int>  $limits
     */
    private function allPoolsFull(array $counts, array $limits): bool
    {
        foreach ($limits as $slug => $limit) {
            if (($counts[$slug] ?? 0) < $limit) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<string, int>  $neededByCategory
     * @param  array<string, int>  $existingByCategory
     * @param  array<string, list<array<string, mixed>>>  $pools
     * @return array<string, int>
     */
    private function rebalanceNeeds(
        array $neededByCategory,
        array $existingByCategory,
        array $pools,
        int $maxPerCategory,
        int $remainingGlobal,
    ): array {
        $adjusted = [];
        $shortfall = 0;

        foreach ($neededByCategory as $slug => $need) {
            $available = count($pools[$slug] ?? []);
            $take = min($need, $available);
            $adjusted[$slug] = $take;
            $shortfall += ($need - $take);
        }

        while ($shortfall > 0 && array_sum($adjusted) < $remainingGlobal) {
            $progressed = false;

            foreach ($adjusted as $slug => $currentNeed) {
                if ($shortfall <= 0) {
                    break;
                }

                $have = $existingByCategory[$slug] ?? 0;
                $available = count($pools[$slug] ?? []);

                if (($have + $currentNeed) < $maxPerCategory && $currentNeed < $available) {
                    $adjusted[$slug]++;
                    $shortfall--;
                    $progressed = true;
                }
            }

            if (! $progressed) {
                break;
            }
        }

        return $adjusted;
    }

    /**
     * Scales per-category remaining needs to a single batch limit while keeping
     * category proportions balanced.
     *
     * @param  array<string, int>  $neededByCategory
     * @return array<string, int>
     */
    private function scaleRunTargets(array $neededByCategory, int $batchLimit): array
    {
        $totalNeeded = array_sum($neededByCategory);

        if ($totalNeeded <= $batchLimit) {
            return $neededByCategory;
        }

        $scaled = [];
        $remainders = [];
        $assigned = 0;

        foreach ($neededByCategory as $slug => $need) {
            if ($need <= 0) {
                $scaled[$slug] = 0;

                continue;
            }

            $exact = ($batchLimit * $need) / $totalNeeded;
            $base = min($need, (int) floor($exact));
            $scaled[$slug] = $base;
            $remainders[$slug] = $exact - $base;
            $assigned += $base;
        }

        arsort($remainders);

        while ($assigned < $batchLimit) {
            $progressed = false;

            foreach (array_keys($remainders) as $slug) {
                if ($assigned >= $batchLimit) {
                    break;
                }

                if ($scaled[$slug] < $neededByCategory[$slug]) {
                    $scaled[$slug]++;
                    $assigned++;
                    $progressed = true;
                }
            }

            if (! $progressed) {
                break;
            }
        }

        return $scaled;
    }

    /**
     * @return array{
     *     created: int,
     *     existing: int,
     *     total_abo_products: int,
     *     images_stored: int,
     *     total_abo_images: int,
     *     failed_image_downloads: int,
     *     replaced_products: int,
     *     skipped_existing: int,
     *     by_category: array<string, int>,
     *     dry_run: bool,
     * }
     */
    private function summary(
        int $created,
        int $existing,
        int $imagesStored,
        int $failedDownloads,
        int $replacedProducts,
        int $skippedExisting,
        bool $dryRun,
    ): array {
        $aboQuery = Product::query()
            ->where('slug', 'like', AboCatalogMap::SLUG_PREFIX.'%')
            ->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%');

        $totalAboProducts = (clone $aboQuery)->count();
        $totalAboImages = ProductImage::query()
            ->whereIn('product_id', (clone $aboQuery)->select('id'))
            ->count();

        /** @var array<string, int> $byCategory */
        $byCategory = (clone $aboQuery)
            ->selectRaw('category, COUNT(*) as total')
            ->groupBy('category')
            ->orderByDesc('total')
            ->pluck('total', 'category')
            ->map(static fn (mixed $count): int => (int) $count)
            ->all();

        return [
            'created' => $created,
            'existing' => $existing,
            'total_abo_products' => $totalAboProducts,
            'images_stored' => $imagesStored,
            'total_abo_images' => $totalAboImages,
            'failed_image_downloads' => $failedDownloads,
            'replaced_products' => $replacedProducts,
            'skipped_existing' => $skippedExisting,
            'by_category' => $byCategory,
            'dry_run' => $dryRun,
        ];
    }

    private function httpClient(int $timeoutSeconds): PendingRequest
    {
        $request = Http::timeout($timeoutSeconds);
        $caBundle = $this->windowsCaBundlePath();

        return $caBundle !== null ? $request->withOptions(['verify' => $caBundle]) : $request;
    }

    private function windowsCaBundlePath(): ?string
    {
        $configured = trim((string) ini_get('curl.cainfo')) !== ''
            || trim((string) ini_get('openssl.cafile')) !== ''
            || trim((string) getenv('SSL_CERT_FILE')) !== '';

        if (! $configured && PHP_OS_FAMILY === 'Windows') {
            foreach ([
                'C:/xampp/apache/bin/curl-ca-bundle.crt',
                'C:/xampp/php/extras/ssl/cacert.pem',
                base_path('vendor/composer/ca-bundle/res/cacert.pem'),
            ] as $candidate) {
                if (is_file($candidate)) {
                    return $candidate;
                }
            }
        }

        return null;
    }

    private function detectMimeType(string $path): string
    {
        $info = @getimagesize($path);

        return is_array($info) ? $info['mime'] : 'image/jpeg';
    }

    private function ensureDirectory(string $path): void
    {
        if (! is_dir($path) && ! @mkdir($path, 0755, true) && ! is_dir($path)) {
            throw new RuntimeException("Unable to create cache directory: {$path}");
        }
    }

    /** @param  null|callable(string): void  $progress */
    private function report(?callable $progress, string $message): void
    {
        if ($progress !== null) {
            $progress($message);
        }
    }
}
