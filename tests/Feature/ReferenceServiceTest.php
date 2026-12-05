<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\Product;
use App\Models\SourcingRequest;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\ReferenceService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

/**
 * Every reference people quote comes from ReferenceService: a prefix and eight
 * random characters, claimed once and never issued again.
 */
class ReferenceServiceTest extends TestCase
{
    use RefreshDatabase;

    private const PAY_URL = 'https://checkout.flutterwave.com/v3/hosted/pay/ref';

    private function product(): Product
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        return $seller->products()->create(['name' => 'Kettle', 'price' => '100000.00', 'status' => ProductStatus::Approved]);
    }

    /** @param array<string, mixed> $attributes */
    private function order(Product $product, User $buyer, array $attributes = []): Order
    {
        return Order::query()->create([
            'tx_ref' => 'flw-ref-'.bin2hex(random_bytes(4)),
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'quantity' => 1,
            'unit_price' => '100000.00',
            'gross_amount' => '100000.00',
            'platform_fee_amount' => '5000.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '95000.00',
            'currency' => 'UGX',
            'status' => OrderStatus::PendingPayment,
            'payment_status' => PaymentStatus::Pending,
            ...$attributes,
        ]);
    }

    public function test_a_reference_has_a_prefix_and_eight_unambiguous_characters(): void
    {
        $service = app(ReferenceService::class);

        foreach (ReferenceService::PREFIXES as $type => $prefix) {
            $reference = $service->issue($type);

            $this->assertStringStartsWith($prefix.'-', $reference);
            $this->assertTrue(ReferenceService::isStandard($reference), $reference);
            $this->assertDatabaseHas('issued_references', ['reference' => $reference, 'type' => $type]);
        }

        $this->expectException(RuntimeException::class);
        $service->issue('nothing');
    }

    public function test_a_collision_draws_another_reference(): void
    {
        $draws = ['AAAA', 'BBBB', 'AAAA', 'BBBB', 'CCCC', 'DDDD'];
        $service = new class($draws) extends ReferenceService
        {
            /** @param list<string> $draws */
            public function __construct(private array $draws) {}

            protected function chunk(): string
            {
                return array_shift($this->draws) ?? 'ZZZZ';
            }
        };

        $first = $service->issue('order');
        $second = $service->issue('order');

        $this->assertSame('ORD-AAAA-BBBB', $first);
        $this->assertSame('ORD-CCCC-DDDD', $second);
        $this->assertSame(2, DB::table('issued_references')->count());
    }

    public function test_a_claimed_reference_cannot_be_claimed_again(): void
    {
        $service = app(ReferenceService::class);

        $this->assertTrue($service->claim('order', 'SM-OLD00001'));
        $this->assertFalse($service->claim('order', 'SM-OLD00001'));
    }

    public function test_records_get_a_reference_and_keep_one_that_is_given(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();

        $made = $this->order($product, $buyer);
        $kept = $this->order($product, $buyer, ['order_number' => 'SM-LEGACY01']);

        $this->assertTrue(ReferenceService::isStandard($made->order_number));
        $this->assertStringStartsWith('ORD-', $made->order_number);
        $this->assertSame('SM-LEGACY01', $kept->fresh()->order_number);
        $this->assertDatabaseHas('issued_references', ['reference' => 'SM-LEGACY01']);

        $broker = SupplierApplication::query()->create(['user_id' => $buyer->id, 'kind' => SupplierApplication::KIND_BROKER]);
        $supplier = SupplierApplication::query()->create(['user_id' => User::factory()->create()->id]);

        $this->assertStringStartsWith('BRK-', $broker->reference);
        $this->assertStringStartsWith('SUP-', $supplier->reference);
    }

    public function test_a_reference_is_never_issued_again_after_the_record_is_deleted(): void
    {
        $request = SourcingRequest::query()->create([
            'buyer_id' => User::factory()->create()->id,
            'title' => 'Bulk rice',
            'category' => 'food',
            'quantity' => 10,
            'budget_min' => 1000,
            'budget_max' => 2000,
            'status' => 'open',
        ]);
        $reference = $request->reference;
        $this->assertStringStartsWith('REQ-', $reference);

        $request->delete();

        $this->assertDatabaseMissing('sourcing_requests', ['reference' => $reference]);
        $this->assertFalse(app(ReferenceService::class)->claim('sourcing_request', $reference));
    }

    public function test_many_references_in_a_row_are_all_different(): void
    {
        $service = app(ReferenceService::class);
        $all = [];

        for ($i = 0; $i < 300; $i++) {
            $all[] = $service->issue('order');
        }

        $this->assertCount(300, array_unique($all));
        $this->assertSame(300, DB::table('issued_references')->count());
    }

    public function test_checkout_creates_standard_order_numbers_and_one_order_per_key(): void
    {
        config(['services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX']);
        Http::fake(['*/payments' => Http::response(['data' => ['link' => self::PAY_URL]])]);
        $product = $this->product();
        $buyer = User::factory()->create();
        $data = ['product_id' => $product->id, 'quantity' => 1, 'shipping_address' => 'Plot 1', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000', 'idempotency_key' => 'key-one-0123456789abcdef'];

        for ($i = 0; $i < 3; $i++) {
            $this->actingAs($buyer)->post(route('orders.checkout'), $data)->assertRedirect(self::PAY_URL);
        }

        $order = Order::query()->sole();
        $this->assertSame('key-one-0123456789abcdef', $order->idempotency_key);
        $this->assertTrue(ReferenceService::isStandard($order->order_number));
        Http::assertSentCount(1);

        // The same key for a different purchase is refused, not merged.
        $this->actingAs($buyer)->post(route('orders.checkout'), [...$data, 'quantity' => 2])->assertSessionHasErrors('payment');
        $this->assertDatabaseCount('orders', 1);

        // Another buyer may use the same key.
        $other = User::factory()->create();
        $this->actingAs($other)->post(route('orders.checkout'), $data)->assertRedirect(self::PAY_URL);
        $this->assertDatabaseCount('orders', 2);
    }

    public function test_a_failed_payment_start_frees_the_key_for_a_retry(): void
    {
        config(['services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX']);
        Http::fake(['*/payments' => Http::sequence()->push([], 500)->push(['data' => ['link' => self::PAY_URL]])]);
        $product = $this->product();
        $buyer = User::factory()->create();
        $data = ['product_id' => $product->id, 'quantity' => 1, 'shipping_address' => 'Plot 1', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000', 'idempotency_key' => 'key-retry-0123456789abc'];

        $this->actingAs($buyer)->post(route('orders.checkout'), $data)->assertSessionHasErrors('payment');
        $this->actingAs($buyer)->post(route('orders.checkout'), $data)->assertRedirect(self::PAY_URL);

        $this->assertSame(1, Order::query()->where('payment_status', PaymentStatus::Pending)->count());
    }

    public function test_the_callback_and_webhook_for_one_transaction_make_one_payment_record(): void
    {
        config(['services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.webhook_secret_hash' => 'hash', 'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX']);
        $order = $this->order($this->product(), User::factory()->create());
        Http::fake(['*/verify' => Http::response(['data' => ['status' => 'successful', 'tx_ref' => $order->tx_ref, 'currency' => 'UGX', 'amount' => 100000.0]])]);

        for ($i = 0; $i < 3; $i++) {
            $this->postJson(route('webhooks.flutterwave'), ['data' => ['id' => 5551, 'tx_ref' => $order->tx_ref]], ['verif-hash' => 'hash'])->assertOk();
        }

        $this->assertSame(1, PaymentAttempt::query()->where('provider_transaction_id', '5551')->count());
        $this->assertStringStartsWith('PMT-', (string) PaymentAttempt::query()->sole()->reference);
        $this->assertSame(PaymentStatus::Successful, $order->fresh()->payment_status);
    }

    public function test_one_provider_transaction_cannot_belong_to_two_orders(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();
        $this->order($product, $buyer, ['flw_transaction_id' => '777']);

        $this->expectException(UniqueConstraintViolationException::class);
        $this->order($product, $buyer, ['flw_transaction_id' => '777']);
    }

    public function test_backfill_reports_then_fills_registers_and_audits(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();
        $legacy = $this->order($product, $buyer, ['order_number' => 'SM-OLDORDER']);
        DB::table('issued_references')->where('reference', 'SM-OLDORDER')->delete();
        $request = SourcingRequest::query()->create(['buyer_id' => $buyer->id, 'title' => 'Rice', 'category' => 'food', 'quantity' => 1, 'budget_min' => 1, 'budget_max' => 2, 'status' => 'open']);
        DB::table('sourcing_requests')->where('id', $request->id)->update(['reference' => null]);
        DB::table('issued_references')->where('reference', 'like', 'REQ-%')->delete();

        $this->artisan('shopmate:backfill-references')->assertSuccessful();
        $this->assertNull(DB::table('sourcing_requests')->value('reference'));

        $this->artisan('shopmate:backfill-references', ['--apply' => true])->assertFailed();

        $this->artisan('shopmate:backfill-references', ['--apply' => true, '--reason' => 'Before reference standard'])->assertSuccessful();

        $filled = (string) DB::table('sourcing_requests')->value('reference');
        $this->assertStringStartsWith('REQ-', $filled);
        $this->assertSame('SM-OLDORDER', $legacy->fresh()->order_number);
        $this->assertDatabaseHas('issued_references', ['reference' => 'SM-OLDORDER']);
        $this->assertDatabaseHas('admin_actions', ['action' => 'references_backfilled', 'reason' => 'Before reference standard']);

        $before = AdminAction::query()->count();
        $this->artisan('shopmate:backfill-references', ['--apply' => true, '--reason' => 'again'])->assertSuccessful();
        $this->assertSame($filled, (string) DB::table('sourcing_requests')->value('reference'));
        $this->assertSame($before, AdminAction::query()->count());
    }

    public function test_backfill_refuses_production_without_confirmation(): void
    {
        $this->app->detectEnvironment(fn () => 'production');

        $this->artisan('shopmate:backfill-references', ['--apply' => true, '--reason' => 'test'])->assertFailed();
    }
}
