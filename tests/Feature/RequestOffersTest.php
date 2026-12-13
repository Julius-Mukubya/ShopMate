<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RequestOffersTest extends TestCase
{
    use RefreshDatabase;

    private SourcingRequest $request;

    private User $buyer;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config(['catalog.images.disk' => 'public']);
        $category = Catalog::categories()[0];
        $this->buyer = User::factory()->create(['name' => 'Aisha Nakato', 'role' => UserRole::Customer]);
        $this->actingAs($this->buyer)->post(route('requests.store'), [
            'title' => 'Fifty tubs of shea butter', 'category' => $category['id'], 'subcategory' => $category['subcategories'][0],
            'description' => 'Grade A, unrefined, sealed.', 'quantity' => 50, 'budget_min' => 10000, 'budget_max' => 20000,
            'photos' => [UploadedFile::fake()->image('want.jpg', 600, 600)],
        ])->assertSessionHasNoErrors();
        $this->request = SourcingRequest::query()->firstOrFail();
    }

    private function seller(): User
    {
        return User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(User $seller, array $attributes = []): Product
    {
        return $seller->products()->create([
            'name' => 'Shea butter 1kg', 'description' => 'Pure shea.', 'price' => '100000.00', 'stock_quantity' => 80,
            'category' => $this->request->category, 'is_resellable' => true, 'broker_earning_model' => 'markup', 'broker_earning_percent' => '15.00',
            'status' => ProductStatus::Approved, ...$attributes,
        ]);
    }

    private function partnership(User $broker, User $supplier, string $max = '15.00'): BrokerApplication
    {
        return BrokerApplication::query()->create(['broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => $max]);
    }

    private function listing(User $broker, Product $product, BrokerApplication $application, string $price = '105000.00'): BrokerListing
    {
        return BrokerListing::query()->create(['broker_id' => $broker->id, 'seller_id' => $product->seller_id, 'product_id' => $product->id,
            'broker_application_id' => $application->id, 'earning_model' => 'markup', 'markup_percent' => '5.00', 'listing_price' => $price, 'status' => BrokerListingStatus::Active]);
    }

    private function send(User $trader, array $payload)
    {
        return $this->actingAs($trader)->post(route('requests.offers.store', $this->request), $payload);
    }

    private function existing(Product $product, array $override = []): array
    {
        return ['kind' => 'existing', 'product_id' => $product->id, 'unit_price' => 90000, 'delivery_estimate' => '2 days', ...$override];
    }

    private function sourced(array $override = []): array
    {
        return ['kind' => 'sourced', 'unit_price' => 95000, 'delivery_estimate' => '5 days', 'name' => 'Raw shea butter, 1kg tub',
            'description' => 'Unrefined grade A, sealed tubs, from Lira.', 'sourcing_days' => 4,
            'photos' => [UploadedFile::fake()->image('tub.jpg', 600, 600)], ...$override];
    }

    public function test_a_supplier_offers_an_existing_product_without_copying_it_or_touching_stock(): void
    {
        $seller = $this->seller();
        $product = $this->product($seller);
        $products = Product::query()->count();

        $this->send($seller, $this->existing($product))->assertSessionHasNoErrors();

        $offer = RequestOffer::query()->firstOrFail();
        $this->assertSame('existing', $offer->kind);
        $this->assertSame($product->id, $offer->product_id);
        $this->assertSame(50, $offer->quantity);
        $this->assertSame('90000.00', $offer->unit_price);
        $this->assertSame('100000.00', $offer->snapshot['list_price']);
        $this->assertSame($products, Product::query()->count());
        $this->assertSame(80, $product->fresh()->stock_quantity);
    }

    public function test_an_existing_offer_needs_real_authorised_stock(): void
    {
        $seller = $this->seller();
        $other = $this->seller();

        $this->send($seller, $this->existing($this->product($seller, ['stock_quantity' => 10])))->assertSessionHasErrors('product_id');
        $this->send($seller, $this->existing($this->product($seller, ['stock_quantity' => null])))->assertSessionHasErrors('product_id');
        $this->send($seller, $this->existing($this->product($other)))->assertSessionHasErrors('product_id');
        $this->send($seller, $this->existing($this->product($seller, ['status' => ProductStatus::PendingReview])))->assertSessionHasErrors('product_id');
        $this->send($seller, $this->existing($this->product($seller), ['unit_price' => 0]))->assertSessionHasErrors('unit_price');
        $this->assertDatabaseCount('request_offers', 0);
    }

    public function test_a_broker_offers_only_a_product_they_resell_within_their_terms(): void
    {
        $supplier = $this->seller();
        $product = $this->product($supplier);
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $application = $this->partnership($broker, $supplier);

        $this->send($broker, $this->existing($product, ['unit_price' => 1]))->assertSessionHasErrors('product_id');

        $this->listing($broker, $product, $application);
        // Below the supplier's price, or above what the terms allow (15%), is refused.
        $this->send($broker, $this->existing($product, ['unit_price' => 1]))->assertSessionHasErrors('unit_price');
        $this->send($broker, $this->existing($product, ['unit_price' => 120000]))->assertSessionHasErrors('unit_price');
        $this->assertDatabaseCount('request_offers', 0);

        // A competitive price inside the limits is accepted as typed.
        $this->send($broker, $this->existing($product, ['unit_price' => 102000]))->assertSessionHasNoErrors();
        $offer = RequestOffer::query()->firstOrFail();
        $this->assertSame('102000.00', $offer->unit_price);
        $this->assertSame('pending', $offer->status);
    }

    public function test_a_product_with_options_needs_one_chosen(): void
    {
        $seller = $this->seller();
        $product = $this->product($seller, ['stock_quantity' => null]);
        $variant = $product->variants()->create(['size' => '1kg', 'stock_quantity' => 60]);

        $this->send($seller, $this->existing($product))->assertSessionHasErrors('product_variant_id');
        $this->send($seller, $this->existing($product, ['product_variant_id' => $variant->id]))->assertSessionHasNoErrors();
        $this->assertSame($variant->id, RequestOffer::query()->firstOrFail()->product_variant_id);
    }

    public function test_a_sourced_offer_needs_photos_and_details_and_is_private_by_default(): void
    {
        $seller = $this->seller();

        $this->send($seller, $this->sourced(['photos' => []]))->assertSessionHasErrors('photos');
        $this->send($seller, $this->sourced(['name' => '']))->assertSessionHasErrors('name');
        $this->send($seller, $this->sourced(['sourcing_days' => '']))->assertSessionHasErrors('sourcing_days');
        $this->assertDatabaseCount('request_offers', 0);

        $products = Product::query()->count();
        $this->send($seller, $this->sourced())->assertSessionHasNoErrors();

        $offer = RequestOffer::query()->firstOrFail();
        $this->assertSame('sourced', $offer->kind);
        $this->assertSame('private', $offer->publication);
        $this->assertSame('pending', $offer->status);
        $this->assertCount(1, $offer->images);
        $this->assertSame($products, Product::query()->count());

        $this->actingAs($this->buyer)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->where('dbRequest.offers.0.kind', 'sourced')->where('dbRequest.offers.0.kindLabel', 'Needs sourcing')->where('dbRequest.offers.0.sourcingDays', 4)
        );
    }

    public function test_the_publication_choice_is_kept_for_later_and_creates_nothing(): void
    {
        $seller = $this->seller();
        $this->send($seller, $this->sourced(['publication' => 'public']))->assertSessionHasNoErrors();

        $this->assertSame('public', RequestOffer::query()->firstOrFail()->publication);
        $this->assertSame(0, Product::query()->count());
    }

    public function test_a_broker_sourced_offer_stays_hidden_until_the_supplier_confirms(): void
    {
        $supplier = $this->seller();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->partnership($broker, $supplier);
        $stranger = $this->seller();

        // Only a partner supplier can stand behind it.
        $this->send($broker, $this->sourced(['supplier_id' => $stranger->id]))->assertSessionHasErrors('supplier_id');
        $this->send($broker, $this->sourced())->assertSessionHasErrors('supplier_id');

        $this->send($broker, $this->sourced(['supplier_id' => $supplier->id]))->assertSessionHasNoErrors();
        $offer = RequestOffer::query()->firstOrFail();
        $this->assertSame('awaiting_supplier', $offer->status);
        $this->assertSame(1, $supplier->notifications()->count());

        // The customer, and the count the public sees, do not include it yet.
        $this->actingAs($this->buyer)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->has('dbRequest.offers', 0)->where('dbRequest.offersCount', 0)
        );
        // The supplier sees it as something to confirm.
        $this->actingAs($supplier)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->has('dbRequest.confirmations', 1)->where('dbRequest.confirmations.0.brokerName', $broker->name)
        );

        // One live offer per trader, including one waiting for its supplier.
        $this->send($broker, $this->sourced(['supplier_id' => $supplier->id]))->assertSessionHasErrors('kind');

        $terms = ['available_quantity' => 60, 'supplier_unit_price' => 90000, 'fulfilment' => 'supplier', 'earning_model' => 'markup', 'confirm_availability' => 1];
        $url = route('requests.offers.confirm', [$this->request, $offer]);

        $this->actingAs($stranger)->post($url, $terms)->assertForbidden();
        $this->actingAs($broker)->post($url, $terms)->assertForbidden();
        $this->actingAs($supplier)->post($url, [...$terms, 'confirm_availability' => 0])->assertSessionHasErrors('confirm_availability');
        $this->actingAs($supplier)->post($url, [...$terms, 'available_quantity' => 10])->assertSessionHasErrors('available_quantity');
        // 95000 over 70000 is far above the markup the partnership allows.
        $this->actingAs($supplier)->post($url, [...$terms, 'supplier_unit_price' => 70000])->assertSessionHasErrors('supplier_unit_price');
        $this->assertSame('awaiting_supplier', $offer->fresh()->status);

        $this->actingAs($supplier)->post($url, $terms)->assertSessionHasNoErrors();

        $offer->refresh();
        $this->assertSame('pending', $offer->status);
        $this->assertSame('confirmed', $offer->supplier_status);
        $this->assertSame('supplier', $offer->supplier_terms['fulfilment']);
        $this->assertSame(60, $offer->supplier_terms['available_quantity']);
        $this->assertSame('offers_received', $this->request->fresh()->status);

        $this->actingAs($this->buyer)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->has('dbRequest.offers', 1)->where('dbRequest.offersCount', 1)->where('dbRequest.offers.0.supplierTerms', null)
        );
    }

    public function test_a_supplier_can_decline_and_the_broker_may_try_again(): void
    {
        $supplier = $this->seller();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->partnership($broker, $supplier);
        $this->send($broker, $this->sourced(['supplier_id' => $supplier->id]));
        $offer = RequestOffer::query()->firstOrFail();

        $this->actingAs($supplier)->post(route('requests.offers.decline', [$this->request, $offer]))->assertSessionHasNoErrors();

        $this->assertSame('supplier_declined', $offer->fresh()->status);
        $this->assertNull($offer->fresh()->active_slot);
        $this->assertSame(1, $broker->notifications()->count());
        $this->send($broker, $this->sourced(['supplier_id' => $supplier->id]))->assertSessionHasNoErrors();
    }

    public function test_changing_a_broker_sourced_offer_sends_it_back_to_the_supplier(): void
    {
        $supplier = $this->seller();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->partnership($broker, $supplier);
        $this->send($broker, $this->sourced(['supplier_id' => $supplier->id]));
        $offer = RequestOffer::query()->firstOrFail();
        $this->actingAs($supplier)->post(route('requests.offers.confirm', [$this->request, $offer]), [
            'available_quantity' => 60, 'supplier_unit_price' => 90000, 'fulfilment' => 'broker', 'earning_model' => 'markup', 'confirm_availability' => 1,
        ])->assertSessionHasNoErrors();

        $this->actingAs($broker)->put(route('requests.offers.update', [$this->request, $offer]), $this->sourced(['unit_price' => 99000, 'supplier_id' => $supplier->id, 'photos' => []]))
            ->assertSessionHasNoErrors();

        $this->assertSame('awaiting_supplier', $offer->fresh()->status);
        $this->assertNull($offer->fresh()->supplier_terms);
    }

    public function test_other_traders_never_see_a_sourced_offer_or_its_terms(): void
    {
        $seller = $this->seller();
        $rival = $this->seller();
        $this->send($seller, $this->sourced());

        $this->actingAs($rival)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->has('dbRequest.offers', 0)->where('dbRequest.offersCount', 1)
        );
        auth()->logout();
        $this->get(route('requests.show', $this->request->id))->assertDontSee('Raw shea butter');
    }

    public function test_only_the_customer_can_choose_an_offer_and_it_changes_nothing_else(): void
    {
        $seller = $this->seller();
        $this->send($seller, $this->existing($this->product($seller)));
        $offer = RequestOffer::query()->firstOrFail();
        $url = route('requests.offers.select', [$this->request, $offer]);

        $this->actingAs($seller)->post($url)->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))->post($url)->assertForbidden();
        $this->assertSame('pending', $offer->fresh()->status);
    }
}
