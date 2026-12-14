<?php

namespace Tests\Feature;

use App\Analytics\Aggregator;
use App\Analytics\Backfill;
use App\Analytics\Exporter;
use App\Analytics\Filters;
use App\Analytics\InsightEngine;
use App\Analytics\Modules;
use App\Analytics\Period;
use App\Analytics\Retention;
use App\Analytics\Settings;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Aire BI: who may open it, that every section answers (empty and with data), that events are validated and private,
 * and that orders, money and history are read exactly as they were recorded.
 */
class AireBiTest extends TestCase
{
    use RefreshDatabase;

    private const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';

    private function admin(): User
    {
        return User::factory()->create(['role' => UserRole::Superadmin]);
    }

    private function product(User $seller, array $extra = []): Product
    {
        return $seller->products()->create($extra + ['name' => 'Ceramic Diffuser', 'price' => '80000.00', 'status' => ProductStatus::Approved, 'category' => 'home-living', 'subcategory' => 'Decor']);
    }

    private function order(User $buyer, User $seller, Product $product, array $extra = []): Order
    {
        static $n = 0;
        $n++;

        return Order::query()->create($extra + [
            'order_number' => 'SM-BI'.str_pad((string) $n, 6, '0', STR_PAD_LEFT), 'tx_ref' => 'bi-ref-'.$n, 'buyer_id' => $buyer->id, 'seller_id' => $seller->id, 'product_id' => $product->id,
            'quantity' => 1, 'unit_price' => '80000.00', 'gross_amount' => '80000.00', 'platform_fee_amount' => '4000.00', 'broker_earning_amount' => '0.00', 'seller_net_amount' => '76000.00',
            'currency' => 'UGX', 'status' => OrderStatus::Processing, 'payment_status' => PaymentStatus::Successful,
        ]);
    }

    /** @return list<string> */
    private function biRoutes(): array
    {
        return ['/admin/bi/catalogue', '/admin/bi/module/executive', '/admin/bi/options/category'];
    }

    public function test_only_the_super_admin_can_open_any_bi_route(): void
    {
        foreach ([UserRole::Customer, UserRole::Seller, UserRole::Broker, UserRole::Operations, UserRole::Support, UserRole::Finance] as $role) {
            $user = User::factory()->create(['role' => $role]);

            foreach ($this->biRoutes() as $url) {
                $this->actingAs($user)->getJson($url)->assertForbidden();
            }

            $this->actingAs($user)->postJson('/admin/bi/exports', ['report' => 'sales', 'format' => 'csv'])->assertForbidden();
            $this->actingAs($user)->putJson('/admin/bi/settings', ['reason' => 'because', 'values' => ['collect' => false]])->assertForbidden();
            $this->actingAs($user)->getJson('/admin/bi/exports/1')->assertForbidden();
        }

        foreach ($this->biRoutes() as $url) {
            auth()->logout();
            $this->getJson($url)->assertUnauthorized();
            $this->actingAs($this->admin())->getJson($url)->assertOk();
        }
    }

    public function test_every_section_and_view_answers_when_empty_and_with_data(): void
    {
        $this->withoutMiddleware(ThrottleRequests::class);
        $admin = $this->admin();

        foreach ([false, true] as $withData) {
            if ($withData) {
                $seller = User::factory()->create(['role' => UserRole::Seller]);
                $buyer = User::factory()->create(['role' => UserRole::Customer]);
                $product = $this->product($seller);
                $this->order($buyer, $seller, $product, ['status' => OrderStatus::Delivered]);
                $this->order($buyer, $seller, $product, ['status' => OrderStatus::Cancelled]);
                $this->actingAs($buyer)->withHeaders(['User-Agent' => self::BROWSER])->get('/products?q=lamp');
            }

            foreach (Modules::ALL as $id => $class) {
                $views = array_keys($class::meta()['views']) ?: [''];

                foreach ($views as $view) {
                    $this->actingAs($admin)->getJson("/admin/bi/module/{$id}?period=last30&compare=previous&view={$view}")
                        ->assertOk()->assertJsonStructure(['id', 'title', 'period', 'tiles', 'blocks', 'coverage']);
                }

                // The same section with every comparison and a wide period, and a hostile filter value.
                $this->actingAs($admin)->getJson("/admin/bi/module/{$id}?period=all&compare=none&granularity=month&category=%27%3Bdrop&supplier=abc")->assertOk();
            }
        }

        $this->actingAs($admin)->getJson('/admin/bi/module/nothing')->assertNotFound();
    }

