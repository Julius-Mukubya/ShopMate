<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\SellerProfile;
use App\Models\ShopFollow;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ShopDirectoryTest extends TestCase
{
    use RefreshDatabase;

    /** @param array<string, mixed> $profile */
    private function shop(string $name, int $products, array $profile = []): User
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create([
            'user_id' => $seller->id, 'business_name' => $name, 'category' => 'fashion',
            'location' => 'Nakawa, Kampala', ...$profile,
        ]);

        for ($i = 1; $i <= $products; $i++) {
            $seller->products()->create([
                'name' => "{$name} item {$i}", 'category' => 'fashion', 'price' => '10000.00', 'status' => ProductStatus::Approved,
            ]);
        }

        return $seller;
    }

    /** @return list<string> */
    private function names(string $url): array
    {
        $names = [];
        $this->get($url)->assertOk()->assertInertia(function (Assert $page) use (&$names): void {
            $names = array_column($page->toArray()['props']['shops']['data'], 'name');
        });

        return $names;
    }

    public function test_filters_narrow_shops_and_small_shops_come_last(): void
    {
        $this->shop('Tiny Boutique', 1);
        $this->shop('Big Boutique', 5, ['is_verified' => true]);
        $this->shop('Gulu Grains', 4, ['category' => 'groceries', 'location' => 'Gulu', 'is_accepting_brokers' => true]);

        // Sorted by most products, but the one-product shop still goes last.
        $this->assertSame(['Big Boutique', 'Gulu Grains', 'Tiny Boutique'], $this->names('/suppliers?sort=products'));
        $this->assertSame(['Big Boutique', 'Tiny Boutique'], $this->names('/suppliers?category=fashion&sort=products'));
        $this->assertSame(['Gulu Grains'], $this->names('/suppliers?location=Gulu'));
        $this->assertSame(['Big Boutique'], $this->names('/suppliers?verified=1'));
        $this->assertSame(['Gulu Grains'], $this->names('/suppliers?brokers=1'));
        $this->assertSame(['Gulu Grains'], $this->names('/suppliers?search=grains'));
        // Unknown values are ignored.
        $this->assertCount(3, $this->names('/suppliers?location=Atlantis&category=nope'));
    }

    public function test_featured_and_new_shops_show_only_without_filters(): void
    {
        $this->shop('Big Boutique', 3, ['is_verified' => true]);
        $this->shop('Unverified Shop', 3);

        $this->get('/suppliers')->assertInertia(fn (Assert $page) => $page
            ->has('featured', 1)
            ->where('featured.0.name', 'Big Boutique')
            ->has('newShops', 2));

        $this->get('/suppliers?verified=1')->assertInertia(fn (Assert $page) => $page
            ->has('featured', 0)
            ->has('newShops', 0));
    }

    public function test_shoppers_follow_and_unfollow_shops(): void
    {
        $seller = $this->shop('Big Boutique', 3);
        $buyer = User::factory()->create();

        $this->post(route('shops.follow', $seller->id))->assertRedirect(route('login'));

        $this->actingAs($buyer)->post(route('shops.follow', $seller->id))->assertRedirect();
        $this->get('/suppliers')->assertInertia(fn (Assert $page) => $page->where('following', [$seller->id]));

        $this->actingAs($buyer)->post(route('shops.follow', $seller->id));
        $this->assertSame(0, ShopFollow::query()->count());

        $this->actingAs($buyer)->post(route('shops.follow', 99999))->assertNotFound();
    }

    public function test_sellers_upload_a_logo_that_replaces_the_old_one(): void
    {
        Storage::fake('public');
        $seller = $this->shop('Big Boutique', 1);

        $this->actingAs($seller)->post(route('seller.store-logo.update'), [
            'logo' => UploadedFile::fake()->image('logo.png', 800, 800),
        ])->assertSessionHasNoErrors();
        $first = SellerProfile::query()->firstOrFail()->logo_path;
        Storage::disk('public')->assertExists((string) $first);
        $this->assertSame(320, getimagesizefromstring(Storage::disk('public')->get((string) $first))[0]);

        $this->actingAs($seller)->post(route('seller.store-logo.update'), [
            'logo' => UploadedFile::fake()->image('new.png', 200, 200),
        ]);
        Storage::disk('public')->assertMissing((string) $first);

        $this->get('/suppliers')->assertInertia(fn (Assert $page) => $page->whereType('shops.data.0.logo', 'string'));
    }
}
