<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Services\BrokerPricingService;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class BrokerEarningTermsTest extends TestCase
{
    use RefreshDatabase;

    private User $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->supplier = User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(string $model = 'markup', ?string $percent = null, array $extra = []): Product
    {
        $product = $this->supplier->products()->create([
            'name' => 'Laptop '.Product::query()->count(), 'category' => 'electronics', 'price' => '100000.00', 'status' => ProductStatus::Approved,
        ]);
        $product->forceFill(['broker_earning_model' => $model, 'broker_earning_percent' => $percent, ...$extra])->save();

        return $this->complete($product);
    }

    private function broker(): User
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerApplication::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);

        return $broker;
    }

    private function service(): BrokerListingService
    {
        return app(BrokerListingService::class);
    }

    public function test_a_markup_sale_pays_the_broker_only_the_markup(): void
    {
        $product = $this->product('markup', '15.00');
        $listing = $this->service()->request($this->broker(), $product, 10);

        $split = app(BrokerPricingService::class)->calculateOrderSplit($product, $listing, 1);

        $this->assertSame(['110000.00', '10000.00', 'markup', null], [$split['unit_price'], $split['broker_earning_amount'], $split['broker_earning_model'], $split['broker_commission_percent']]);
        $this->assertSame('10.00', $split['broker_markup_percent']);
        // Supplier keeps the price they set, less the platform fee on the sale.
        $this->assertSame('94500.00', $split['seller_net_amount']);
    }

    public function test_a_commission_sale_keeps_the_suppliers_price_and_takes_the_commission_from_it(): void
    {
        $product = $this->product('commission', '10.00');
        $listing = $this->service()->request($this->broker(), $product, null);

        $this->assertSame(['commission', '100000.00', '10.00'], [$listing->earning_model, $listing->listing_price, $listing->commission_percent]);

        $split = app(BrokerPricingService::class)->calculateOrderSplit($product, $listing, 2);

        $this->assertSame('100000.00', $split['unit_price']);
        $this->assertSame('200000.00', $split['gross_amount']);
        $this->assertSame('20000.00', $split['broker_earning_amount']);
        // 200000 less 5% platform fee (10000) less the commission (20000).
        $this->assertSame('170000.00', $split['seller_net_amount']);
        $this->assertNull($split['broker_markup_percent']);
        $this->assertSame(['commission', '10.00'], [$split['broker_earning_model'], $split['broker_commission_percent']]);
    }

    public function test_the_broker_cannot_choose_a_price_on_a_commission_product(): void
    {
        $product = $this->product('commission', '10.00');
        $listing = $this->service()->request($this->broker(), $product, 15);

        $this->assertSame('100000.00', $listing->listing_price);
        $this->assertSame('0.00', $listing->markup_percent);
    }

    public function test_a_markup_above_the_products_own_limit_is_refused(): void
    {
        $product = $this->product('markup', '5.00');

        $this->expectException(ValidationException::class);
        $this->service()->request($this->broker(), $product, 8);
    }

    public function test_a_broker_holds_one_listing_per_product_in_code_and_in_the_database(): void
    {
        $product = $this->product('markup', '15.00');
        $broker = $this->broker();

        $first = $this->service()->request($broker, $product, 5);
        $again = $this->service()->request($broker, $product, 8);

        $this->assertSame($first->id, $again->id);
        $this->assertSame(1, BrokerListing::query()->where('broker_id', $broker->id)->count());

        $this->expectException(QueryException::class);
        BrokerListing::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'product_id' => $product->id,
            'broker_application_id' => $first->broker_application_id, 'markup_percent' => '5.00', 'listing_price' => '105000.00',
            'status' => BrokerListingStatus::Active,
        ]);
    }

    public function test_a_product_stops_taking_brokers_at_its_limit_and_an_ended_listing_frees_the_position(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 2]);
        [$a, $b, $c] = [$this->broker(), $this->broker(), $this->broker()];

        $listingA = $this->service()->request($a, $product, 5);
        $this->service()->request($b, $product, 5);

        try {
            $this->service()->request($c, $product, 5);
            $this->fail('A third broker was accepted.');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('maximum number of brokers', $e->errors()['product_id'][0]);
        }

        $this->assertSame(['limit' => 2, 'used' => 2, 'open' => 0, 'over' => false], $this->service()->capacity($product));

        $this->service()->end($listingA);
        $this->assertSame(1, $this->service()->capacity($product)['open']);
        $this->assertSame(BrokerListingStatus::Active, $this->service()->request($c, $product, 5)->status);
    }

    public function test_a_pause_keeps_the_position_and_the_broker_can_resume_it(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 1]);
        $broker = $this->broker();
        $listing = $this->service()->request($broker, $product, 5);
        $listing->update(['status' => BrokerListingStatus::Paused]);

        $this->assertSame(0, $this->service()->capacity($product)['open']);

        $this->actingAs($broker)->patch(route('broker.listings.update', $listing), ['status' => 'active'])->assertSessionDoesntHaveErrors();
        $this->assertSame(BrokerListingStatus::Active, $listing->refresh()->status);
    }

    public function test_the_limit_is_the_lowest_of_the_suppliers_and_the_platforms_and_is_configurable(): void
    {
        $product = $this->product('markup', '15.00');
        $this->assertSame(5, $this->service()->limitFor($product));

        PlatformSetting::setValue('broker_default_per_product', 8);
        $this->assertSame(8, $this->service()->limitFor($product));

        $product->forceFill(['max_brokers' => 30])->save();
        $this->assertSame(20, $this->service()->limitFor($product));

        PlatformSetting::setValue('broker_platform_max_per_product', 12);
        $this->assertSame(12, $this->service()->limitFor($product));
    }

    public function test_a_lowered_limit_keeps_existing_brokers_and_blocks_new_ones(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 3]);
        $brokers = [$this->broker(), $this->broker(), $this->broker()];

        foreach ($brokers as $broker) {
            $this->service()->request($broker, $product, 5);
        }

        $product->forceFill(['max_brokers' => 1])->save();

        $this->assertSame(['limit' => 1, 'used' => 3, 'open' => 0, 'over' => true], $this->service()->capacity($product));
        $this->assertSame(3, BrokerListing::query()->where('status', BrokerListingStatus::Active)->count());

        $this->expectException(ValidationException::class);
        $this->service()->request($this->broker(), $product, 5);
    }

    public function test_a_waiting_request_holds_no_place_and_the_limit_is_checked_again_at_approval(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 1, 'broker_requires_approval' => true]);
        $first = $this->service()->request($this->broker(), $product, 5);
        $second = $this->service()->request($this->broker(), $product, 5);

        // Both may ask while the place is free; neither holds it yet.
        $this->assertSame([BrokerListingStatus::AwaitingApproval, BrokerListingStatus::AwaitingApproval], [$first->status, $second->status]);
        $this->assertSame(1, $this->service()->capacity($product)['open']);
        $this->assertFalse(BrokerListing::query()->sellable()->whereKey($first->id)->exists());

        // The supplier approves one; the other can no longer be approved, so a request cannot take a place it was never given.
        $this->assertSame(BrokerListingStatus::Active, $this->service()->approve($first)->status);
        $this->assertSame(0, $this->service()->capacity($product)['open']);

        try {
            $this->service()->approve($second);
            $this->fail('A second approval passed the limit.');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('no free broker place', $e->errors()['listing'][0]);
        }

        $this->assertSame(BrokerListingStatus::AwaitingApproval, $second->refresh()->status);
        $this->assertSame(1, BrokerListing::query()->where('status', BrokerListingStatus::Active)->count());

        // A place that is then freed can be given to the waiting broker.
        $this->service()->end($first);
        $this->assertSame(BrokerListingStatus::Active, $this->service()->approve($second)->status);
    }

    public function test_a_new_request_is_refused_while_the_product_is_full_but_a_waiting_broker_keeps_waiting(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 1, 'broker_requires_approval' => true]);
        $waiting = $this->service()->request($this->broker(), $product, 5);
        $holder = $this->service()->request($this->broker(), $product, 5);
        $this->service()->approve($holder);

        try {
            $this->service()->request($this->broker(), $product, 5);
            $this->fail('A broker was accepted on a full product.');
        } catch (ValidationException) {
            // Expected.
        }

        // The one already waiting asks again (for example to change the markup) and keeps waiting.
        $this->assertSame(BrokerListingStatus::AwaitingApproval, $this->service()->request($waiting->broker, $product, 8)->status);
    }

    public function test_pauses_stock_shortages_and_accepting_terms_keep_the_place(): void
    {
        $product = $this->product('commission', '10.00', ['max_brokers' => 1, 'stock_quantity' => 0]);
        $broker = $this->broker();
        $listing = $this->service()->request($broker, $product, null);
        $listing->update(['status' => BrokerListingStatus::Paused]);

        // Out of stock and paused: still the broker's place, and nobody else can take it.
        $this->assertSame(0, $this->service()->capacity($product)['open']);

        $product->forceFill(['broker_earning_percent' => '12.00'])->save();
        $this->service()->acceptTerms($broker, $listing, null);

        $listing->refresh();
        $this->assertSame([BrokerListingStatus::Paused, '12.00'], [$listing->status, $listing->commission_percent]);
        $this->assertSame(0, $this->service()->capacity($product)['open']);
    }

    public function test_a_change_of_terms_stops_the_listing_until_the_broker_accepts_and_the_broker_is_told(): void
    {
        $product = $this->product('markup', '15.00');
        $broker = $this->broker();
        $listing = $this->service()->request($broker, $product, 10);
        $this->assertTrue(BrokerListing::query()->sellable()->whereKey($listing->id)->exists());

        $before = $product->only(['broker_earning_model', 'broker_earning_percent', 'max_brokers', 'broker_requires_approval']);
        $product->forceFill(['broker_earning_model' => 'commission', 'broker_earning_percent' => '12.00'])->save();
        $this->service()->termsChanged($product, $before, $this->supplier);

        $this->assertSame(1, $broker->notifications()->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'broker_terms_changed', 'subject_type' => 'product', 'subject_id' => $product->id]);
        $this->assertFalse(BrokerListing::query()->sellable()->whereKey($listing->id)->exists());
        $this->assertFalse(app(BrokerPricingService::class)->isListingSellable($listing->refresh()->load('application'), $product));

        $this->actingAs($broker)->patch(route('broker.listings.update', $listing), ['status' => 'paused'])->assertSessionDoesntHaveErrors();
        $this->actingAs($broker)->post(route('broker.listings.accept', $listing))->assertSessionDoesntHaveErrors();

        $listing->refresh()->load('application');
        $this->assertSame(['commission', '12.00', '100000.00'], [$listing->earning_model, $listing->commission_percent, $listing->listing_price]);
        $this->assertSame(BrokerListingStatus::Paused, $listing->status);
    }

    public function test_raising_a_limit_or_leaving_terms_alone_does_not_stop_listings_or_notify(): void
    {
        $product = $this->product('markup', '15.00');
        $broker = $this->broker();
        $listing = $this->service()->request($broker, $product, 10);

        $before = $product->only(['broker_earning_model', 'broker_earning_percent', 'max_brokers', 'broker_requires_approval']);
        $product->forceFill(['broker_earning_percent' => '20.00', 'max_brokers' => 9])->save();
        $this->service()->termsChanged($product, $before, $this->supplier);

        $this->assertSame(0, $broker->notifications()->count());
        $this->assertTrue(BrokerListing::query()->sellable()->whereKey($listing->id)->exists());
    }

    public function test_the_sql_and_php_rules_agree_for_both_earning_models(): void
    {
        $markupProduct = $this->product('markup', '10.00');
        $commissionProduct = $this->product('commission', '8.00');
        $broker = $this->broker();

        $markup = $this->service()->request($broker, $markupProduct, 10);
        $commission = $this->service()->request($broker, $commissionProduct, null);
        // A listing priced above the product's own limit, as after a limit was lowered.
        $over = $this->service()->request($this->broker(), $this->product('markup', '15.00'), 15);
        $over->product->forceFill(['broker_earning_percent' => '5.00'])->save();
        $stale = $this->service()->request($this->broker(), $this->product('commission', '8.00'), null);
        $stale->product->forceFill(['broker_earning_percent' => '9.00'])->save();

        $pricing = app(BrokerPricingService::class);
        $all = BrokerListing::query()->with(['product', 'broker', 'application'])->get();
        $php = $all->filter(fn (BrokerListing $l): bool => $pricing->isListingSellable($l, $l->product))->pluck('id')->sort()->values()->all();
        $sql = BrokerListing::query()->sellable()->pluck('id')->sort()->values()->all();

        $this->assertSame([$markup->id, $commission->id], $php);
        $this->assertSame($php, $sql);
    }

    public function test_two_requests_for_the_last_position_cannot_both_win(): void
    {
        $product = $this->product('markup', '15.00', ['max_brokers' => 1]);
        $first = $this->broker();
        $second = $this->broker();
        $winners = 0;

        foreach ([$first, $second] as $broker) {
            try {
                $this->service()->request($broker, $product, 5);
                $winners++;
            } catch (ValidationException) {
                // The position was taken.
            }
        }

        $this->assertSame(1, $winners);
        $this->assertSame(1, BrokerListing::query()->where('product_id', $product->id)->count());
    }

    public function test_a_supplier_sets_the_terms_when_saving_a_product_and_invalid_terms_are_refused(): void
    {
        $product = $this->product('markup', null);
        $payload = [
            'name' => $product->name, 'category' => 'electronics', 'description' => 'A laptop for work.', 'price' => '100000',
            'stock_quantity' => 3, 'broker_earning_model' => 'commission', 'broker_earning_percent' => '97', 'max_brokers' => 3,
            'images' => [],
        ];

        $this->actingAs($this->supplier)->patch(route('seller.products.update', $product), $payload)->assertSessionHasErrors('broker_earning_percent');

        $payload['broker_earning_percent'] = '10';
        $payload['max_brokers'] = 99;
        $this->actingAs($this->supplier)->patch(route('seller.products.update', $product), $payload)->assertSessionHasErrors('max_brokers');
    }
}
