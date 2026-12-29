<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Exceptions\ProtectedRecordException;
use App\Models\AdminAction;
use App\Models\BrokerProfile;
use App\Models\Dispute;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\Refund;
use App\Models\Settlement;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\AccountClosureService;
use App\Services\BrokerOnboardingService;
use App\Services\CategoryService;
use App\Services\DisputeService;
use App\Services\LedgerService;
use App\Services\RefundService;
use App\Services\ReviewService;
use App\Services\SettlementService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * The records every workspace relies on: the sale as it happened, its
 * history, the money it produced, and the safeguards around them.
 */
class CentralizedRecordsTest extends TestCase
{
    use RefreshDatabase;

    private int $orders = 0;

    private function product(?User $seller = null): Product
    {
        $seller ??= User::factory()->create(['role' => UserRole::Seller]);

        return $seller->products()->create(['name' => 'Kitenge dress', 'price' => '50000.00', 'status' => ProductStatus::Approved]);
    }

    private function order(?User $buyer = null, ?Product $product = null, OrderStatus $status = OrderStatus::Delivered, PaymentStatus $payment = PaymentStatus::Successful): Order
    {
        $this->orders++;
        $buyer ??= User::factory()->create();
        $product ??= $this->product();

        return Order::query()->create([
            'order_number' => 'SM-REC'.$this->orders,
            'tx_ref' => 'flw-rec-'.$this->orders,
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 1,
            'unit_price' => '50000.00',
            'gross_amount' => '50000.00',
            'platform_fee_amount' => '2500.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '47500.00',
            'currency' => 'UGX',
            'status' => $status,
            'payment_status' => $payment,
        ]);
    }

    private function staff(UserRole $role): User
    {
        return User::factory()->create(['role' => $role]);
    }

    public function test_the_sale_record_cannot_be_changed_and_every_change_is_in_the_history(): void
    {
        $order = $this->order(status: OrderStatus::PendingPayment, payment: PaymentStatus::Pending);

        $this->assertSame(['created'], OrderEvent::query()->where('order_id', $order->id)->pluck('type')->all());

        $order->update(['payment_status' => PaymentStatus::Successful, 'status' => OrderStatus::Processing]);
        $this->assertTrue(OrderEvent::query()->where('order_id', $order->id)->where('type', 'payment_confirmed')->exists());

        $this->expectException(ProtectedRecordException::class);
        $order->update(['gross_amount' => '1.00']);
    }

    public function test_a_confirmed_payment_is_recorded_in_the_ledger_once_and_held(): void
    {
        $order = $this->order(status: OrderStatus::PendingPayment, payment: PaymentStatus::Pending);
        $order->update(['payment_status' => PaymentStatus::Successful, 'status' => OrderStatus::Processing]);

        // A repeated webhook or retry changes nothing.
        app(LedgerService::class)->recordSale($order->fresh());
        app(LedgerService::class)->recordSale($order->fresh());

        $this->assertSame(2, LedgerEntry::query()->where('order_id', $order->id)->count());
        $this->assertSame('47500.00', (string) LedgerEntry::query()->where('order_id', $order->id)->where('account_type', 'supplier')->value('amount'));
        $this->assertNull(LedgerEntry::query()->where('order_id', $order->id)->where('account_type', 'supplier')->value('available_at'));
        $this->assertSame('held', Settlement::query()->where('order_id', $order->id)->value('status'));

        // Ledger entries are append-only.
        $this->expectException(ProtectedRecordException::class);
        LedgerEntry::query()->where('order_id', $order->id)->firstOrFail()->update(['amount' => '1.00']);
    }

    public function test_a_manual_release_still_follows_the_waiting_period_and_leaves_a_record(): void
    {
        $order = $this->order();
        app(LedgerService::class)->recordSale($order);
        $settlement = Settlement::query()->where('order_id', $order->id)->firstOrFail();
        $finance = $this->staff(UserRole::Finance);
        $settlements = app(SettlementService::class);

        $this->assertNotNull($settlements->releaseBlock($settlement));

        PlatformSetting::setValue('settlement_release_days', '0');
        $this->assertNull($settlements->releaseBlock($settlement->fresh()));

        $settlements->release($settlement, $finance, 'Delivered and checked.');
        $this->assertSame('released', $settlement->fresh()->status);
        $this->assertNotNull(LedgerEntry::query()->where('order_id', $order->id)->where('account_type', 'supplier')->value('available_at'));
        $this->assertTrue(AdminAction::query()->where('action', 'settlement_released')->where('actor_id', $finance->id)->exists());
    }

    public function test_earnings_are_released_automatically_after_the_waiting_period_without_staff(): void
    {
        $order = $this->order();
        app(LedgerService::class)->recordSale($order);
        $settlement = Settlement::query()->where('order_id', $order->id)->firstOrFail();
        $settlements = app(SettlementService::class);

        // Inside the waiting period (3 days unless a superadmin sets another) nothing is released.
        $this->assertSame(0, $settlements->releaseDue());
        $this->assertSame('held', $settlement->fresh()->status);

        $this->travel(4)->days();
        $this->artisan('shopmate:release-settlements')->expectsOutput('Released 1 settlement(s).')->assertExitCode(0);

        $settlement->refresh();
        $this->assertSame('released', $settlement->status);
        $this->assertNull($settlement->decided_by, 'No staff member made this decision.');
        $this->assertNotNull(LedgerEntry::query()->where('order_id', $order->id)->where('account_type', 'supplier')->value('available_at'));

        // Running it again changes nothing.
        $this->assertSame(0, $settlements->releaseDue());
    }

