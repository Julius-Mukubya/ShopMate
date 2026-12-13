<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\CatalogModerationService;
use App\Services\CodCancellationService;
use App\Support\Catalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Choosing an offer, buying it, and what happens to the request afterwards. */
class RequestPurchaseTest extends TestCase
{
    use RefreshDatabase;

    private SourcingRequest $request;

    private User $buyer;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Storage::fake('local');
        config(['catalog.images.disk' => 'public', 'catalog.images.private_disk' => 'local']);
        $category = Catalog::categories()[0];
        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);
        $this->actingAs($this->buyer)->post(route('requests.store'), [
            'title' => 'Fifty tubs of shea butter', 'category' => $category['id'], 'subcategory' => $category['subcategories'][0],
            'description' => 'Grade A, unrefined, sealed.', 'quantity' => 5, 'budget_min' => 10000, 'budget_max' => 20000,
            'photos' => [UploadedFile::fake()->image('want.jpg', 600, 600)],
        ])->assertSessionHasNoErrors();
        $this->request = SourcingRequest::query()->firstOrFail();
    }

    private function seller(): User
    {
        return User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(User $seller, int $stock = 20): Product
    {
        return $seller->products()->create([
            'name' => 'Shea butter 1kg', 'description' => 'Pure shea.', 'price' => '18000.00', 'stock_quantity' => $stock,
            'category' => $this->request->category, 'status' => ProductStatus::Approved,
        ]);
    }

    private function existingOffer(User $seller, int $price = 15000, int $stock = 20): RequestOffer
    {
        $this->actingAs($seller)->post(route('requests.offers.store', $this->request), [
            'kind' => 'existing', 'product_id' => $this->product($seller, $stock)->id, 'unit_price' => $price, 'delivery_estimate' => '2 days',
        ])->assertSessionHasNoErrors();

        return RequestOffer::query()->where('user_id', $seller->id)->latest('id')->firstOrFail();
    }

    private function sourcedOffer(User $seller, int $price = 16000): RequestOffer
    {
        $this->actingAs($seller)->post(route('requests.offers.store', $this->request), [
            'kind' => 'sourced', 'unit_price' => $price, 'delivery_estimate' => '5 days', 'name' => 'Raw shea butter',
            'description' => 'Unrefined grade A, sealed tubs.', 'sourcing_days' => 3, 'photos' => [UploadedFile::fake()->image('tub.jpg', 600, 600)],
        ])->assertSessionHasNoErrors();

        return RequestOffer::query()->where('user_id', $seller->id)->latest('id')->firstOrFail();
    }

    private function select(RequestOffer $offer, ?User $as = null)
    {
        return $this->actingAs($as ?? $this->buyer)->post(route('requests.offers.select', [$this->request, $offer]));
    }

    private function checkout(string $key = 'abcdefghijklmnop1234')
    {
        return $this->actingAs($this->buyer)->post('/checkout', [
            'idempotency_key' => $key, 'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
            'delivery_option' => 'supplier', 'payment_method' => 'cod',
        ]);
    }

    public function test_choosing_an_offer_holds_it_and_puts_it_in_the_cart_at_the_agreed_price(): void
    {
        $offer = $this->existingOffer($this->seller());
        $other = $this->existingOffer($this->seller(), 16000);

        $this->select($offer)->assertRedirect(route('cart.index'));

        $this->assertSame('selected', $offer->fresh()->status);
        $this->assertSame('offer_selected', $this->request->fresh()->status);
        $this->assertNotNull($offer->fresh()->selection_expires_at);
        $this->assertSame('pending', $other->fresh()->status);
        $line = CartItem::query()->where('request_offer_id', $offer->id)->firstOrFail();
        $this->assertSame([5, $offer->product_id], [$line->quantity, $line->product_id]);

        // Only one choice at a time; and the quantity of an offer line cannot be changed.
        $this->select($other)->assertSessionHasErrors('offer');
        $this->actingAs($this->buyer)->patch(route('cart.update', $line), ['quantity' => 1])->assertStatus(422);
        $this->assertSame(5, $line->fresh()->quantity);
    }

    public function test_only_the_request_owner_can_choose_and_a_stranger_cannot_release(): void
    {
        $offer = $this->existingOffer($this->seller());
        $stranger = User::factory()->create(['role' => UserRole::Customer]);

        $this->select($offer, $stranger)->assertForbidden();
        $this->select($offer)->assertSessionHasNoErrors();
        $this->actingAs($stranger)->post(route('requests.offers.release', [$this->request, $offer]))->assertForbidden();
        $this->assertSame('selected', $offer->fresh()->status);
    }

    public function test_releasing_lets_the_customer_choose_another_and_clears_the_cart_line(): void
    {
        $offer = $this->existingOffer($this->seller());
        $other = $this->existingOffer($this->seller(), 16000);
        $this->select($offer);

        $this->actingAs($this->buyer)->post(route('requests.offers.release', [$this->request, $offer]))->assertSessionHasNoErrors();

        $this->assertSame('pending', $offer->fresh()->status);
        $this->assertSame('offers_received', $this->request->fresh()->status);
        $this->assertDatabaseCount('cart_items', 0);
        $this->select($other)->assertSessionHasNoErrors();
        $this->assertSame('selected', $other->fresh()->status);
    }

    public function test_a_hold_that_runs_out_lets_go_without_the_scheduler_and_cannot_be_bought(): void
    {
        $offer = $this->existingOffer($this->seller());
        $this->select($offer);

        $this->travel(49)->hours();

        // The cart line is refused at checkout even before anything has tidied up.
        $this->checkout()->assertSessionHasErrors();
        $this->assertDatabaseCount('orders', 0);
        $this->assertSame('selected', $offer->fresh()->status);

        // Anyone looking at the request lets the choice go.
        $this->actingAs($this->buyer)->get(route('requests.show', $this->request->id))->assertOk();
        $this->assertSame('pending', $offer->fresh()->status);
        $this->assertSame('offers_received', $this->request->fresh()->status);
        $this->assertDatabaseCount('cart_items', 0);
    }

    public function test_checkout_orders_the_offer_once_and_links_everything(): void
    {
        $supplier = $this->seller();
        $offer = $this->existingOffer($supplier);
        $other = $this->existingOffer($this->seller(), 16000);
        $this->select($offer);

        $this->checkout()->assertSessionHasNoErrors();

        $order = Order::query()->firstOrFail();
        $this->assertSame(75000.0, (float) $order->gross_amount);
        $this->assertSame($order->id, $offer->fresh()->order_id);
        $this->assertSame('ordered', $offer->fresh()->status);
        $this->assertSame('unsuccessful', $other->fresh()->status);
        $this->assertSame('order_placed', $this->request->fresh()->status);
        $this->assertSame(15, $offer->product->fresh()->stock_quantity);

        // The same checkout again, or a new one, finds nothing to buy.
        $this->checkout();
        $this->checkout('zyxwvutsrqponmlkjihg');
        $this->assertDatabaseCount('orders', 1);
        $this->assertSame(15, $offer->product->fresh()->stock_quantity);
    }

    public function test_stock_is_checked_again_at_checkout(): void
    {
        $offer = $this->existingOffer($this->seller());
        $this->select($offer);
        $offer->product->update(['stock_quantity' => 2]);

        $this->checkout()->assertSessionHasErrors();

        $this->assertDatabaseCount('orders', 0);
        $this->assertSame('selected', $offer->fresh()->status);
        $this->assertSame('offer_selected', $this->request->fresh()->status);
    }

    public function test_a_delivered_order_completes_the_request(): void
    {
        $offer = $this->existingOffer($this->seller());
        $this->select($offer);
        $this->checkout();

        Order::query()->firstOrFail()->update(['status' => OrderStatus::Delivered]);

        $this->assertSame('completed', $this->request->fresh()->status);
    }

    public function test_a_cancelled_order_closes_the_request_and_the_customer_may_reopen_it(): void
    {
        $offer = $this->existingOffer($this->seller());
        $other = $this->existingOffer($this->seller(), 16000);
        $this->select($offer);
        $this->checkout();
        $order = Order::query()->firstOrFail();

        app(CodCancellationService::class)->cancel($order, $this->buyer, 'Changed my mind');

        $this->assertSame(20, $offer->product->fresh()->stock_quantity);
        $this->assertSame('cancelled', $this->request->fresh()->status);
        $this->assertSame('order_cancelled', $this->request->fresh()->closed_reason);
        // Nothing comes back by itself.
        $this->assertSame('unsuccessful', $other->fresh()->status);
        $this->assertSame('unsuccessful', $offer->fresh()->status);

        $this->actingAs($this->buyer)->post(route('requests.reopen', $this->request))->assertSessionHasNoErrors();

        $this->assertSame('offers_received', $this->request->fresh()->status);
        $this->assertSame('pending', $other->fresh()->status);
        // Each trader has to confirm again before the offer can be chosen.
        $this->assertNotNull($other->fresh()->reconfirm_required_at);
        $this->select($other)->assertSessionHasErrors('offer');
        $this->assertSame('pending', $other->fresh()->status);
    }

    public function test_a_withdrawn_or_other_request_offer_cannot_be_chosen(): void
    {
        $seller = $this->seller();
        $offer = $this->existingOffer($seller);
        $this->actingAs($seller)->post(route('requests.offers.withdraw', [$this->request, $offer]));

        $this->select($offer)->assertSessionHasErrors('offer');
        $this->assertSame('withdrawn', $offer->fresh()->status);
        $this->assertDatabaseCount('cart_items', 0);
    }

    public function test_a_sourced_offer_needs_real_stock_confirmed_before_it_can_be_bought(): void
    {
        $seller = $this->seller();
        $offer = $this->sourcedOffer($seller);
        $this->select($offer)->assertSessionHasNoErrors();

        // Nothing to buy yet: no product, no cart line, no invented stock.
        $this->assertSame(0, Product::query()->count());
        $this->assertDatabaseCount('cart_items', 0);
        $this->actingAs($this->buyer)->get(route('requests.show', $this->request->id))->assertInertia(
            fn ($page) => $page->where('dbRequest.offers.0.awaitingStock', true)->where('dbRequest.offers.0.readyToBuy', false)
        );

        $url = route('requests.offers.confirm-stock', [$this->request, $offer]);
        $this->actingAs($this->buyer)->post($url, ['quantity' => 10])->assertForbidden();
        $this->actingAs($this->seller())->post($url, ['quantity' => 10])->assertForbidden();
        $this->actingAs($seller)->post($url, ['quantity' => 2])->assertSessionHasErrors('quantity');
        $this->assertSame(0, Product::query()->count());

        $this->actingAs($seller)->post($url, ['quantity' => 12])->assertSessionHasNoErrors();

        $product = Product::query()->firstOrFail();
        $this->assertSame(['request_only', 12, $seller->id], [$product->visibility, $product->stock_quantity, $product->seller_id]);
        $this->assertSame($product->id, $offer->fresh()->product_id);
        $this->assertSame($product->id, CartItem::query()->firstOrFail()->product_id);

        $this->checkout()->assertSessionHasNoErrors();
        $this->assertSame('ordered', $offer->fresh()->status);
        $this->assertSame(7, $product->fresh()->stock_quantity);
        $this->assertSame(80000.0, (float) Order::query()->firstOrFail()->gross_amount);
    }

    public function test_a_request_only_product_and_its_photos_are_private(): void
    {
        $seller = $this->seller();
        $offer = $this->sourcedOffer($seller);
        $this->select($offer);
        $this->actingAs($seller)->post(route('requests.offers.confirm-stock', [$this->request, $offer]), ['quantity' => 10]);
        $product = Product::query()->firstOrFail();
        $image = $product->images()->firstOrFail();

        $this->assertFalse($product->isPublished());
        $this->assertNull(Product::query()->published()->find($product->id));
        $this->app['auth']->forgetGuards();
        $this->get('/products')->assertOk()->assertDontSee('Raw shea butter');
        $this->get(route('products.show', $product->id))->assertNotFound();
        $this->get(route('media.product-image', ['image' => $image, 'size' => 'thumb']))->assertNotFound();

        $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))->get(route('media.product-image', $image))->assertNotFound();
        $this->actingAs($this->buyer)->get(route('media.product-image', $image))->assertOk();
        $this->actingAs($seller)->get(route('media.product-image', $image))->assertOk();
    }

    public function test_offer_photos_are_only_for_the_people_involved(): void
    {
        $seller = $this->seller();
        $offer = $this->sourcedOffer($seller);
        $image = $offer->images()->firstOrFail();

        $this->app['auth']->forgetGuards();
        $this->get(route('media.offer-image', $image))->assertNotFound();
        $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))->get(route('media.offer-image', $image))->assertNotFound();
        $this->actingAs($this->buyer)->get(route('media.offer-image', $image))->assertOk();
        $this->actingAs($seller)->get(route('media.offer-image', $image))->assertOk();
    }

    public function test_public_listing_needs_the_normal_review_and_never_happens_by_itself(): void
    {
        $seller = $this->seller();
        $offer = $this->sourcedOffer($seller);
        $this->select($offer);
        $this->actingAs($seller)->post(route('requests.offers.confirm-stock', [$this->request, $offer]), ['quantity' => 10]);
        $product = Product::query()->firstOrFail();
        $publish = route('request-products.publish', $product);

        $this->actingAs($this->buyer)->post($publish)->assertForbidden();
        // It is in use by a held offer.
        $this->actingAs($seller)->post($publish)->assertSessionHasErrors();
        $this->assertSame('request_only', $product->fresh()->visibility);

        $this->actingAs($this->buyer)->post(route('requests.cancel', $this->request));
        $product->refresh();
        $product->update(['short_description' => 'Raw shea']);
        $this->actingAs($seller)->post($publish)->assertSessionHasNoErrors();

        $product->refresh();
        $this->assertSame([ProductStatus::PendingReview, 'public_requested'], [$product->status, $product->visibility]);
        $this->assertFalse($product->isPublished());

        app(CatalogModerationService::class)->reviewProduct($product, User::factory()->create(['role' => UserRole::Operations]), ProductStatus::Approved, null);

        $this->assertSame('public', $product->fresh()->visibility);
        $this->assertTrue($product->fresh()->isPublished());
    }

    public function test_the_workspace_pages_a_traders_offers_and_keeps_history_apart(): void
    {
        $seller = $this->seller();
        $offer = $this->existingOffer($seller);
        $this->actingAs($seller)->post(route('requests.offers.withdraw', [$this->request, $offer]));

        $this->actingAs($seller)->getJson(route('requests.workspace', ['section' => 'offers', 'state' => 'active']))
            ->assertOk()->assertJsonCount(0, 'items')->assertJsonPath('counts.history', 1);
        $this->actingAs($seller)->getJson(route('requests.workspace', ['section' => 'offers', 'state' => 'history']))
            ->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.status', 'withdrawn');
        $this->actingAs($this->buyer)->getJson(route('requests.workspace'))->assertForbidden();
    }

    public function test_a_supplier_sees_what_waits_for_them_and_what_they_decided(): void
    {
        $supplier = $this->seller();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerApplication::query()->create(['broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00']);
        $this->actingAs($broker)->post(route('requests.offers.store', $this->request), [
            'kind' => 'sourced', 'unit_price' => 16000, 'delivery_estimate' => '5 days', 'name' => 'Raw shea butter', 'description' => 'Unrefined grade A.',
            'sourcing_days' => 3, 'supplier_id' => $supplier->id, 'photos' => [UploadedFile::fake()->image('tub.jpg', 600, 600)],
        ])->assertSessionHasNoErrors();

        $this->actingAs($supplier)->getJson(route('requests.workspace', ['section' => 'confirmations', 'state' => 'pending']))
            ->assertOk()->assertJsonCount(1, 'items')->assertJsonPath('items.0.brokerName', $broker->name);
        $this->actingAs($supplier)->getJson(route('requests.workspace', ['section' => 'confirmations', 'state' => 'decided']))
            ->assertOk()->assertJsonCount(0, 'items');

        $offer = RequestOffer::query()->firstOrFail();
        $this->actingAs($supplier)->post(route('requests.offers.decline', [$this->request, $offer]));

        $this->actingAs($supplier)->getJson(route('requests.workspace', ['section' => 'confirmations', 'state' => 'pending']))->assertJsonCount(0, 'items');
        $this->actingAs($supplier)->getJson(route('requests.workspace', ['section' => 'confirmations', 'state' => 'decided']))->assertJsonCount(1, 'items');
    }

    public function test_the_customer_sees_their_requests_by_stage(): void
    {
        $offer = $this->existingOffer($this->seller());
        $this->select($offer);

        $this->actingAs($this->buyer)->get(route('requests.mine', ['group' => 'selected']))->assertOk()->assertInertia(
            fn ($page) => $page->where('mine.group', 'selected')->has('mine.items', 1)->where('mine.counts.selected', 1)->where('mine.counts.active', 0)
        );
    }

    public function test_pruning_keeps_every_photo_something_still_refers_to(): void
    {
        $seller = $this->seller();
        $offer = $this->sourcedOffer($seller);
        $this->select($offer);
        $this->actingAs($seller)->post(route('requests.offers.confirm-stock', [$this->request, $offer]), ['quantity' => 10]);
        $path = $offer->images()->firstOrFail()->path;
        Storage::disk('local')->put('request-offers/9/stray.jpg', 'x');
        touch(Storage::disk('local')->path('request-offers/9/stray.jpg'), now()->subDay()->getTimestamp());
        touch(Storage::disk('local')->path($path), now()->subDay()->getTimestamp());

        $this->artisan('shopmate:prune-request-images')->assertSuccessful();

        Storage::disk('local')->assertExists($path);
        Storage::disk('local')->assertMissing('request-offers/9/stray.jpg');
    }
}