    public function test_filters_options_are_searchable_and_dependent(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->getJson('/admin/bi/options/category?q=elec')->assertOk()->assertJsonPath('options.0.label', 'Electronics');
        $this->actingAs($admin)->getJson('/admin/bi/options/subcategory?category=gadget')->assertOk()->assertJsonFragment(['label' => 'Phones'])->assertJsonMissing(['label' => 'Furniture']);
        $this->actingAs($admin)->getJson('/admin/bi/options/not_a_filter')->assertNotFound();
    }

    public function test_an_order_is_attributed_once_and_keeps_its_category_when_the_product_changes(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $product = $this->product($seller);
        $order = $this->order($buyer, $seller, $product, ['status' => OrderStatus::Delivered, 'snapshot' => ['category' => 'home-living', 'subcategory' => 'Decor']]);

        $order->update(['status' => OrderStatus::Delivered]);
        $order->update(['payment_status' => PaymentStatus::Successful]);

        $this->assertSame(1, DB::table('analytics_attributions')->where('order_id', $order->id)->count());
        $this->assertSame(1, DB::table('analytics_events')->where('name', 'order_placed')->count(), 'A repeated save never records the order twice.');
        $this->assertTrue((bool) DB::table('analytics_attributions')->where('order_id', $order->id)->value('is_new_customer'));

        // The product moves category later; history keeps the category the order was placed in.
        $product->update(['category' => 'gadget']);
        $report = Modules::make('sales', Request::create('/', 'GET', ['period' => 'last30', 'view' => 'category']))->run();
        $table = collect($report['blocks'])->firstWhere('type', 'table');
        $this->assertSame('Home & Living', $table['rows'][0]['label'] ?? null);
    }

    public function test_money_figures_use_the_order_snapshots_and_the_cancelled_orders_are_excluded(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $product = $this->product($seller);
        $this->order($buyer, $seller, $product, ['status' => OrderStatus::Delivered, 'gross_amount' => '100000.00', 'platform_fee_amount' => '5000.00']);
        $this->order($buyer, $seller, $product, ['status' => OrderStatus::Cancelled, 'gross_amount' => '999999.00']);
        $product->update(['price' => '1.00']);

        $report = Modules::make('executive', Request::create('/', 'GET', ['period' => 'last30']))->run();
        $gmv = collect($report['tiles'])->first(fn ($t) => str_contains(strtolower($t['label']), 'sales') || str_contains(strtolower($t['label']), 'value'));

        $this->assertNotNull($gmv);
        $this->assertEquals(100000, $gmv['value']);
    }

    public function test_the_collector_accepts_only_catalogued_client_events_and_ignores_the_rest(): void
    {
        $payload = ['events' => [
            ['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home'],
            ['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home'],      // duplicate
            ['id' => 'bbbbbb123456', 'name' => 'order_paid'],                          // server-only event
            ['id' => 'cccccc123456', 'name' => 'made_up'],
            ['id' => 'dddddd123456', 'name' => 'feature_used', 'feature' => 'wishlist', 'email' => 'a@b.c', 'password' => 'x'],
            ['id' => 'x', 'name' => 'page_view'],                                       // bad id
        ]];

        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', $payload)->assertOk();

        $this->assertSame(2, DB::table('analytics_events')->count());
        $this->assertSame(['feature_used', 'page_view'], DB::table('analytics_events')->orderBy('name')->pluck('name')->all());
        $this->assertStringNotContainsString('a@b.c', (string) json_encode(DB::table('analytics_events')->get()));
    }

