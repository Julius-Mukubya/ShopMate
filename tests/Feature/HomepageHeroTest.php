<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Banner;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomepageHeroTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    private function staff(UserRole $role = UserRole::Operations): User
    {
        return User::factory()->create(['role' => $role]);
    }

    public function test_only_operations_and_superadmin_can_change_the_hero(): void
    {
        foreach ([UserRole::Customer, UserRole::Seller, UserRole::Support, UserRole::Finance] as $role) {
            $this->actingAs($this->staff($role))
                ->post('/admin/operations/hero/fashion', ['heading' => 'Hi'])
                ->assertForbidden();
        }

        auth()->logout();
        $this->post('/admin/operations/hero/fashion', ['heading' => 'Hi'])->assertRedirect();
        $this->assertDatabaseCount('banners', 0);
    }

    public function test_staff_replace_the_picture_and_wording_of_a_slot(): void
    {
        $this->actingAs($this->staff())
            ->post('/admin/operations/hero/fashion', [
                'heading' => 'Style for all',
                'href' => '/category/fashion',
                'active' => '1',
                'image' => UploadedFile::fake()->image('hero.png', 1200, 600),
            ])->assertOk()->assertJsonPath('slides.fashion.heading', 'Style for all');

        $banner = Banner::query()->where('placement', 'hero:fashion')->firstOrFail();
        Storage::disk('public')->assertExists((string) $banner->image_path);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('heroSlides.fashion.heading', 'Style for all')
            ->where('heroSlides.fashion.href', '/category/fashion')
            ->has('heroSlides.fashion.image'));
    }

    public function test_a_new_picture_removes_the_old_file_and_inactive_slots_are_not_shown(): void
    {
        $staff = $this->staff(UserRole::Superadmin);
        $this->actingAs($staff)->post('/admin/operations/hero/electronics', [
            'image' => UploadedFile::fake()->image('a.png', 800, 400),
        ])->assertOk();
        $old = (string) Banner::query()->where('placement', 'hero:electronics')->value('image_path');

        $this->actingAs($staff)->post('/admin/operations/hero/electronics', [
            'image' => UploadedFile::fake()->image('b.png', 800, 400), 'active' => '0',
        ])->assertOk();

        Storage::disk('public')->assertMissing($old);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->missing('heroSlides.electronics'));
    }

    public function test_restoring_removes_the_row_and_its_file(): void
    {
        $staff = $this->staff();
        $this->actingAs($staff)->post('/admin/operations/hero/fashion', [
            'image' => UploadedFile::fake()->image('a.png', 800, 400),
        ])->assertOk();
        $path = (string) Banner::query()->where('placement', 'hero:fashion')->value('image_path');

        $this->actingAs($staff)->delete('/admin/operations/hero/fashion')->assertOk();

        $this->assertDatabaseCount('banners', 0);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_links_must_stay_on_this_site_and_unknown_slots_are_refused(): void
    {
        $staff = $this->staff();

        foreach (['https://evil.example', '//evil.example', 'javascript:alert(1)'] as $href) {
            $this->actingAs($staff)->postJson('/admin/operations/hero/fashion', ['href' => $href])
                ->assertUnprocessable()->assertJsonValidationErrors('href');
        }

        $this->actingAs($staff)->postJson('/admin/operations/hero/nope', ['heading' => 'x'])->assertNotFound();
        $this->actingAs($staff)->postJson('/admin/operations/hero/fashion', [
            'image' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf'),
        ])->assertUnprocessable()->assertJsonValidationErrors('image');
    }
}
