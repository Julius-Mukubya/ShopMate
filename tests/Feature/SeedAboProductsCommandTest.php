<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\AboProductSeederService;
use App\Support\Abo\AboCatalogMap;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SeedAboProductsCommandTest extends TestCase
{
    use RefreshDatabase;

    private string $cacheDir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->cacheDir = sys_get_temp_dir().DIRECTORY_SEPARATOR.'shopmate_abo_test_'.uniqid('', true);
        mkdir($this->cacheDir, 0755, true);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->cacheDir)) {
            foreach (glob($this->cacheDir.DIRECTORY_SEPARATOR.'*') ?: [] as $file) {
                if (is_file($file)) {
                    @unlink($file);
                }
            }
            @rmdir($this->cacheDir);
        }

        parent::tearDown();
    }

    public function test_it_refuses_to_seed_or_purge_in_production(): void
    {
        $this->app->detectEnvironment(static fn (): string => 'production');

        $this->artisan('shopmate:seed-abo-products', ['--count' => 5])
            ->assertExitCode(1);

        $this->artisan('shopmate:seed-abo-products', ['--purge' => true])
            ->assertExitCode(1);
    }

    public function test_it_seeds_filtered_products_stores_main_image_first_is_idempotent_and_purges_cleanly(): void
    {
        Storage::fake('public');

        $validPng = $this->makeTestPng(300, 300);

        // Create a non-ABO product to verify --purge never touches regular products.
        $regularSeller = User::factory()->create(['role' => UserRole::Seller]);
        $regularProduct = $regularSeller->products()->create([
            'name' => 'Regular Store Product',
            'category' => 'fashion',
            'slug' => 'regular-store-product',
            'description' => 'Regular product.',
            'price' => '50000.00',
            'stock_quantity' => 10,
            'status' => ProductStatus::Approved,
            'visibility' => 'public',
        ]);

        $this->writeCachedMetadata([
            // Valid product 1 (Home & Living)
            $this->aboRow('B001HOME01', 'CHAIR', 'Modern Oak Dining Chair', 'Solid wood dining chair with cushioned seat.', 'IMG_HOME_1A', ['IMG_HOME_1B', 'IMG_HOME_1C']),
            // Near-duplicate of product 1 (different color only) -> must be skipped
            $this->aboRow('B001HOME02', 'CHAIR', 'Modern Oak Dining Chair Black', 'Solid wood dining chair in black finish.', 'IMG_HOME_2A', ['IMG_HOME_2B']),
            // Non-English title -> must be skipped
            [
                'item_id' => 'B001NONEN1',
                'product_type' => [['value' => 'SHOES']],
                'item_name' => [['language_tag' => 'de_DE', 'value' => 'Laufschuhe Herren']],
                'bullet_point' => [['language_tag' => 'de_DE', 'value' => 'Bequeme Schuhe']],
                'main_image_id' => 'IMG_SHOE_1A',
                'other_image_id' => ['IMG_SHOE_1B'],
            ],
            // Only 1 image -> must be skipped
            $this->aboRow('B001ONEIMG', 'HANDBAG', 'Single Photo Leather Tote', 'Tote bag with only one photo.', 'IMG_BAG_1A', []),
            // Broken main image -> must fail retries and be replaced by B001FASH02
            $this->aboRow('B001FASH01', 'SHOES', 'Broken Photo Running Sneaker', 'Lightweight running sneaker.', 'IMG_BROKEN', ['IMG_SHOE_1B']),
            // Replacement valid product (Fashion)
            $this->aboRow('B001FASH02', 'HANDBAG', 'Classic Leather Crossbody Bag', 'Compact everyday crossbody handbag with brass clasp.', 'IMG_SHOE_1A', ['IMG_SHOE_1B']),
            // Valid product (Electronics)
            $this->aboRow('B001ELEC01', 'HEADPHONES', 'Wireless Over-Ear Studio Headphones', 'Active noise cancelling wireless headphones with 30-hour battery. '.str_repeat('Comfortable cushioned ear cups for long listening sessions. ', 6), 'IMG_ELEC_1A', ['IMG_ELEC_1B', 'IMG_ELEC_1C']),
        ], [
            'IMG_HOME_1A' => '11/11111111.png',
            'IMG_HOME_1B' => '11/11111112.png',
            'IMG_HOME_1C' => '11/11111113.png',
            'IMG_HOME_2A' => '12/12121211.png',
            'IMG_HOME_2B' => '12/12121212.png',
            'IMG_BAG_1A' => '21/21212121.png',
            'IMG_BROKEN' => '99/99999999.png',
            'IMG_SHOE_1A' => '22/22222221.png',
            'IMG_SHOE_1B' => '22/22222222.png',
            'IMG_ELEC_1A' => '33/33333331.png',
            'IMG_ELEC_1B' => '33/33333332.png',
            'IMG_ELEC_1C' => '33/33333333.png',
        ]);

        Http::fake([
            '*/images/original/99/99999999.png' => Http::response('Not found', 404),
            '*/images/original/*' => Http::response($validPng, 200, ['Content-Type' => 'image/png']),
        ]);

        $this->artisan('shopmate:seed-abo-products', [
            '--count' => 3,
            '--cache-dir' => $this->cacheDir,
        ])->assertExitCode(0);

        $aboProducts = Product::query()
            ->where('slug', 'like', AboCatalogMap::SLUG_PREFIX.'%')
            ->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%')
            ->with(['images', 'details'])
            ->get();

        // MariaDB refuses text longer than the column (160); SQLite does not, so check the length here.
        foreach ($aboProducts as $seeded) {
            $this->assertLessThanOrEqual(160, mb_strlen((string) $seeded->short_description), $seeded->sku.' short description is too long for its column.');
        }

        $this->assertSame(
            ['ABO-B001ELEC01', 'ABO-B001FASH02', 'ABO-B001HOME01'],
            $aboProducts->pluck('sku')->sort()->values()->all(),
        );
        $this->assertCount(3, $aboProducts);

        foreach ($aboProducts as $product) {
            $this->assertGreaterThanOrEqual(2, $product->images->count());
            $this->assertTrue($product->images->first()->is_primary);
            $this->assertSame(1, $product->images->first()->position);
            $this->assertSame('public', $product->images->first()->disk);
            Storage::disk('public')->assertExists($product->images->first()->path);
            Storage::disk('public')->assertExists($product->images->first()->thumbnail_path);
            $this->assertGreaterThan(0, (float) $product->price);
            $this->assertNotNull($product->details->firstWhere('name', 'brand'));
        }

        // Rerunning must be idempotent and create zero duplicates.
        $this->artisan('shopmate:seed-abo-products', [
            '--count' => 3,
            '--cache-dir' => $this->cacheDir,
        ])->assertExitCode(0);

        $this->assertSame(
            3,
            Product::query()->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%')->count(),
        );

        // Single-command purge removes all ABO products, images, and ABO sellers, keeping regular products.
        $storedPaths = $aboProducts->flatMap(fn (Product $p) => $p->images->pluck('path'))->all();

        $this->artisan('shopmate:seed-abo-products', ['--purge' => true])
            ->assertExitCode(0);

        $this->assertSame(0, Product::query()->where('sku', 'like', AboCatalogMap::SKU_PREFIX.'%')->count());
        $this->assertSame(0, User::query()->where('email', 'like', 'abo.%@shopmate.ug')->count());
        $this->assertSame(0, SellerProfile::query()->whereIn('business_name', array_column(AboCatalogMap::demoShops(), 'name'))->count());
        $this->assertDatabaseHas('products', ['id' => $regularProduct->id]);

        foreach ($storedPaths as $path) {
            Storage::disk('public')->assertMissing($path);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, string>  $images
     */
    private function writeCachedMetadata(array $rows, array $images): void
    {
        $csvLines = ['image_id,height,width,path'];

        foreach ($images as $id => $path) {
            $csvLines[] = "{$id},600,600,{$path}";
        }

        file_put_contents(
            $this->cacheDir.DIRECTORY_SEPARATOR.'images.csv.gz',
            (string) gzencode(implode("\n", $csvLines)."\n"),
        );

        $jsonl = implode("\n", array_map(static fn (array $r): string => (string) json_encode($r), $rows))."\n";

        file_put_contents(
            $this->cacheDir.DIRECTORY_SEPARATOR.'listings_0.json.gz',
            (string) gzencode($jsonl),
        );

        // Empty remaining shards so the seeder never makes live network calls in the test.
        foreach (array_slice(AboProductSeederService::SHARDS, 1) as $shard) {
            file_put_contents(
                $this->cacheDir.DIRECTORY_SEPARATOR."listings_{$shard}.json.gz",
                (string) gzencode(''),
            );
        }
    }

    /**
     * @param  list<string>  $otherImageIds
     * @return array<string, mixed>
     */
    private function aboRow(
        string $itemId,
        string $productType,
        string $title,
        string $bullet,
        string $mainImageId,
        array $otherImageIds,
    ): array {
        return [
            'item_id' => $itemId,
            'domain_name' => 'amazon.com',
            'product_type' => [['value' => $productType]],
            'item_name' => [['language_tag' => 'en_US', 'value' => $title]],
            'brand' => [['language_tag' => 'en_US', 'value' => 'TestBrand']],
            'bullet_point' => [['language_tag' => 'en_US', 'value' => $bullet]],
            'material' => [['language_tag' => 'en_US', 'value' => 'Wood']],
            'main_image_id' => $mainImageId,
            'other_image_id' => $otherImageIds,
        ];
    }

    private function makeTestPng(int $width, int $height): string
    {
        $img = imagecreatetruecolor($width, $height);
        imagefill($img, 0, 0, (int) imagecolorallocate($img, 60, 120, 180));
        ob_start();
        imagepng($img);

        return (string) ob_get_clean();
    }
}