    public function test_the_collector_refuses_oversized_bodies_and_never_breaks_a_guest(): void
    {
        $big = ['events' => array_fill(0, 400, ['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home'])];
        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', $big)->assertStatus(413);
        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', ['events' => 'nope'])->assertOk()->assertJson(['accepted' => 0]);
        $this->get('/')->assertOk();
    }

    public function test_privacy_signals_bots_and_staff_are_not_counted(): void
    {
        $event = ['events' => [['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home']]];

        $this->withHeaders(['User-Agent' => self::BROWSER, 'DNT' => '1'])->postJson('/a/e', $event);
        $this->withHeaders(['User-Agent' => self::BROWSER, 'Sec-GPC' => '1'])->postJson('/a/e', $event);
        $this->withHeaders(['User-Agent' => 'Googlebot/2.1'])->postJson('/a/e', $event);
        $this->assertSame(0, DB::table('analytics_events')->count());

        $this->flushHeaders();
        $this->actingAs($this->admin())->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', $event);
        $this->assertSame(1, DB::table('analytics_events')->where('is_internal', true)->count());

        // Staff events never reach a report.
        $this->assertSame(0, DB::table('analytics_events')->where('is_internal', false)->count());
    }

    public function test_collection_can_be_switched_off_without_touching_orders(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->putJson('/admin/bi/settings', ['reason' => 'Pausing collection for a test', 'values' => ['collect' => false]])->assertOk();

        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', ['events' => [['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home']]]);
        $this->assertSame(0, DB::table('analytics_events')->count());

        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->order(User::factory()->create(), $seller, $this->product($seller));
        $this->assertSame(1, DB::table('orders')->count());
    }

    public function test_settings_are_validated_and_every_change_is_audited_with_a_reason(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->putJson('/admin/bi/settings', ['values' => ['session_minutes' => 30]])->assertUnprocessable();
        $this->actingAs($admin)->putJson('/admin/bi/settings', ['reason' => 'Too small', 'values' => ['session_minutes' => 1]])->assertUnprocessable()->assertJsonPath('errors.session_minutes.0', 'Use a number from 5 to 240.');
        $this->assertSame(30, Settings::int('session_minutes'));

        $this->actingAs($admin)->putJson('/admin/bi/settings', ['reason' => 'Longer sessions suit our buyers', 'values' => ['session_minutes' => 45]])->assertOk();
        $this->assertSame(45, Settings::int('session_minutes'));
        $this->assertDatabaseHas('admin_actions', ['action' => 'analytics_settings_changed', 'reason' => 'Longer sessions suit our buyers']);
    }

    public function test_exports_are_super_admin_only_formula_safe_and_expire(): void
    {
        Storage::fake('local');
        $admin = $this->admin();

        $this->assertSame("'=SUM(A1)", Exporter::safe('=SUM(A1)'));
        $this->assertSame("'@cmd", Exporter::safe('@cmd'));
        $this->assertSame("'+1", Exporter::safe('+1'));
        $this->assertSame(-5, Exporter::safe(-5));
        $this->assertSame('plain', Exporter::safe('plain'));

        $csv = Exporter::csv(['A', 'B'], [['x', 1]]);
        $this->assertStringContainsString("A,B\n", $csv);
        $zip = Exporter::xlsx(['A'], [["'=1+1"], [3]]);
        $this->assertSame('PK', substr($zip, 0, 2));

        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->order(User::factory()->create(), $seller, $this->product($seller));

        $this->actingAs($admin)->postJson('/admin/bi/exports', ['report' => 'sales', 'format' => 'csv', 'params' => ['period' => 'last30', 'view' => 'category']])->assertOk();
        $export = DB::table('analytics_exports')->first();
        $this->assertSame('ready', $export->status, (string) $export->error);
        $this->assertGreaterThan(0, $export->rows);

        $this->actingAs($admin)->get('/admin/bi/exports/'.$export->id)->assertOk();
        $this->actingAs(User::factory()->create(['role' => UserRole::Finance]))->get('/admin/bi/exports/'.$export->id)->assertForbidden();

        DB::table('analytics_exports')->where('id', $export->id)->update(['expires_at' => now()->subMinute()]);
        $this->actingAs($admin)->get('/admin/bi/exports/'.$export->id)->assertNotFound();
        $this->actingAs($admin)->postJson('/admin/bi/exports', ['report' => 'not_real', 'format' => 'csv'])->assertUnprocessable();
    }