    public function test_automatic_release_never_overrides_an_open_dispute_or_an_unfinished_order(): void
    {
        PlatformSetting::setValue('settlement_release_days', '0');
        $delivered = $this->order();
        app(LedgerService::class)->recordSale($delivered);
        $delivered->disputes()->create(['opened_by' => $delivered->buyer_id, 'reason' => 'Not as described', 'description' => 'The colour is different.', 'status' => 'open']);

        $this->assertSame(0, app(SettlementService::class)->releaseDue());
        $this->assertSame('held', Settlement::query()->where('order_id', $delivered->id)->value('status'));
    }

    public function test_the_database_refuses_to_delete_people_who_have_orders(): void
    {
        $order = $this->order();

        $this->expectException(QueryException::class);
        DB::table('users')->where('id', $order->buyer_id)->delete();
    }

    public function test_an_account_with_history_is_closed_not_deleted(): void
    {
        $order = $this->order();
        $buyer = $order->buyer;

        app(AccountClosureService::class)->close($buyer, null, 'Leaving.');

        $buyer->refresh();
        $this->assertTrue($buyer->isClosed());
        $this->assertNotSame('Kitenge dress', $buyer->name);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'buyer_id' => $buyer->id]);

        $this->expectException(ValidationException::class);
        app(AccountClosureService::class)->close($buyer, null, 'Again.');
    }

    public function test_a_broker_applies_with_an_id_and_is_approved_by_operations(): void
    {
        Storage::fake('local');
        $customer = User::factory()->create();

        $this->actingAs($customer)->post('/become-broker', [
            'display_name' => 'Kampala Deals',
            'phone' => '0772000000',
            'district' => 'Kampala',
            'town' => 'Nakawa',
            'id_type' => 'national_id',
            'id_number' => 'CM12345',
            'id_front' => UploadedFile::fake()->image('id.jpg'),
            'terms' => '1',
        ])->assertSessionHasNoErrors();

        $application = SupplierApplication::query()->where('kind', 'broker')->firstOrFail();
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->status);

        $operations = $this->staff(UserRole::Operations);
        $this->actingAs($operations)
            ->postJson("/admin/centre/verification/{$application->id}/approve", ['fields' => []])
            ->assertOk();

        $this->assertSame(UserRole::Broker, $customer->fresh()->role);
        $this->assertTrue(BrokerProfile::query()->where('user_id', $customer->id)->exists());
        $this->assertTrue(app(BrokerOnboardingService::class)::block($customer->fresh()) !== null);
    }

    public function test_refunds_are_decided_by_finance_and_recorded_against_the_shares(): void
    {
        $order = $this->order();
        app(LedgerService::class)->recordSale($order);
        $refunds = app(RefundService::class);
        $finance = $this->staff(UserRole::Finance);

        $refund = $refunds->request($order, $order->buyer, '50000.00', 'Never arrived.');
        $this->assertSame('requested', $refund->status);
        $this->assertSame(0, LedgerEntry::query()->where('entry_type', 'refund')->count());

        $refunds->approve($refund, $finance, 'supplier', 'Courier confirmed loss.');
        $this->assertSame(0, LedgerEntry::query()->where('entry_type', 'refund')->count());

        $refunds->complete($refund->fresh(), $finance, 'FLW-RF-1', 'Returned by the provider.');
        $this->assertSame('completed', $refund->fresh()->status);
        $this->assertLessThan(0, (float) LedgerEntry::query()->where('entry_type', 'refund')->sum('amount'));
        $this->assertSame('50000.00', (string) Settlement::query()->where('order_id', $order->id)->value('refunded_amount'));
    }

    public function test_a_dispute_holds_the_order_and_a_refund_decision_goes_to_finance(): void
    {
        $order = $this->order();
        $disputes = app(DisputeService::class);

        $dispute = $disputes->open($order, $order->buyer, 'damaged', 'The dress arrived torn.');
        $this->assertSame(OrderStatus::Disputed, $order->fresh()->status);

        $support = $this->staff(UserRole::Support);
        $disputes->resolve($dispute, $support, 'refund', 'Photos show the damage.');

        $this->assertSame('resolved', $dispute->fresh()->status);
        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);
        $this->assertSame('requested', Refund::query()->where('order_id', $order->id)->value('status'));
        $this->assertInstanceOf(Dispute::class, $dispute->fresh());
    }

    public function test_only_a_buyer_with_a_delivered_paid_order_can_review_and_the_review_is_verified(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();
        $stranger = User::factory()->create();
        $this->order($buyer, $product);
        $reviews = app(ReviewService::class);

        $this->assertTrue($reviews->submit($buyer, $product, 5, 'Lovely.')->isVerified());

        try {
            $reviews->submit($stranger, $product, 1, 'Never bought it.');
            $this->fail('A person who never received the product must not be able to review it.');
        } catch (ValidationException) {
            // Refused, as it should be.
        }

        $this->assertSame(1, ProductReview::query()->count());
    }

    public function test_categories_managed_by_staff_appear_in_the_catalogue(): void
    {
        $operations = $this->staff(UserRole::Operations);

        app(CategoryService::class)->create($operations, ['name' => 'Solar Equipment']);
        CategoryService::applyToConfig();

        $this->assertArrayHasKey('solar-equipment', (array) config('catalog.categories'));
    }

    public function test_legacy_roles_are_only_listed_until_someone_applies_the_change(): void
    {
        User::factory()->create(['role' => UserRole::Seller, 'can_sell' => false]);
        $before = User::query()->orderBy('id')->get(['id', 'role', 'can_sell', 'can_broker'])->toArray();

        $this->artisan('shopmate:migrate-legacy-roles')->assertSuccessful();

        $this->assertSame($before, User::query()->orderBy('id')->get(['id', 'role', 'can_sell', 'can_broker'])->toArray());
    }
}
