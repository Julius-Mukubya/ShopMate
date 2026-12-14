<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Customer segment and district filters, the product filter on regional performance, and bought-together. */
class AireBiCustomerAndProductReportsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(string $name): Product
    {
        return $this->seller->products()->create(['name' => $name, 'price' => '10000.00', 'status' => ProductStatus::Approved, 'category' => 'home-living', 'subcategory' => 'Decor']);
    }

    private function group(User $buyer): int
    {
        static $n = 0;
        $n++;

        return (int) DB::table('payment_groups')->insertGetId(['buyer_id' => $buyer->id, 'tx_ref' => 'grp-'.$n, 'fingerprint' => 'f'.$n, 'amount' => '1.00', 'currency' => 'UGX', 'status' => 'paid', 'created_at' => now(), 'updated_at' => now()]);
    }

    private function order(User $buyer, Product $product, ?int $group = null, string $city = 'Kampala', string $status = 'processing'): Order
    {
        static $n = 0;
        $n++;

        return Order::query()->create([
            'order_number' => 'SM-CF'.str_pad((string) $n, 6, '0', STR_PAD_LEFT), 'tx_ref' => 'cf-ref-'.$n, 'buyer_id' => $buyer->id, 'seller_id' => $this->seller->id, 'product_id' => $product->id,
            'payment_group_id' => $group, 'shipping_city' => $city, 'quantity' => 1, 'unit_price' => '10000.00', 'gross_amount' => '10000.00', 'platform_fee_amount' => '500.00',
            'broker_earning_amount' => '0.00', 'seller_net_amount' => '9500.00', 'currency' => 'UGX', 'status' => OrderStatus::from($status), 'payment_status' => PaymentStatus::Successful,
        ]);
    }

    /** @return array<string, mixed> */
    private function module(string $module, string $query = ''): array
    {
        return $this->actingAs($this->admin)->getJson("/admin/bi/module/{$module}?period=all".$query)->assertOk()->json();
    }

    private function block(array $body, string $title): array
    {
        return collect($body['blocks'])->firstWhere('title', $title) ?? [];
    }

    public function test_bought_together_counts_checkouts_not_lines_and_flags_a_thin_sample(): void
    {
        [$lamp, $kettle, $mug] = [$this->product('Solar lamp'), $this->product('Kettle'), $this->product('Mug')];
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        // Six checkouts with lamp + kettle (the kettle line twice in one: still one pair), one with lamp + mug, one cancelled.
        foreach (range(1, 6) as $i) {
            $g = $this->group($buyer);
            $this->order($buyer, $lamp, $g);
            $this->order($buyer, $kettle, $g);

            if ($i === 1) {
                $this->order($buyer, $kettle, $g);
            }
        }

        $g = $this->group($buyer);
        $this->order($buyer, $lamp, $g);
        $this->order($buyer, $mug, $g);
        $g = $this->group($buyer);
        $this->order($buyer, $lamp, $g);
        $this->order($buyer, $mug, $g, 'Kampala', 'cancelled');
        // A single-line checkout and an order with no checkout group never form a pair.
        $this->order($buyer, $mug, $this->group($buyer));
        $this->order($buyer, $kettle, null);

        $body = $this->module('products', '&view=bought_together');
        $rows = $this->block($body, 'Product pairs')['rows'];
        $byLabel = collect($rows)->keyBy('label');

        $this->assertSame(6, $byLabel['Solar lamp + Kettle']['n']);
        $this->assertSame('Enough to note', $byLabel['Solar lamp + Kettle']['sample']);
        $this->assertSame(1, $byLabel['Solar lamp + Mug']['n']);
        $this->assertSame('Too few to rely on', $byLabel['Solar lamp + Mug']['sample']);
        $this->assertSame(0.75, (float) $byLabel['Solar lamp + Kettle']['first']);
        $this->assertCount(2, $rows);

        $filtered = $this->block($this->module('products', '&view=bought_together&product='.$mug->id), 'Product pairs')['rows'];
        $this->assertSame(['Solar lamp + Mug'], array_column($filtered, 'label'));
    }

    public function test_the_customer_segment_and_district_filters_narrow_customer_figures(): void
    {
        $item = $this->product('Solar lamp');
        $once = User::factory()->create(['role' => UserRole::Customer]);
        $often = User::factory()->create(['role' => UserRole::Customer]);
        $this->order($once, $item);

        foreach (range(1, 3) as $i) {
            $this->order($often, $item);
        }

        DB::table('user_addresses')->insert(['user_id' => $often->id, 'phone' => '0700000000', 'address' => 'Plot 1', 'city' => 'Mukono', 'district' => 'Mukono', 'is_default' => true, 'created_at' => now(), 'updated_at' => now()]);

        $buyers = fn (string $query): int => (int) collect($this->module('customers', $query)['tiles'])->firstWhere('label', 'Active buyers')['value'];

        $this->assertSame(2, $buyers(''));
        $this->assertSame(1, $buyers('&segment=repeat'));
        $this->assertSame(1, $buyers('&segment=one_time'));
        $this->assertSame(1, $buyers('&customer_district=mukono'));
        $this->assertSame(0, $buyers('&segment=one_time&customer_district=Mukono'));
        // An unknown segment matches nobody rather than everybody.
        $this->assertSame(0, $buyers('&segment=nonsense'));

        $options = $this->actingAs($this->admin)->getJson('/admin/bi/options/customer_district')->assertOk()->json('options');
        $this->assertSame(['Mukono'], array_column($options, 'value'));
        $this->assertSame(['one_time', 'repeat', 'frequent'], array_column($this->actingAs($this->admin)->getJson('/admin/bi/options/segment')->json('options'), 'value'));
    }

    public function test_regional_performance_can_be_narrowed_to_one_product(): void
    {
        [$lamp, $kettle] = [$this->product('Solar lamp'), $this->product('Kettle')];
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $this->order($buyer, $lamp, null, 'Kampala');
        $this->order($buyer, $lamp, null, 'Kampala');
        $this->order($buyer, $kettle, null, 'Mukono');

        $areas = fn (string $query): array => collect($this->block($this->module('geography', '&view=delivery'.$query), 'Delivery areas')['rows'])->pluck('orders', 'label')->all();

        $this->assertSame(['Kampala' => 2, 'Mukono' => 1], $areas(''));
        $this->assertSame(['Kampala' => 2], $areas('&product='.$lamp->id));
        $this->assertSame(['Mukono' => 1], $areas('&product='.$kettle->id));
        $this->assertSame(['Kampala' => 2], $areas('&product='.$lamp->id.'&city=kampala'));
        $this->assertSame([], $areas('&product='.$kettle->id.'&city=kampala'));
    }
}