    public function test_retention_dry_run_removes_nothing_and_business_records_are_never_pruned(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $order = $this->order(User::factory()->create(), $seller, $this->product($seller));
        DB::table('analytics_events')->insert(['dedupe_key' => 'old', 'name' => 'page_view', 'schema_version' => 1, 'occurred_at' => now()->subDays(900), 'received_at' => now()->subDays(900), 'is_internal' => false]);
        DB::table('analytics_runs')->insert(['kind' => 'aggregate', 'status' => 'done', 'dry_run' => false, 'to_day' => now()->subDay()->toDateString(), 'started_at' => now(), 'finished_at' => now()]);

        $dry = Retention::prune(true);
        $this->assertSame(1, $dry['events']);
        $this->assertSame(1, DB::table('analytics_events')->where('dedupe_key', 'old')->count());

        Retention::prune(false);
        $this->assertSame(0, DB::table('analytics_events')->where('dedupe_key', 'old')->count());
        $this->assertSame(1, DB::table('orders')->where('id', $order->id)->count());
        $this->assertSame(1, DB::table('analytics_attributions')->where('order_id', $order->id)->count());
    }

    public function test_raw_events_are_not_pruned_before_they_are_summarised(): void
    {
        DB::table('analytics_events')->insert(['dedupe_key' => 'old', 'name' => 'page_view', 'schema_version' => 1, 'occurred_at' => now()->subDays(900), 'received_at' => now()->subDays(900), 'is_internal' => false]);

        $this->assertSame(0, Retention::prune(false)['events']);
        $this->assertSame(1, DB::table('analytics_events')->count());
    }

    public function test_backfill_is_idempotent_and_never_invents_a_source(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $order = $this->order(User::factory()->create(), $seller, $this->product($seller));
        DB::table('analytics_attributions')->where('order_id', $order->id)->delete();

        $this->assertSame(1, Backfill::run(true)['orders']);
        $this->assertSame(0, DB::table('analytics_attributions')->count());

        $this->assertSame(1, Backfill::run()['added']);
        $this->assertSame(0, Backfill::run()['added']);
        $this->assertSame('unknown', DB::table('analytics_attributions')->value('last_source'));
        $this->assertSame(0, DB::table('analytics_events')->whereNotIn('name', ['order_placed', 'registration'])->count(), 'No browsing history is made up.');
    }

    public function test_insights_need_a_minimum_sample_and_keep_their_review_state(): void
    {
        $period = Period::from(['period' => 'last30', 'compare' => 'previous']);
        $this->assertSame(0, InsightEngine::generate($period)['found']);

        DB::table('analytics_events')->insert(array_map(fn (int $i): array => ['dedupe_key' => "s{$i}", 'name' => 'search', 'schema_version' => 1, 'occurred_at' => now(), 'received_at' => now(), 'is_internal' => false, 'term' => 'solar lamp', 'results' => 0], range(1, 4)));

        $first = InsightEngine::generate($period);
        $this->assertSame(1, $first['new']);
        $id = DB::table('analytics_insights')->value('id');

        $this->actingAs($this->admin())->postJson("/admin/bi/insights/{$id}", ['status' => 'dismissed'])->assertOk();
        $again = InsightEngine::generate($period);
        $this->assertSame(0, $again['new']);
        $this->assertSame('dismissed', DB::table('analytics_insights')->value('status'));
    }

    public function test_a_few_searches_are_not_called_unmet_demand(): void
    {
        DB::table('analytics_events')->insert(['dedupe_key' => 's1', 'name' => 'search', 'schema_version' => 1, 'occurred_at' => now(), 'received_at' => now(), 'is_internal' => false, 'term' => 'rare', 'results' => 0]);

        $this->assertSame(0, InsightEngine::generate(Period::from(['period' => 'last30']))['found']);
    }

