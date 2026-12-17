<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Exceptions\ProtectedRecordException;
use App\Models\Category;
use App\Models\CommissionPayment;
use App\Models\CommissionReceivable;
use App\Models\CommissionRule;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Services\CashCollectionService;
use App\Services\CommissionCollectionService;
use App\Services\CommissionEngine;
use App\Services\LedgerService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** What commission a sale pays, who may change that, and how cash-order commission is collected. */
class CommissionEngineTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private ?User $boss = null;

    private function boss(): User
    {
        return $this->boss ??= $this->person(UserRole::Superadmin);
    }

    /** A product of a supplier registered in a district. */
    private function item(string $district = 'Gulu', string $category = 'electronics'): Product
    {
        $seller = $this->person(UserRole::Seller);
        $seller->sellerProfile()->updateOrCreate([], ['business_name' => "Shop {$seller->id}", 'district' => $district]);
        $product = $this->productFor($seller);
        $product->update(['category' => $category]);

        return $product->fresh();
    }

    /** @param  array<string, mixed>  $terms */
    private function rule(array $terms = []): CommissionRule
    {
        return app(CommissionEngine::class)->create($this->boss(), $terms + ['name' => 'Rule', 'action' => 'waive'], 'Agreed terms');
    }

    private function fee(Product $product, string $method = 'online'): float
    {
        return app(CommissionEngine::class)->quote($product, 100000, $method)['fee'];
    }

    public function test_with_no_rule_the_standard_rate_applies_exactly_as_before(): void
    {
        $split = app(BrokerPricingService::class)->calculateOrderSplit($this->item(), null, 2);

        $this->assertSame('5000.00', $split['platform_fee_amount']);
        $this->assertSame('5.00', $split['platform_fee_percent']);
        $this->assertNull($split['commission_rule_id']);
        $this->assertSame('95000.00', $split['seller_net_amount']);
    }

    public function test_a_district_waiver_covers_only_suppliers_registered_there_however_it_is_typed(): void
    {
        $this->rule(['district' => '  GULU ']);

        $this->assertSame(0.0, $this->fee($this->item('gulu')));
        $this->assertSame(5000.0, $this->fee($this->item('Mbarara')));
    }

    public function test_the_district_is_the_approved_one_so_a_shop_cannot_edit_its_way_into_a_waiver(): void
    {
        $product = $this->item('Gulu');
        SupplierApplication::query()->create(['user_id' => $product->seller_id, 'kind' => 'supplier', 'district' => 'Mbale', 'shop_name' => 'Verified', 'status' => SupplierApplicationStatus::Approved]);
        $this->rule(['district' => 'gulu']);

        $this->assertSame(5000.0, $this->fee($product), 'The shop profile says Gulu, but staff approved Mbale.');

        $this->rule(['district' => 'mbale']);
        $this->assertSame(0.0, $this->fee($product));
        $this->actingAs($this->boss())->getJson('/admin/centre/commission')->assertOk();
    }

    public function test_commission_can_be_waived_for_one_product_one_category_or_one_supplier(): void
    {
        $phone = $this->item('Kampala', 'electronics');
        $dress = $this->item('Kampala', 'fashion');
        $other = $this->item('Kampala', 'fashion');

        $this->rule(['product_id' => $phone->id]);
        $this->assertSame(0.0, $this->fee($phone));
        $this->assertSame(5000.0, $this->fee($dress));

        $this->rule(['category' => 'fashion', 'supplier_id' => $other->seller_id]);
        $this->assertSame(0.0, $this->fee($other));
        $this->assertSame(5000.0, $this->fee($dress));

        $this->rule(['category' => 'fashion']);
        $this->assertSame(0.0, $this->fee($dress));
    }

    public function test_the_narrowest_rule_wins_and_a_waiver_wins_a_tie(): void
    {
        $product = $this->item('Gulu', 'electronics');

        $this->rule(['district' => 'gulu']);
        $this->rule(['category' => 'electronics', 'action' => 'rate', 'percent' => '3']);
        $this->assertSame(3000.0, $this->fee($product), 'A category is narrower than a district.');

        $this->rule(['supplier_id' => $product->seller_id, 'action' => 'increase', 'percent' => '2']);
        $this->assertSame(7000.0, $this->fee($product));

        $this->rule(['product_id' => $product->id, 'action' => 'decrease', 'percent' => '4']);
        $this->assertSame(1000.0, $this->fee($product));

        $this->rule(['product_id' => $product->id]);
        $this->rule(['product_id' => $product->id, 'action' => 'rate', 'percent' => '9']);
        $this->assertSame(0.0, $this->fee($product));
    }

    public function test_fixed_amounts_limits_payment_methods_and_dates_are_honoured(): void
    {
        $product = $this->item();
        $this->rule(['action' => 'rate', 'percent' => '1', 'fixed_amount' => '500', 'min_amount' => '2000', 'payment_method' => 'cod']);

        $this->assertSame(2000.0, $this->fee($product, 'cod'));
        $this->assertSame(5000.0, $this->fee($product, 'online'));

        $this->rule(['product_id' => $product->id, 'starts_at' => now()->addDay()->toImmutable(), 'ends_at' => now()->addDays(2)->toImmutable()]);
        $this->assertSame(5000.0, $this->fee($product));
        $this->travel(30)->hours();
        $this->assertSame(0.0, $this->fee($product));
        $this->travel(2)->days();
        $this->assertSame(5000.0, $this->fee($product));
    }

    public function test_the_charge_is_frozen_on_the_order_and_ending_a_rule_changes_only_new_sales(): void
    {
        $product = $this->item();
        $rule = $this->rule(['action' => 'rate', 'percent' => '2']);
        $buyer = $this->person();

        $this->actingAs($buyer)->post('/cart', ['product_id' => $product->id, 'quantity' => 1])->assertSessionHasNoErrors();
        $this->actingAs($buyer)->post('/checkout', [
            'shipping_address' => 'Plot 1', 'shipping_city' => 'Gulu', 'shipping_phone' => '0700000000',
            'delivery_option' => 'supplier', 'payment_method' => 'cod', 'idempotency_key' => 'commission-test-0001',
        ])->assertSessionHasNoErrors();
        $order = Order::query()->latest('id')->firstOrFail();

        $this->assertSame($rule->id, $order->commission_rule_id);
        $this->assertSame('1000.00', $order->platform_fee_amount);
        app(CommissionEngine::class)->end($rule, $this->boss(), 'Offer over');
        $this->assertSame('1000.00', $order->fresh()->platform_fee_amount);
        $this->assertSame(5000.0, $this->fee($product));
    }

    public function test_only_the_superadmin_can_add_or_end_rules_and_terms_cannot_be_edited(): void
    {
        $rule = $this->rule(['district' => 'gulu']);

        foreach ([UserRole::Finance, UserRole::Operations, UserRole::Support, UserRole::Seller, UserRole::Customer] as $role) {
            $person = $this->person($role);
            $this->actingAs($person)->postJson('/admin/centre/commission-rules', ['fields' => ['name' => 'x', 'action_type' => 'waive', 'why' => 'because']])->assertForbidden();
            $this->actingAs($person)->postJson("/admin/centre/commission-rules/{$rule->id}/end", ['reason' => 'because'])->assertForbidden();
        }

        $this->assertSame(1, CommissionRule::query()->count());

        $this->expectException(ProtectedRecordException::class);
        $rule->update(['percent' => '0', 'action' => 'rate']);
    }

    public function test_the_superadmin_adds_and_ends_a_rule_from_the_admin_centre_with_an_audit_trail(): void
    {
        $product = $this->item('Lira', 'electronics');
        Category::query()->firstOrCreate(['slug' => 'electronics'], ['name' => 'Electronics']);
        $post = fn (array $fields) => $this->actingAs($this->boss())->postJson('/admin/centre/commission-rules', ['fields' => $fields]);

        $post(['name' => 'Lira launch', 'action_type' => 'waive', 'district' => 'lira', 'why' => 'Launch month'])->assertOk();
        $post(['name' => 'One product', 'action_type' => 'rate', 'percent' => '1', 'product' => "/product/{$product->id}", 'why' => 'Special deal'])->assertOk();
        $post(['name' => 'No reason', 'action_type' => 'waive', 'why' => ''])->assertStatus(422);
        $post(['name' => 'Too high', 'action_type' => 'rate', 'percent' => '80', 'why' => 'Testing limits'])->assertStatus(422);
        $post(['name' => 'Ghost', 'action_type' => 'waive', 'supplier' => 'No such shop', 'why' => 'Testing names'])->assertStatus(422);

        $this->assertSame(2, CommissionRule::query()->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'commission_rule_created', 'actor_id' => $this->boss()->id]);
        $this->assertMatchesRegularExpression('/^CMR-/', (string) CommissionRule::query()->first()->reference);

        $first = CommissionRule::query()->first();
        $this->actingAs($this->boss())->postJson("/admin/centre/commission-rules/{$first->id}/end", ['reason' => 'Launch is over'])->assertOk();
        $this->assertSame('ended', $first->fresh()->state());

        foreach (['commission', 'commission-rules', 'commission-collection'] as $page) {
            $this->actingAs($this->boss())->getJson("/admin/centre/{$page}")->assertOk();
        }
    }

    public function test_finance_sees_the_dashboard_but_traders_see_none_of_it(): void
    {
        $this->actingAs($this->person(UserRole::Finance))->getJson('/admin/centre/commission')->assertOk();
        $this->actingAs($this->person(UserRole::Finance))->getJson('/admin/centre/commission-rules')->assertForbidden();

        foreach ([UserRole::Seller, UserRole::Broker, UserRole::Customer] as $role) {
            $this->actingAs($this->person($role))->getJson('/admin/centre/commission')->assertForbidden();
            $this->actingAs($this->person($role))->getJson('/admin/centre/commission-collection')->assertForbidden();
        }
    }

    private function cashOrder(Product $product, string $fee = '2500.00'): Order
    {
        $order = $this->orderFor($this->person(), $product, OrderStatus::Delivered, PaymentStatus::Pending, Order::PAY_ON_DELIVERY);
        $order->update(['platform_fee_amount' => $fee]);
        app(CashCollectionService::class)->record($order, $this->boss());

        return $order->fresh();
    }

    public function test_nothing_is_owed_until_collection_is_switched_on(): void
    {
        $this->cashOrder($this->item());

        $this->assertSame(0, CommissionReceivable::query()->count());
    }

    public function test_cash_orders_become_debts_that_payments_clear_oldest_first(): void
    {
        PlatformSetting::setValue('commission_collection_since', now()->subDay()->toDateString());
        $product = $this->item();
        $this->cashOrder($product);
        $this->travel(1)->minutes();
        $this->cashOrder($product);
        $collection = app(CommissionCollectionService::class);
        $finance = $this->person(UserRole::Finance);

        $this->assertSame(5000.0, $collection->outstanding($product->seller_id));
        $this->assertContains('Commission due', $product->seller->notifications()->get()->pluck('data.title')->all());

        $collection->recordPayment($finance, $product->seller_id, 3000, 'mobile_money', 'MM-1', 'Received');
        [$first, $second] = CommissionReceivable::query()->orderBy('id')->get()->all();
        $this->assertSame(['paid', 'part_paid'], [$first->status, $second->status]);
        $this->assertSame(2000.0, $collection->outstanding($product->seller_id));

        foreach ([[9999, 'MM-2'], [0, 'MM-3'], [500, 'MM-1'], [500, '']] as [$amount, $reference]) {
            try {
                $collection->recordPayment($finance, $product->seller_id, $amount, 'mobile_money', $reference, 'Bad');
                $this->fail("A payment of {$amount} with reference “{$reference}” must be refused.");
            } catch (ValidationException) {
                $this->assertSame(1, CommissionPayment::query()->count());
            }
        }
    }

    public function test_setting_off_needs_released_earnings_and_reduces_what_the_shop_can_withdraw(): void
    {
        PlatformSetting::setValue('commission_collection_since', now()->toDateString());
        $product = $this->item();
        $this->cashOrder($product);
        $collection = app(CommissionCollectionService::class);

        try {
            $collection->recordPayment($this->boss(), $product->seller_id, 2500, 'offset', null, 'Set off');
            $this->fail('There are no released earnings to set off.');
        } catch (ValidationException) {
            $this->assertSame(0, CommissionPayment::query()->count());
        }

        LedgerEntry::query()->create([
            'account_type' => LedgerService::ACCOUNT_SUPPLIER, 'user_id' => $product->seller_id, 'source_type' => 'adjustment', 'source_id' => 1,
            'entry_type' => 'sale_earning', 'amount' => '10000.00', 'currency' => 'UGX', 'available_at' => now(),
        ]);
        $collection->recordPayment($this->boss(), $product->seller_id, 2500, 'offset', null, 'Set off');

        $this->assertSame('7500.00', app(LedgerService::class)->balance($product->seller)['payable']);
        $this->assertSame(0.0, $collection->outstanding($product->seller_id));
    }

    public function test_only_finance_records_payments_and_only_the_superadmin_waives_a_debt(): void
    {
        PlatformSetting::setValue('commission_collection_since', now()->toDateString());
        $product = $this->item();
        $this->cashOrder($product);
        $debt = CommissionReceivable::query()->firstOrFail();
        $pay = ['reason' => 'Received', 'fields' => ['amount' => '100', 'method' => 'cash', 'external_reference' => 'R-1']];

        $this->actingAs($this->person(UserRole::Operations))->postJson("/admin/centre/commission-collection/{$debt->id}/pay", $pay)->assertForbidden();
        $this->actingAs($product->seller)->postJson("/admin/centre/commission-collection/{$debt->id}/pay", $pay)->assertForbidden();
        $this->actingAs($this->person(UserRole::Finance))->postJson("/admin/centre/commission-collection/{$debt->id}/waive", ['reason' => 'Please'])->assertForbidden();
        $this->actingAs($this->person(UserRole::Finance))->postJson("/admin/centre/commission-collection/{$debt->id}/pay", $pay)->assertOk();
        $this->actingAs($this->boss())->postJson("/admin/centre/commission-collection/{$debt->id}/waive", ['reason' => 'Goodwill'])->assertOk();

        $debt->refresh();
        $this->assertSame(['paid', '100.00', '2400.00'], [$debt->status, $debt->paid_amount, $debt->waived_amount]);

        $this->expectException(ProtectedRecordException::class);
        $debt->delete();
    }

    public function test_overdue_shops_are_reminded_and_blocked_from_cash_orders_only_when_switched_on(): void
    {
        PlatformSetting::setValue('commission_collection_since', now()->toDateString());
        $product = $this->item();
        $this->cashOrder($product);
        $collection = app(CommissionCollectionService::class);

        $this->travel(20)->days();
        $this->assertSame([], $collection->blocked([$product->seller_id]), 'Warn only by default.');

        $this->artisan('shopmate:remind-commission')->assertSuccessful();
        $this->artisan('shopmate:remind-commission')->assertSuccessful();
        $this->assertSame(1, $product->seller->notifications()->get()->where('data.title', 'Commission overdue')->count());

        PlatformSetting::setValue('commission_block_overdue_days', 3);
        $this->assertSame([$product->seller_id], $collection->blocked([$product->seller_id]));
    }
}
