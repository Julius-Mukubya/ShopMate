<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Banner;
use App\Models\Campaign;
use App\Models\FeaturedPlacement;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Homepage Management: one banner system, scheduling, featured products and shops, featured campaigns. */
class HomepageManagementTest extends TestCase
{
    use RefreshDatabase;

    private const BASE = '/admin/operations/homepage';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->travelTo('2026-12-10 10:00:00');
    }

    private function staff(UserRole $role = UserRole::Operations): User
    {
        return User::factory()->create(['role' => $role]);
    }

    /** @return array<string, mixed> */
    private function form(array $extra = []): array
    {
        return [
            'kind' => 'custom', 'title' => 'Big sale', 'subtitle' => 'Everything goes', 'cta_label' => 'Shop now', 'link_url' => '/products',
            'placement' => 'carousel', 'theme' => 'royal', 'is_active' => '1',
            'image' => UploadedFile::fake()->image('b.png', 1200, 600), ...$extra,
        ];
    }

    private function homeBanners(): array
    {
        $found = [];
        $this->get('/')->assertOk()->assertInertia(function (Assert $page) use (&$found): void {
            $found = $page->toArray()['props']['banners'];
        });

        return $found;
    }

    private function clearBanners(): void
    {
        Banner::query()->delete();
    }

    private function published(string $name, ?User $seller = null, array $extra = []): Product
    {
        $seller ??= User::factory()->create(['role' => UserRole::Seller]);
        $product = $seller->products()->create(['name' => $name, 'price' => '50000.00', 'status' => ProductStatus::Approved, ...$extra]);
        $product->images()->create(['path' => "products/{$product->id}/a.webp", 'thumbnail_path' => "products/{$product->id}/t.webp", 'disk' => 'public', 'is_primary' => true, 'position' => 0]);

        return $product;
    }

    public function test_only_operations_and_superadmin_manage_the_homepage(): void
    {
        foreach ([UserRole::Customer, UserRole::Seller, UserRole::Support, UserRole::Finance] as $role) {
            $this->actingAs($this->staff($role))->getJson(self::BASE)->assertForbidden();
            $this->actingAs($this->staff($role))->postJson(self::BASE.'/banners', $this->form())->assertForbidden();
        }

        foreach ([UserRole::Operations, UserRole::Superadmin] as $role) {
            $this->actingAs($this->staff($role))->getJson(self::BASE)->assertOk();
        }

        auth()->logout();
        $this->postJson(self::BASE.'/banners', $this->form())->assertUnauthorized();
    }

    public function test_existing_banners_are_kept_and_the_built_in_ones_become_records(): void
    {
        // The migration has run: the six built-in banners are ordinary records.
        $this->assertSame(6, Banner::query()->count());
        $this->assertSame(4, Banner::query()->where('placement', 'carousel')->count());

        // An older installation: a staff override of a slot, a switched-off override and the old banner list.
        $this->clearBanners();
        Banner::query()->create(['placement' => 'hero:fashion', 'title' => 'Style for all', 'link_url' => '/category/fashion', 'image_path' => 'banners/mine.webp', 'is_active' => true]);
        Banner::query()->create(['placement' => 'hero:electronics', 'title' => 'Off', 'image_path' => 'banners/off.webp', 'is_active' => false]);
        Banner::query()->create(['placement' => 'home_hero', 'title' => 'Old list banner', 'link_url' => '/products', 'position' => 2, 'is_active' => false]);

        (require database_path('migrations/2026_12_21_000001_unify_homepage_banners.php'))->up();
        // Running it again changes nothing.
        (require database_path('migrations/2026_12_21_000001_unify_homepage_banners.php'))->up();

        $fashion = Banner::query()->where('image_path', 'banners/mine.webp')->firstOrFail();
        $this->assertSame(['secondary-top', 'Style for all', '/category/fashion', true], [$fashion->placement, $fashion->title, $fashion->link_url, $fashion->is_active]);

        $off = Banner::query()->where('image_path', 'banners/off.webp')->firstOrFail();
        $this->assertFalse($off->is_active);
        $this->assertSame('secondary-bottom', $off->placement);
        // The switched-off override used to show the built-in banner; that stays public.
        $this->assertSame(1, Banner::query()->where('placement', 'secondary-bottom')->where('is_active', true)->count());

        $old = Banner::query()->where('title', 'Old list banner')->firstOrFail();
        $this->assertSame('carousel', $old->placement);
        $this->assertFalse($old->is_active);
        $this->assertSame(4, Banner::query()->where('placement', 'carousel')->where('title', '!=', 'Old list banner')->count());
        $this->assertSame(0, Banner::query()->where('placement', 'like', 'hero:%')->orWhere('placement', 'home_hero')->count());
    }

    public function test_staff_create_edit_and_delete_a_banner_with_a_picture(): void
    {
        $this->clearBanners();
        $admin = $this->staff();

        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form())->assertOk()->assertJsonPath('banners.0.title', 'Big sale');
        $banner = Banner::query()->firstOrFail();
        Storage::disk('public')->assertExists((string) $banner->image_path);
        $first = $banner->image_path;

        $this->actingAs($admin)->postJson(self::BASE."/banners/{$banner->id}", $this->form(['title' => 'Bigger sale', 'image' => UploadedFile::fake()->image('c.png', 1200, 600)]))->assertOk();
        $banner->refresh();
        $this->assertSame('Bigger sale', $banner->title);
        Storage::disk('public')->assertMissing((string) $first);
        Storage::disk('public')->assertExists((string) $banner->image_path);

        $this->assertDatabaseHas('admin_actions', ['action' => 'banner_changed']);

        // A picture another banner still uses is never removed.
        $path = $banner->image_path;
        Banner::query()->create(['placement' => 'carousel', 'title' => 'Shares', 'image_path' => $path, 'link_url' => '/', 'is_active' => false]);
        $this->actingAs($admin)->deleteJson(self::BASE."/banners/{$banner->id}")->assertOk();
        $this->assertDatabaseMissing('banners', ['id' => $banner->id]);
        Storage::disk('public')->assertExists((string) $path);

        $other = Banner::query()->firstOrFail();
        $this->actingAs($admin)->deleteJson(self::BASE."/banners/{$other->id}")->assertOk();
        Storage::disk('public')->assertMissing((string) $path);
    }

    public function test_links_must_stay_on_this_site_and_a_banner_needs_a_picture_to_go_live(): void
    {
        $admin = $this->staff();

        foreach (['https://evil.example/x', '//evil.example', 'javascript:alert(1)', 'products'] as $link) {
            $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['link_url' => $link]))->assertUnprocessable()->assertJsonValidationErrors('link_url');
        }

        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['image' => null]))->assertUnprocessable()->assertJsonValidationErrors('image');
        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['theme' => 'neon']))->assertUnprocessable();
        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['starts_on' => '2026-12-20', 'ends_on' => '2026-12-10']))->assertUnprocessable()->assertJsonValidationErrors('ends_on');
    }

    public function test_a_switched_off_banner_disappears_and_nothing_built_in_replaces_it(): void
    {
        $admin = $this->staff();
        $before = $this->homeBanners();
        $this->assertCount(4, $before['carousel']);
        $this->assertNotNull($before['top']);

        Banner::query()->update(['is_active' => false]);
        $after = $this->homeBanners();

        $this->assertSame([], $after['carousel']);
        $this->assertNull($after['top']);
        $this->assertNull($after['bottom']);
        // Search and the shortcuts live outside the banners; the page still renders.
        $this->get('/')->assertOk();

        $this->actingAs($admin)->getJson(self::BASE)->assertJsonPath('banners.0.showing', false)->assertJsonPath('banners.0.reason', 'Switched off.');
    }

    public function test_scheduling_starts_and_stops_a_banner_without_anyone_switching_it(): void
    {
        $this->clearBanners();
        $make = fn (string $title, array $extra = []) => Banner::query()->create(['placement' => 'carousel', 'title' => $title, 'link_url' => '/products', 'art' => 'products-primary', 'is_active' => true, ...$extra]);
        $make('Always');
        $make('Starts later', ['starts_on' => '2026-12-12']);
        $make('Ended', ['ends_on' => '2026-12-09']);
        $make('Last day', ['ends_on' => '2026-12-10']);

        $titles = fn (): array => array_column($this->homeBanners()['carousel'], 'heading');
        $this->assertEqualsCanonicalizing(['Always', 'Last day'], $titles());

        $this->travelTo('2026-12-12 00:30:00');
        $this->assertEqualsCanonicalizing(['Always', 'Starts later'], $titles());

        $admin = $this->staff();
        $reasons = collect($this->actingAs($admin)->getJson(self::BASE)->json('banners'))->pluck('reason', 'title');
        $this->assertStringStartsWith('Ended on', (string) $reasons['Ended']);
    }

    public function test_placements_and_order(): void
    {
        $this->clearBanners();
        $make = fn (string $title, string $placement, int $position, bool $on = true) => Banner::query()->create([
            'placement' => $placement, 'title' => $title, 'link_url' => '/products', 'art' => 'slide-shops', 'position' => $position, 'is_active' => $on,
        ]);
        $make('Second', 'carousel', 2);
        $make('First', 'carousel', 1);
        $make('Top off', 'secondary-top', 1, false);
        $make('Top first on', 'secondary-top', 2);
        $make('Top later on', 'secondary-top', 3);

        $banners = $this->homeBanners();
        $this->assertSame(['First', 'Second'], array_column($banners['carousel'], 'heading'));
        $this->assertSame('Top first on', $banners['top']['heading']);
        $this->assertNull($banners['bottom']);

        $admin = $this->staff();
        $ids = Banner::query()->where('placement', 'carousel')->orderBy('position')->pluck('id')->all();
        $this->actingAs($admin)->postJson(self::BASE.'/banners/order', ['placement' => 'carousel', 'ids' => array_reverse($ids)])->assertOk();
        $this->assertSame(['Second', 'First'], array_column($this->homeBanners()['carousel'], 'heading'));

        // Only the first eligible banner of a promotional place shows; the admin screen says why the others do not.
        $rows = collect($this->actingAs($admin)->getJson(self::BASE)->json('banners'))->keyBy('title');
        $this->assertTrue($rows['Top first on']['showing']);
        $this->assertFalse($rows['Top later on']['showing']);
        $this->assertStringContainsString('first', (string) $rows['Top later on']['reason']);
    }

    public function test_an_empty_placement_is_left_out_without_error(): void
    {
        $this->clearBanners();
        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('banners.carousel', [])->where('banners.top', null)->where('banners.bottom', null));
    }

    public function test_featured_products_follow_the_publication_rules_and_the_staff_order(): void
    {
        $admin = $this->staff();
        $a = $this->published('Alpha');
        $b = $this->published('Beta');
        $hidden = $this->published('Pending', null, ['status' => ProductStatus::PendingReview]);
        $private = $this->published('Private', null, ['visibility' => 'private']);
        $suspended = $this->published('Suspended shop');
        $suspended->seller->forceFill(['suspended_at' => now()])->save();

        foreach ([$b, $a, $hidden, $private, $suspended] as $product) {
            $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'product', 'id' => $product->id]);
        }
        // Featuring is refused for something that cannot be shown at all.
        $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'product', 'id' => 999999])->assertUnprocessable();
        // The same product cannot be listed twice.
        $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'product', 'id' => $a->id])->assertOk();
        $this->assertSame(2, FeaturedPlacement::query()->where('subject_type', 'product')->count());

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('featured.0.name', 'Beta')->where('featured.1.name', 'Alpha')->has('featured', 2));

        // A featured product is not repeated in the other rows.
        $this->get('/')->assertInertia(function (Assert $page): void {
            $props = $page->toArray()['props'];
            $others = [...array_column($props['deals'], 'id'), ...array_column($props['products'], 'id'), ...array_column($props['madeInUganda'], 'id')];
            $this->assertSame([], array_values(array_intersect(array_column($props['featured'], 'id'), $others)));
        });

        // Pause the shop of one: it drops out although it is still selected.
        $a->seller->sellerProfile()->create(['business_name' => 'Alpha shop', 'status' => 'paused']);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('featured', 1)->where('featured.0.name', 'Beta'));

        $rows = $this->actingAs($admin)->getJson(self::BASE)->json('featuredProducts');
        $this->assertFalse($rows[1]['showing']);
        $this->assertNotNull($rows[1]['reason']);
    }

    public function test_featured_products_can_be_removed_and_reordered(): void
    {
        $admin = $this->staff();
        $a = $this->published('Alpha');
        $b = $this->published('Beta');
        $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'product', 'id' => $a->id]);
        $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'product', 'id' => $b->id]);
        $ids = FeaturedPlacement::query()->orderBy('position')->pluck('id')->all();

        $this->actingAs($admin)->postJson(self::BASE.'/featured/order', ['type' => 'product', 'ids' => array_reverse($ids)])->assertOk();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('featured.0.name', 'Beta'));

        $this->actingAs($admin)->postJson(self::BASE."/featured/{$ids[0]}/remove")->assertOk();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('featured', 1)->where('featured.0.name', 'Beta'));
        $this->assertDatabaseHas('admin_actions', ['action' => 'featured_changed']);
    }

    public function test_featured_shops_lead_the_shops_page_and_need_to_be_open_with_something_to_sell(): void
    {
        $admin = $this->staff();
        $open = $this->published('Open item');
        $openProfile = $open->seller->sellerProfile()->create(['business_name' => 'Open shop', 'status' => 'active', 'category' => 'fashion', 'location' => 'Kampala']);
        $empty = User::factory()->create(['role' => UserRole::Seller]);
        $emptyProfile = $empty->sellerProfile()->create(['business_name' => 'Empty shop', 'status' => 'active', 'category' => 'fashion', 'location' => 'Kampala']);
        $paused = $this->published('Paused item');
        $pausedProfile = $paused->seller->sellerProfile()->create(['business_name' => 'Paused shop', 'status' => 'active', 'category' => 'fashion', 'location' => 'Kampala']);

        foreach ([$emptyProfile, $pausedProfile, $openProfile] as $profile) {
            $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'shop', 'id' => $profile->id])->assertOk();
        }

        // Pausing a shop after it was chosen takes it off the page without removing the choice.
        $pausedProfile->update(['status' => 'paused']);

        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('featuredShops', 1)->where('featuredShops.0.name', 'Open shop'));
        $this->get('/suppliers')->assertInertia(fn (Assert $page) => $page->where('featured.0.name', 'Open shop'));

        $search = $this->actingAs($admin)->getJson(self::BASE.'/search?type=shop&q=open')->json('items');
        $this->assertSame('Open shop', $search[0]['name']);
        $this->assertSame([], $this->actingAs($admin)->getJson(self::BASE.'/search?type=shop&q=paused')->json('items'));
        $this->actingAs($admin)->postJson(self::BASE.'/featured', ['type' => 'shop', 'id' => $pausedProfile->id])->assertUnprocessable();
    }

    public function test_campaigns_are_featured_ordered_and_must_be_approved(): void
    {
        $admin = $this->staff();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $this->published('Dress', $seller, ['compare_at_price' => '60000.00']);
        $make = function (string $title, ProductStatus $status, string $from = '2026-12-01', string $to = '2026-12-31') use ($seller, $product): Campaign {
            $campaign = new Campaign(['title' => $title, 'occasion' => 'christmas', 'starts_on' => $from, 'ends_on' => $to]);
            $campaign->seller_id = $seller->id;
            $campaign->status = $status;
            $campaign->save();
            $campaign->products()->attach($product->id);

            return $campaign;
        };
        $early = $make('Ends first', ProductStatus::Approved, '2026-12-01', '2026-12-20');
        $late = $make('Ends later', ProductStatus::Approved);
        $pending = $make('Pending', ProductStatus::PendingReview);
        $upcoming = $make('Upcoming', ProductStatus::Approved, '2027-01-05', '2027-01-20');

        $this->actingAs($admin)->postJson(self::BASE."/campaigns/{$pending->id}/feature", ['featured' => true])->assertUnprocessable();

        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('campaigns.0.title', 'Ends first'));

        $this->actingAs($admin)->postJson(self::BASE."/campaigns/{$late->id}/feature", ['featured' => true])->assertOk();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('campaigns.0.title', 'Ends later')->has('campaigns', 2));

        $this->actingAs($admin)->postJson(self::BASE."/campaigns/{$early->id}/feature", ['featured' => true]);
        $this->actingAs($admin)->postJson(self::BASE.'/campaigns/order', ['ids' => [$early->id, $late->id]])->assertOk();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('campaigns.0.title', 'Ends first'));

        // An upcoming campaign may be featured, but is not shown before its dates.
        $this->actingAs($admin)->postJson(self::BASE."/campaigns/{$upcoming->id}/feature", ['featured' => true])->assertOk();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('campaigns', 2));

        $rows = collect($this->actingAs($admin)->getJson(self::BASE)->json('campaigns'))->keyBy('title');
        $this->assertSame('upcoming', $rows['Upcoming']['bucket']);
        $this->assertSame('pending', $rows['Pending']['bucket']);
        $this->assertFalse($rows['Upcoming']['showing']);
        $this->assertTrue($rows['Ends first']['showing']);

        // The supplier's own price and discount are untouched.
        $this->assertSame('50000.00', $product->fresh()->price);

        $this->actingAs($admin)->postJson(self::BASE."/campaigns/{$late->id}/feature", ['featured' => false])->assertOk();
        $this->assertNull($late->fresh()->featured_position);
    }

    public function test_existing_banners_stay_customisable_banners(): void
    {
        $this->assertSame(0, Banner::query()->where('kind', '!=', 'custom')->count());
        $this->assertSame(6, Banner::query()->where('kind', 'custom')->count());
        $this->assertSame(['custom'], array_unique(array_column($this->homeBanners()['carousel'], 'kind')));
    }

    public function test_a_complete_image_banner_is_just_the_picture(): void
    {
        $this->clearBanners();
        $admin = $this->staff();

        $this->actingAs($admin)->postJson(self::BASE.'/banners', [
            'kind' => 'image', 'title' => 'Ramadan ad', 'alt_text' => 'Ramadan offers on groceries', 'placement' => 'carousel', 'is_active' => '1',
            'subtitle' => 'ignored', 'cta_label' => 'ignored', 'theme' => 'royal',
            'image' => UploadedFile::fake()->image('ad.jpg', 1800, 600),
            'mobile_image' => UploadedFile::fake()->image('ad-m.jpg', 1200, 540),
        ])->assertOk();

        $banner = Banner::query()->firstOrFail();
        $this->assertSame('image', $banner->kind);
        $this->assertNull($banner->link_url);
        $this->assertNull($banner->subtitle);
        $this->assertNull($banner->cta_label);
        $this->assertNull($banner->theme);
        Storage::disk('public')->assertExists((string) $banner->image_path);
        Storage::disk('public')->assertExists((string) $banner->mobile_image_path);

        $card = $this->homeBanners()['carousel'][0];
        $this->assertSame('image', $card['kind']);
        $this->assertSame('Ramadan offers on groceries', $card['alt']);
        $this->assertNull($card['href']);
        $this->assertNull($card['action']);
        $this->assertNull($card['description']);
        $this->assertNotNull($card['mobileImage']);

        // With a link, the whole banner is the link; still no button of its own.
        $this->actingAs($admin)->postJson(self::BASE."/banners/{$banner->id}", ['kind' => 'image', 'title' => 'Ramadan ad', 'placement' => 'carousel', 'link_url' => '/products', 'is_active' => '1'])->assertOk();
        $card = $this->homeBanners()['carousel'][0];
        $this->assertSame('/products', $card['href']);
        $this->assertNull($card['action']);
        // The picture and the phone picture were kept; alt text falls back to the name.
        $this->assertNotNull($card['mobileImage']);
        $this->assertSame('Ramadan ad', $card['alt']);
    }

    public function test_a_complete_image_banner_needs_its_own_image_and_a_phone_picture_only_suits_the_carousel(): void
    {
        $this->clearBanners();
        $admin = $this->staff();

        $this->actingAs($admin)->postJson(self::BASE.'/banners', ['kind' => 'image', 'title' => 'No picture', 'placement' => 'carousel', 'is_active' => '1'])
            ->assertUnprocessable()->assertJsonValidationErrors('image');
        // Switched off without a picture it may wait as a draft, and says why it is not showing.
        $this->actingAs($admin)->postJson(self::BASE.'/banners', ['kind' => 'image', 'title' => 'Draft', 'placement' => 'carousel'])->assertOk()
            ->assertJsonPath('banners.0.reason', 'Switched off.');

        $this->actingAs($admin)->postJson(self::BASE.'/banners', [
            'kind' => 'image', 'title' => 'Side ad', 'placement' => 'secondary-top', 'is_active' => '1',
            'image' => UploadedFile::fake()->image('a.png', 1200, 400), 'mobile_image' => UploadedFile::fake()->image('m.png', 600, 300),
        ])->assertOk();
        $side = Banner::query()->where('title', 'Side ad')->firstOrFail();
        $this->assertNull($side->mobile_image_path);
        $this->assertSame('Side ad', $this->homeBanners()['top']['heading']);

        $this->actingAs($admin)->postJson(self::BASE.'/banners', ['kind' => 'image', 'title' => 'Bad', 'placement' => 'carousel', 'image' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])
            ->assertUnprocessable()->assertJsonValidationErrors('image');
        $this->actingAs($admin)->postJson(self::BASE.'/banners', ['kind' => 'image', 'title' => 'Evil', 'placement' => 'carousel', 'link_url' => 'https://evil.example'])
            ->assertUnprocessable()->assertJsonValidationErrors('link_url');
    }

    public function test_images_are_replaced_and_deleted_safely_for_both_pictures(): void
    {
        $this->clearBanners();
        $admin = $this->staff();
        $this->actingAs($admin)->postJson(self::BASE.'/banners', ['kind' => 'image', 'title' => 'Ad', 'placement' => 'carousel', 'is_active' => '1',
            'image' => UploadedFile::fake()->image('a.png', 1800, 600), 'mobile_image' => UploadedFile::fake()->image('m.png', 1200, 540)])->assertOk();
        $banner = Banner::query()->firstOrFail();
        [$desktop, $mobile] = [$banner->image_path, $banner->mobile_image_path];

        $this->actingAs($admin)->postJson(self::BASE."/banners/{$banner->id}", ['kind' => 'image', 'title' => 'Ad', 'placement' => 'carousel', 'is_active' => '1', 'remove_mobile_image' => '1'])->assertOk();
        Storage::disk('public')->assertMissing((string) $mobile);
        Storage::disk('public')->assertExists((string) $desktop);

        $this->actingAs($admin)->deleteJson(self::BASE."/banners/{$banner->id}")->assertOk();
        Storage::disk('public')->assertMissing((string) $desktop);
    }

    public function test_a_customisable_banner_without_a_link_has_no_button_and_goes_nowhere(): void
    {
        $this->clearBanners();
        $admin = $this->staff();
        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['link_url' => '', 'cta_label' => 'Shop now']))->assertOk();

        $card = $this->homeBanners()['carousel'][0];
        $this->assertNull($card['href']);
        $this->assertNull($card['action']);

        $this->actingAs($admin)->postJson(self::BASE.'/banners', $this->form(['title' => 'Linked', 'link_url' => '/products', 'cta_label' => 'Shop now']))->assertOk();
        $linked = collect($this->homeBanners()['carousel'])->firstWhere('heading', 'Linked');
        $this->assertSame(['/products', 'Shop now'], [$linked['href'], $linked['action']]);
    }

    public function test_the_admin_screen_gives_the_image_sizes_for_every_place(): void
    {
        $sizes = $this->actingAs($this->staff())->getJson(self::BASE)->json('imageSizes');

        $this->assertStringContainsString('1800 × 600', $sizes['carousel']['desktop']);
        $this->assertStringContainsString('1200 × 540', $sizes['carousel']['mobile']);
        $this->assertStringContainsString('1200 × 400', $sizes['secondary-top']['desktop']);
        $this->assertStringContainsString('1200 × 400', $sizes['secondary-bottom']['desktop']);
    }
}