    public function test_search_terms_are_cleaned_of_contact_details(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->product($seller);

        $this->withHeaders(['User-Agent' => self::BROWSER])->get('/products?q='.urlencode('call 0772123456 or me@example.com'))->assertOk();
        $this->withHeaders(['User-Agent' => self::BROWSER])->get('/products?q=ceramic')->assertOk();

        $terms = DB::table('analytics_events')->where('name', 'search')->pluck('term')->all();
        $this->assertNotContains('call 0772123456 or me@example.com', $terms);
        $this->assertStringNotContainsString('@', implode(' ', array_map('strval', $terms)));
        $this->assertStringNotContainsString('0772', implode(' ', array_map('strval', $terms)));
    }

    public function test_private_request_only_products_are_never_recorded(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $private = $this->product($seller, ['visibility' => 'private', 'name' => 'Secret thing']);

        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', ['events' => [['id' => 'abcdef123456', 'name' => 'product_click', 'product' => $private->id]]]);

        $this->assertSame(0, DB::table('analytics_events')->whereNotNull('product_id')->count());
    }

    public function test_filters_are_allowlisted_and_the_period_is_in_kampala_time(): void
    {
        $f = Filters::fromRequest(Request::create('/', 'GET', ['category' => ['a', 'b'], 'evil' => 'x', 'granularity' => 'decade', 'basis' => 'x']));
        $this->assertSame(['a', 'b'], $f->get('category'));
        $this->assertNull($f->active()['evil'] ?? null);
        $this->assertSame('day', $f->granularity);

        $p = Period::from(['period' => 'custom', 'from' => '2026-03-01', 'to' => '2026-03-01']);
        $this->assertSame('2026-02-28 21:00:00', $p->utcFrom()->toDateTimeString());
        $this->assertSame('2026-03-01 21:00:00', $p->utcTo()->toDateTimeString());
    }

    public function test_spend_is_recorded_audited_and_removed_by_the_super_admin_only(): void
    {
        $admin = $this->admin();
        $this->actingAs(User::factory()->create(['role' => UserRole::Finance]))->postJson('/admin/bi/spend', ['source' => 'facebook', 'spent_on' => '2026-01-01', 'amount' => 5000])->assertForbidden();

        $id = $this->actingAs($admin)->postJson('/admin/bi/spend', ['source' => 'facebook', 'campaign' => 'launch', 'spent_on' => '2026-01-01', 'amount' => 5000])->assertOk()->json('id');
        $this->assertDatabaseHas('analytics_marketing_spend', ['id' => $id, 'source' => 'facebook']);
        $this->actingAs($admin)->postJson('/admin/bi/spend', ['source' => 'Bad Source!', 'spent_on' => '2026-01-01', 'amount' => 1])->assertUnprocessable();

        $this->actingAs($admin)->deleteJson("/admin/bi/spend/{$id}")->assertOk();
        $this->assertSame(2, AdminAction::query()->whereIn('action', ['analytics_spend_recorded', 'analytics_spend_removed'])->count());
    }

    public function test_the_aggregate_is_rebuilt_identically_when_run_twice(): void
    {
        $this->withHeaders(['User-Agent' => self::BROWSER])->postJson('/a/e', ['events' => [['id' => 'abcdef123456', 'name' => 'page_view', 'feature' => 'home']]]);
        $day = CarbonImmutable::now('Africa/Kampala');

        Aggregator::day($day);
        $first = DB::table('analytics_daily')->orderBy('id')->get(['day', 'event', 'dim', 'dim_key', 'events', 'visitors'])->toArray();
        Aggregator::day($day);

        $this->assertNotEmpty($first);
        $this->assertEquals($first, DB::table('analytics_daily')->orderBy('id')->get(['day', 'event', 'dim', 'dim_key', 'events', 'visitors'])->toArray());
    }
}
