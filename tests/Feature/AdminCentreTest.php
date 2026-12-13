<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\User;
use App\Support\AdminCentre\Registry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Every Admin Centre page is served from the database, and each role only
 * sees and does what its work needs.
 */
class AdminCentreTest extends TestCase
{
    use RefreshDatabase;

    private function staff(UserRole $role): User
    {
        return User::factory()->create(['role' => $role]);
    }

    public function test_every_page_loads_from_the_database_with_an_honest_empty_state(): void
    {
        $admin = $this->staff(UserRole::Superadmin);

        foreach (Registry::ids() as $section) {
            $this->actingAs($admin)->getJson("/admin/centre/{$section}")
                ->assertOk()
                ->assertJsonStructure(['title', 'empty', 'columns', 'filters', 'summary', 'rows', 'page' => ['current', 'last', 'total']]);
        }
    }

    public function test_summary_tiles_count_real_records_and_show_zero_when_empty(): void
    {
        $admin = $this->staff(UserRole::Superadmin);
        User::factory()->create(['suspended_at' => now()]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->complete($seller->products()->create(['name' => 'Torn bag', 'price' => '9000.00', 'status' => ProductStatus::Rejected]));

        $figure = fn (string $section, string $label) => collect($this->actingAs($admin)->getJson("/admin/centre/{$section}")->assertOk()->json('summary'))
            ->firstWhere('label', $label)['value'] ?? null;

        // Every account counts as active unless it is suspended or closed.
        $this->assertSame(1, $figure('users', 'Suspended'));
        $this->assertSame($figure('users', 'Accounts') - 1, $figure('users', 'Active'));
        $this->assertSame(1, $figure('products', 'Rejected'));
        $this->assertSame(0, $figure('orders', 'Orders'));
        $this->assertSame(0, $figure('orders', 'Cancelled'));
        $this->assertSame(0, $figure('announcements', 'Drafts'));
        $this->assertSame(0, $figure('campaigns', 'Starting later'));
    }

    public function test_each_staff_role_only_opens_the_pages_its_work_needs(): void
    {
        $finance = $this->staff(UserRole::Finance);
        $operations = $this->staff(UserRole::Operations);
        $support = $this->staff(UserRole::Support);
        $customer = User::factory()->create();

        $this->actingAs($finance)->getJson('/admin/centre/settlements')->assertOk();
        $this->actingAs($finance)->getJson('/admin/centre/verification')->assertForbidden();
        $this->actingAs($operations)->getJson('/admin/centre/verification')->assertOk();
        $this->actingAs($operations)->getJson('/admin/centre/settlements')->assertForbidden();
        $this->actingAs($support)->getJson('/admin/centre/disputes')->assertOk();
        $this->actingAs($support)->getJson('/admin/centre/settings')->assertForbidden();
        $this->actingAs($customer)->getJson('/admin/centre/orders')->assertForbidden();
        $this->actingAs($operations)->getJson('/admin/centre/nonsense')->assertNotFound();

        $this->assertNotContains('settings', Registry::visibleTo($operations));
        $this->assertContains('ledger', Registry::visibleTo($finance));
    }

    public function test_lists_search_and_page_on_the_server(): void
    {
        $admin = $this->staff(UserRole::Superadmin);
        User::factory()->count(25)->create();
        User::factory()->create(['name' => 'Namazzi Findable']);

        $this->actingAs($admin)->getJson('/admin/centre/users')->assertJsonPath('page.last', 2);
        $this->actingAs($admin)->getJson('/admin/centre/users?q=Findable')
            ->assertJsonPath('page.total', 1)
            ->assertJsonPath('rows.0.name', 'Namazzi Findable');
    }

    public function test_actions_run_through_the_services_and_are_audited(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $this->complete($seller->products()->create(['name' => 'Bark cloth bag', 'price' => '30000.00', 'status' => ProductStatus::PendingReview]));
        $operations = $this->staff(UserRole::Operations);
        $support = $this->staff(UserRole::Support);

        $this->actingAs($operations)->getJson("/admin/centre/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('actions.0.id', 'approve');

        // Support may look at the product but not decide it.
        $this->actingAs($support)->getJson("/admin/centre/products/{$product->id}")->assertJsonCount(0, 'actions');
        $this->actingAs($support)->postJson("/admin/centre/products/{$product->id}/approve", [])->assertForbidden();

        $this->actingAs($operations)->postJson("/admin/centre/products/{$product->id}/reject", [])->assertStatus(422);
        $this->actingAs($operations)->postJson("/admin/centre/products/{$product->id}/approve", [])->assertOk();

        $this->assertSame(ProductStatus::Approved, Product::query()->findOrFail($product->id)->status);
        $this->assertTrue(AdminAction::query()->where('action', 'product_approved')->where('subject_id', $product->id)->exists());
    }

    public function test_settings_are_changed_only_by_a_superadmin_with_a_reason_and_payouts_stay_paused(): void
    {
        $admin = $this->staff(UserRole::Superadmin);
        $finance = $this->staff(UserRole::Finance);

        $this->actingAs($finance)->getJson('/admin/centre/fees/platform_fee_percent')->assertOk()->assertJsonCount(0, 'actions');
        $this->actingAs($admin)->postJson('/admin/centre/settings/payouts_enabled/change', ['fields' => ['value' => 'yes']])->assertStatus(422);
        $this->actingAs($admin)->postJson('/admin/centre/settings/settlement_release_days/change', ['reason' => 'Agreed in the board meeting', 'fields' => ['value' => '7']])->assertOk();

        $this->assertSame('7', PlatformSetting::getValue('settlement_release_days'));
        $this->assertFalse(filter_var(PlatformSetting::getValue('payouts_enabled', false), FILTER_VALIDATE_BOOL));
        $this->assertTrue(AdminAction::query()->where('action', 'settings_changed')->where('reason', 'Agreed in the board meeting')->exists());
    }
}
