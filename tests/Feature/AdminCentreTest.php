<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Coupon;
use App\Models\LedgerEntry;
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

    public function test_reconciliation_checks_and_ledger_entries_open_as_records(): void
    {
        $admin = $this->staff(UserRole::Superadmin);

        // Every check opens, even with nothing wrong; one that does not exist is a plain 404, never an endless wait.
        foreach (range(0, 6) as $check) {
            $this->actingAs($admin)->getJson("/admin/centre/reconciliation/{$check}")
                ->assertOk()->assertJsonPath('detail.status', 'ok');
        }
        $this->actingAs($admin)->getJson('/admin/centre/reconciliation/99')->assertNotFound();

        $entry = LedgerEntry::query()->create(['account_type' => 'platform', 'source_type' => 'order', 'entry_type' => 'platform_fee', 'amount' => '1500.00', 'currency' => 'UGX']);
        $this->actingAs($admin)->getJson("/admin/centre/ledger/{$entry->id}")
            ->assertOk()->assertJsonPath('detail.facts.0.1', 1500);

        // Lists without a record page of their own tell the screen not to open one.
        $this->actingAs($admin)->getJson('/admin/centre/ledger')->assertJsonPath('records', true);
        $this->actingAs($admin)->getJson('/admin/centre/roles')->assertJsonPath('records', false);
    }

    public function test_coupons_are_created_edited_and_turned_off_from_the_centre(): void
    {
        $admin = $this->staff(UserRole::Superadmin);
        $support = $this->staff(UserRole::Support);
        $form = ['code' => ' welcome10 ', 'type' => 'percentage', 'value' => '10', 'max_uses' => '50', 'why' => 'Launch week offer', 'expires_at' => '2027-01-31T23:00'];

        $this->actingAs($support)->postJson('/admin/centre/coupons', ['fields' => $form])->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/centre/coupons', ['fields' => [...$form, 'value' => '150']])->assertStatus(422);
        $this->actingAs($admin)->postJson('/admin/centre/coupons', ['fields' => $form])->assertOk();
        $this->actingAs($admin)->postJson('/admin/centre/coupons', ['fields' => $form])->assertStatus(422);

        $coupon = Coupon::query()->where('code', 'WELCOME10')->firstOrFail();
        $this->assertSame(10, $coupon->value);
        $this->assertTrue($coupon->is_active);
        $this->assertSame('2027-01-31 20:00:00', $coupon->expires_at?->utc()->format('Y-m-d H:i:s'));

        $this->actingAs($admin)->getJson("/admin/centre/coupons/{$coupon->id}")->assertOk()->assertJsonPath('detail.title', 'WELCOME10');

        $this->actingAs($admin)->postJson("/admin/centre/coupons/{$coupon->id}/edit", ['reason' => 'Bigger launch offer', 'fields' => ['type' => 'fixed', 'value' => '5000', 'min_order_amount' => '20000']])->assertOk();
        $this->assertSame(['fixed', 5000, 20000], [$coupon->refresh()->type, $coupon->value, $coupon->min_order_amount]);

        $this->actingAs($admin)->postJson("/admin/centre/coupons/{$coupon->id}/turn_off", ['reason' => 'Offer is over'])->assertOk();
        $this->assertFalse($coupon->refresh()->is_active);
        $this->actingAs($admin)->postJson("/admin/centre/coupons/{$coupon->id}/turn_on", ['reason' => 'Offer extended'])->assertOk();
        $this->assertTrue($coupon->refresh()->is_active);

        foreach (['coupon_created', 'coupon_changed', 'coupon_turned_off', 'coupon_turned_on'] as $action) {
            $this->assertTrue(AdminAction::query()->where('action', $action)->exists(), $action);
        }
    }

    public function test_a_superadmin_adds_an_administrator_from_an_existing_account(): void
    {
        $admin = $this->staff(UserRole::Superadmin);
        $finance = $this->staff(UserRole::Finance);
        $person = User::factory()->create(['email' => 'amina@example.com']);
        $supplier = User::factory()->create(['email' => 'shop@example.com', 'role' => UserRole::Seller]);
        $form = ['email' => ' Amina@Example.com ', 'role' => 'support', 'why' => 'Joins the support team'];

        $this->actingAs($finance)->postJson('/admin/centre/admins', ['fields' => $form])->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/centre/admins', ['fields' => [...$form, 'email' => 'nobody@example.com']])->assertStatus(422);
        $this->actingAs($admin)->postJson('/admin/centre/admins', ['fields' => [...$form, 'role' => 'seller']])->assertStatus(422);
        $this->actingAs($admin)->postJson('/admin/centre/admins', ['fields' => [...$form, 'email' => 'shop@example.com']])->assertStatus(422);
        $this->assertSame(UserRole::Seller, $supplier->refresh()->role);

        $this->actingAs($admin)->postJson('/admin/centre/admins', ['fields' => $form])->assertOk();
        $this->assertSame(UserRole::Support, $person->refresh()->role);
        $this->assertTrue(AdminAction::query()->where('action', 'admin_added')->where('reason', 'Joins the support team')->exists());
        $this->actingAs($admin)->postJson('/admin/centre/admins', ['fields' => $form])->assertStatus(422);
    }
}
