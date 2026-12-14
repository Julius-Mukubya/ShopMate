<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Exceptions\ProtectedRecordException;
use App\Models\AdminAction;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockReservation;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Routing\Route as RoutingRoute;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Deleting an account or a product must never take orders, payouts or audit
 * history with it (the database cascades, so the application refuses first).
 */
class FinancialRecordProtectionTest extends TestCase
{
    use RefreshDatabase;

    private int $orders = 0;

    private function seller(): User
    {
        return User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(User $seller, string $name = 'Kitenge dress'): Product
    {
        return $seller->products()->create(['name' => $name, 'price' => '50000.00', 'status' => ProductStatus::Approved]);
    }

    private function order(User $buyer, Product $product, ?User $broker = null, ?ProductVariant $variant = null, ?BrokerListing $listing = null): Order
    {
        $this->orders++;

        return Order::query()->create([
            'order_number' => 'SM-PROT'.$this->orders,
            'tx_ref' => 'flw-prot-'.$this->orders,
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'broker_id' => $broker?->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'broker_listing_id' => $listing?->id,
            'quantity' => 1,
            'unit_price' => '50000.00',
            'gross_amount' => '50000.00',
            'platform_fee_amount' => '2500.00',
            'broker_earning_amount' => $broker ? '5000.00' : '0.00',
            'seller_net_amount' => $broker ? '42500.00' : '47500.00',
            'currency' => 'UGX',
            'status' => OrderStatus::Delivered,
            'payment_status' => PaymentStatus::Successful,
        ]);
    }

    /** @return array{0: BrokerApplication, 1: BrokerListing} */
    private function partnership(User $broker, Product $product): array
    {
        $application = BrokerApplication::query()->forceCreate([
            'broker_id' => $broker->id,
            'seller_id' => $product->seller_id,
            'status' => 'approved',
        ]);

        $listing = BrokerListing::query()->forceCreate([
            'broker_id' => $broker->id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => '10.00',
            'listing_price' => '55000.00',
            'status' => 'active',
        ]);

        return [$application, $listing];
    }

    private function deleteAccount(User $user): TestResponse
    {
        return $this->actingAs($user)
            ->from(route('profile.edit'))
            ->delete(route('profile.destroy'), ['password' => 'password']);
    }

    // Accounts

    public function test_a_customer_with_orders_cannot_delete_their_account(): void
    {
        $buyer = User::factory()->create();
        $order = $this->order($buyer, $this->product($this->seller()));

        $this->deleteAccount($buyer)
            ->assertSessionHasErrors('account')
            ->assertRedirect(route('profile.edit'));

        $this->assertAuthenticatedAs($buyer);
        $this->assertNotNull($buyer->fresh());
        $this->assertNotNull($order->fresh());
        $this->assertStringContainsString('orders', (string) session('errors')?->first('account'));
    }

    public function test_a_supplier_cannot_delete_their_account_or_take_orders_payouts_and_products_with_it(): void
    {
        $seller = $this->seller();
        $product = $this->product($seller);
        $order = $this->order(User::factory()->create(), $product);
        $payout = Payout::query()->create(['user_id' => $seller->id, 'amount' => '47500.00', 'method' => 'MTN Mobile Money', 'status' => 'pending']);

        $this->deleteAccount($seller)->assertSessionHasErrors('account');

        $message = (string) session('errors')?->first('account');
        $this->assertStringContainsString('orders, payouts and a shop', $message);
        $this->assertNotNull($seller->fresh());
        $this->assertNotNull($order->fresh());
        $this->assertNotNull($payout->fresh());
        $this->assertNotNull($product->fresh());
    }

    public function test_a_supplier_with_only_a_shop_and_no_sales_still_cannot_delete_their_account(): void
    {
        $seller = $this->seller();
        $this->product($seller);

        $this->deleteAccount($seller)->assertSessionHasErrors('account');
        $this->assertNotNull($seller->fresh());
    }

    public function test_a_broker_cannot_delete_their_account_and_lose_their_earnings_record(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $product = $this->product($this->seller());
        [, $listing] = $this->partnership($broker, $product);
        $order = $this->order(User::factory()->create(), $product, $broker, listing: $listing);

        $this->deleteAccount($broker)->assertSessionHasErrors('account');

        $this->assertNotNull($broker->fresh());
        $this->assertSame($broker->id, $order->fresh()?->broker_id);
        $this->assertSame('5000.00', (string) $order->fresh()?->broker_earning_amount);
    }

    public function test_a_broker_with_partnerships_but_no_sales_cannot_delete_their_account(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->partnership($broker, $this->product($this->seller()));

        $this->deleteAccount($broker)->assertSessionHasErrors('account');
        $this->assertNotNull($broker->fresh());
    }

    public function test_an_applicant_whose_supplier_application_was_submitted_cannot_delete_their_account(): void
    {
        $user = User::factory()->create();
        SupplierApplication::query()->forceCreate([
            'reference' => 'APP-'.Str::upper(Str::random(6)),
            'user_id' => $user->id,
            'status' => SupplierApplicationStatus::Submitted,
            'current_step' => 4,
        ]);

        $this->deleteAccount($user)->assertSessionHasErrors('account');
        $this->assertNotNull($user->fresh());
    }

    public function test_staff_and_former_staff_with_audit_history_cannot_delete_their_accounts(): void
    {
        $operations = User::factory()->create(['role' => UserRole::Operations]);
        $this->deleteAccount($operations)->assertSessionHasErrors('account');
        $this->assertNotNull($operations->fresh());

        $former = User::factory()->create();
        AdminAction::record($former, 'suspended', User::factory()->create(), ['reason' => 'Test']);
        $this->deleteAccount($former)->assertSessionHasErrors('account');
        $this->assertStringContainsString('audit history', (string) session('errors')?->first('account'));
        $this->assertNotNull($former->fresh());
    }

    public function test_an_account_with_no_history_can_still_be_deleted_and_its_draft_files_are_removed(): void
    {
        Storage::fake('local');
        $user = User::factory()->create();
        $application = SupplierApplication::query()->forceCreate([
            'reference' => 'APP-'.Str::upper(Str::random(6)),
            'user_id' => $user->id,
            'status' => SupplierApplicationStatus::Draft,
            'current_step' => 3,
        ]);
        Storage::disk('local')->put('onboarding/id.jpg', 'x');
        $application->documents()->create([
            'type' => 'id_front', 'disk' => 'local', 'path' => 'onboarding/id.jpg',
            'original_name' => 'id.jpg', 'mime' => 'image/jpeg', 'size' => 1,
        ]);

        $this->deleteAccount($user)->assertSessionHasNoErrors()->assertRedirect(route('home'));

        $this->assertGuest();
        $this->assertNull($user->fresh());
        $this->assertDatabaseCount('supplier_applications', 0);
        Storage::disk('local')->assertMissing('onboarding/id.jpg');
    }

    public function test_the_settings_page_explains_why_an_account_cannot_be_deleted(): void
    {
        $buyer = User::factory()->create();
        $this->order($buyer, $this->product($this->seller()));

        $this->actingAs($buyer)->get(route('profile.edit'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/profile')
                ->where('deletionBlock', fn ($reason) => is_string($reason) && str_contains($reason, 'orders')));

        $this->actingAs(User::factory()->create())->get(route('profile.edit'))
            ->assertInertia(fn (Assert $page) => $page->where('deletionBlock', null));
    }

    public function test_deleting_an_account_with_history_in_code_is_refused(): void
    {
        $buyer = User::factory()->create();
        $order = $this->order($buyer, $this->product($this->seller()));

        foreach ([fn () => $buyer->delete(), fn () => $buyer->deleteQuietly(), fn () => User::destroy($buyer->id)] as $attempt) {
            try {
                $attempt();
                $this->fail('Deleting an account with orders should be refused.');
            } catch (ProtectedRecordException) {
            }
        }

        $this->assertNotNull($buyer->fresh());
        $this->assertNotNull($order->fresh());
    }

    // Products

    public function test_a_product_with_orders_cannot_be_deleted(): void
    {
        $product = $this->product($this->seller());
        $order = $this->order(User::factory()->create(), $product);

        $this->expectException(ProtectedRecordException::class);
        $this->expectExceptionMessage('Archive it instead');

        try {
            $product->delete();
        } finally {
            $this->assertNotNull($product->fresh());
            $this->assertNotNull($order->fresh());
        }
    }

    public function test_a_product_with_listings_reviews_or_campaigns_cannot_be_deleted(): void
    {
        $seller = $this->seller();

        $listed = $this->product($seller, 'Listed');
        $this->partnership(User::factory()->create(['role' => UserRole::Broker]), $listed);

        $reviewed = $this->product($seller, 'Reviewed');
        $reviewed->reviews()->create(['user_id' => User::factory()->create()->id, 'rating' => 5, 'comment' => 'Good']);

        foreach ([$listed, $reviewed] as $product) {
            try {
                $product->delete();
                $this->fail("{$product->name} should not be deletable.");
            } catch (ProtectedRecordException) {
                $this->assertNotNull($product->fresh());
            }
        }
    }

    public function test_a_product_nothing_depends_on_can_still_be_deleted(): void
    {
        $product = $this->product($this->seller());

        $this->assertTrue((bool) $product->delete());
        $this->assertNull($product->fresh());
    }

    public function test_an_ordered_variant_cannot_be_deleted(): void
    {
        $product = $this->product($this->seller());
        $variant = $product->variants()->create(['size' => 'M', 'color' => 'Blue', 'stock_quantity' => 3]);
        $this->order(User::factory()->create(), $product, variant: $variant);

        $this->expectException(ProtectedRecordException::class);
        $variant->delete();
    }

    public function test_archiving_hides_a_sold_product_and_keeps_its_orders(): void
    {
        $seller = $this->seller();
        $product = $this->product($seller);
        $order = $this->order(User::factory()->create(), $product);

        $this->actingAs($seller)->post(route('seller.products.archive', $product))->assertSessionHasNoErrors();

        $this->assertNotNull($product->fresh()?->archived_at);
        $this->assertFalse(Product::query()->published()->whereKey($product->id)->exists());
        $this->assertSame($product->id, $order->fresh()?->product_id);
    }

    // Financial and audit records

    public function test_orders_payouts_reservations_and_audit_records_are_never_deleted_one_at_a_time(): void
    {
        $seller = $this->seller();
        $product = $this->product($seller);
        $order = $this->order(User::factory()->create(), $product);
        $payout = Payout::query()->create(['user_id' => $seller->id, 'amount' => '1000.00', 'method' => 'Airtel Money', 'status' => 'pending']);
        $reservation = StockReservation::query()->create(['order_id' => $order->id, 'product_id' => $product->id, 'quantity' => 1, 'status' => 'committed', 'expires_at' => now()]);
        $action = AdminAction::record(null, 'selling_off', $seller);
        $application = SupplierApplication::query()->forceCreate([
            'reference' => 'APP-'.Str::upper(Str::random(6)), 'user_id' => $seller->id,
            'status' => SupplierApplicationStatus::Approved, 'current_step' => 4,
        ]);
        $event = SupplierApplicationEvent::query()->create(['supplier_application_id' => $application->id, 'type' => 'approved']);

        foreach ([$order, $payout, $reservation, $action, $application, $event] as $record) {
            foreach (['delete', 'deleteQuietly'] as $method) {
                try {
                    $record->{$method}();
                    $this->fail(class_basename($record)." should not be deletable with {$method}().");
                } catch (ProtectedRecordException) {
                    $this->assertTrue($record->exists);
                    $this->assertNotNull($record->fresh());
                }
            }
        }
    }

    public function test_bulk_deletes_of_protected_records_are_refused(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $product = $this->product($seller);
        $this->order($buyer, $product);
        Payout::query()->create(['user_id' => $seller->id, 'amount' => '1000.00', 'method' => 'Airtel Money', 'status' => 'pending']);

        $attempts = [
            'orders' => fn () => Order::query()->delete(),
            'orders by relation' => fn () => $buyer->orders()->delete(),
            'payouts force' => fn () => Payout::query()->forceDelete(),
            'products' => fn () => Product::query()->where('seller_id', $seller->id)->delete(),
            'users' => fn () => User::query()->whereKey($buyer->id)->delete(),
            'orders truncate' => fn () => Order::query()->truncate(),
        ];

        foreach ($attempts as $label => $attempt) {
            try {
                $attempt();
                $this->fail("Bulk delete of {$label} should be refused.");
            } catch (ProtectedRecordException) {
            }
        }

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('payouts', 1);
        $this->assertDatabaseCount('products', 1);
        $this->assertNotNull($buyer->fresh());
    }

    public function test_a_refusal_is_a_clear_409_for_json_clients(): void
    {
        $response = (new ProtectedRecordException('Orders are never deleted.'))
            ->render(Request::create('/x', 'DELETE', server: ['HTTP_ACCEPT' => 'application/json']));

        $this->assertSame(409, $response->getStatusCode());
        $this->assertSame(['message' => 'Orders are never deleted.'], $response->getData(true));
    }

    // Entry points

    public function test_no_application_route_deletes_accounts_products_or_money_records(): void
    {
        // Every DELETE route the application defines. A new one must be
        // reviewed against RecordRetention before it is added here.
        $reviewed = [
            'cart/{cartItem}',
            'wishlist/{wishlistItem}',
            'seller/campaigns/{campaign}',
            'sell/application/documents/{document}',
            'settings/profile',
            // A saved address only; each order keeps its own copy of where it went.
            'settings/addresses/{address}',
            // A homepage banner only (its words, picture and dates); no account, product or money record.
            'admin/operations/homepage/banners/{banner}',
            // A marketing spend figure typed into Aire BI (an analytics input only); no order, payment, payout or account record, and each removal is audit-logged.
            'admin/bi/spend/{spend}',
            // A person removing their own shared device location (customer_locations only); no order, payment, payout or account record. A delivery pin stays on its order.
            'location/device',
            // A person removing their own devices that receive background notices (push_subscriptions only); no order, payment, payout or account record.
            'push/subscriptions',
            'push/subscriptions/{id}',
        ];

        $found = collect(Route::getRoutes()->getRoutes())
            ->filter(fn (RoutingRoute $route) => in_array('DELETE', $route->methods(), true)
                && str_starts_with($route->getActionName(), 'App\\'))
            ->map(fn (RoutingRoute $route) => $route->uri())
            ->values()
            ->all();

        $this->assertEqualsCanonicalizing($reviewed, $found);
    }
}
