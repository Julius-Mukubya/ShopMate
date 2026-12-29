<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\BrokerApplication;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\MessagingService;
use App\Services\ShopService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * The Supplier Centre reads and writes the shared records: what a supplier
 * types is saved, what an administrator decides reaches the supplier, and one
 * shop never sees or changes another's.
 */
class SupplierCentreTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    }

    /** @param array<string, mixed> $attributes */
    private function product(array $attributes = [], ?User $owner = null): Product
    {
        return $this->complete(($owner ?? $this->seller)->products()->create([
            'name' => 'Desk lamp',
            'category' => 'gadget',
            'price' => '50000.00',
            'stock_quantity' => 10,
            'status' => ProductStatus::Approved,
            ...$attributes,
        ]));
    }

    /** @param array<string, mixed> $attributes */
    private function order(Product $product, array $attributes = []): Order
    {
        static $counter = 0;
        $counter++;
        $buyer = User::factory()->create();

        return Order::query()->create([
            'order_number' => 'SM-CENTRE'.$counter,
            'tx_ref' => 'tx-centre-'.$counter,
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'quantity' => 1,
            'unit_price' => '50000.00',
            'gross_amount' => '50000.00',
            'platform_fee_amount' => '2500.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '47500.00',
            'currency' => 'UGX',
            'status' => OrderStatus::Processing,
            'payment_status' => PaymentStatus::Pending,
            ...$attributes,
        ]);
    }

    /** @return array<string, mixed> */
    private function form(array $extra = []): array
    {
        return [
            'name' => 'Steel toolbox',
            'description' => 'A strong steel box for a workshop.',
            'category' => 'tools-hardware',
            'price' => 90000,
            'stock_quantity' => 8,
            'images' => [UploadedFile::fake()->image('toolbox.jpg')],
            ...$extra,
        ];
    }

    // ---------------------------------------------------------- the product form

    public function test_every_product_field_the_form_shows_is_saved_and_returned_for_editing(): void
    {
        $details = [
            'short_description' => 'Strong steel box for a workshop',
            'sku' => 'TB-100',
            'weight_kg' => 4.5,
            'length_cm' => 40,
            'width_cm' => 20,
            'height_cm' => 18,
            'package_weight_kg' => 5,
            'package_length_cm' => 45,
            'package_width_cm' => 25,
            'package_height_cm' => 22,
            'delivery_note' => 'Ready to dispatch within a day',
            'low_stock_threshold' => 3,
        ];

        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form($details))
            ->assertSessionHasNoErrors();

        $product = Product::query()->where('name', 'Steel toolbox')->firstOrFail();
        $this->assertSame(ProductStatus::Approved, $product->status);
        $this->assertSame('TB-100', $product->sku);
        $this->assertSame('Strong steel box for a workshop', $product->short_description);
        $this->assertSame('4.500', $product->weight_kg);
        $this->assertSame('18.00', $product->height_cm);
        $this->assertSame('22.00', $product->package_height_cm);
        $this->assertSame('Ready to dispatch within a day', $product->delivery_note);
        $this->assertSame(3, $product->low_stock_threshold);

        $this->actingAs($this->seller)->get(route('seller.products.edit', $product))
            ->assertInertia(fn (Assert $page) => $page
                ->component('seller/product-form')
                ->where('product.sku', 'TB-100')
                ->where('product.shortDescription', 'Strong steel box for a workshop')
                ->where('product.lowStockThreshold', 3)
                ->where('product.deliveryNote', 'Ready to dispatch within a day'));

        // Leaving them empty clears them.
        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form([
            'sku' => '', 'short_description' => '', 'weight_kg' => '', 'low_stock_threshold' => '',
        ]))->assertSessionHasNoErrors();

        $product->refresh();
        $this->assertNull($product->sku);
        $this->assertNull($product->weight_kg);
        $this->assertNull($product->low_stock_threshold);
    }

    public function test_a_product_code_is_unique_within_a_shop_only(): void
    {
        $other = User::factory()->create(['role' => UserRole::Seller]);
        $this->product(['sku' => 'LAMP-1']);

        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form(['sku' => 'LAMP-1']))
            ->assertSessionHasErrors('sku');
        $this->assertDatabaseMissing('products', ['name' => 'Steel toolbox']);

        $this->actingAs($other)->post(route('seller.products.store'), $this->form(['sku' => 'LAMP-1']))
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('products', ['name' => 'Steel toolbox', 'sku' => 'LAMP-1', 'seller_id' => $other->id]);
    }

    public function test_saving_a_form_that_is_out_of_date_does_not_undo_a_sale(): void
    {
        $product = $this->product(['stock_quantity' => 10]);

        // The form is opened showing 10. Meanwhile three are sold.
        $product->update(['stock_quantity' => 7]);

        // The supplier then raises the count to 12: they meant "add two".
        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form([
            'stock_quantity' => 12,
            'stock_loaded' => 10,
        ]))->assertSessionHasNoErrors();

        $this->assertSame(9, $product->fresh()->stock_quantity);

        // Without a conflict the typed number is stored as it is.
        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form([
            'stock_quantity' => 20,
            'stock_loaded' => 9,
        ]))->assertSessionHasNoErrors();

        $this->assertSame(20, $product->fresh()->stock_quantity);
    }

    public function test_another_supplier_cannot_edit_or_adjust_my_product(): void
    {
        $other = User::factory()->create(['role' => UserRole::Seller]);
        $product = $this->product();

        $this->actingAs($other)->patch(route('seller.products.update', $product), $this->form())->assertForbidden();
        $this->actingAs($other)->postJson(route('seller.centre.inventory.adjust', $product), [
            'mode' => 'add', 'quantity' => 5, 'reason' => 'Nice try',
        ])->assertForbidden();

        $this->assertSame(10, $product->fresh()->stock_quantity);
    }

    // ------------------------------------------------------------------ inventory

    public function test_a_stock_adjustment_keeps_its_reason_and_who_made_it(): void
    {
        $product = $this->product(['stock_quantity' => 10]);
        $url = route('seller.centre.inventory.adjust', $product);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'add', 'quantity' => 5, 'reason' => 'New delivery'])
            ->assertOk()
            ->assertJsonPath('products.0.stock', 15);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'remove', 'quantity' => 2, 'reason' => 'Damaged in store'])->assertOk();
        $this->actingAs($this->seller)->postJson($url, ['mode' => 'set', 'quantity' => 40, 'reason' => 'Yearly count'])->assertOk();

        $this->assertSame(40, $product->fresh()->stock_quantity);

        $movement = InventoryMovement::query()->where('product_id', $product->id)->where('note', 'Damaged in store')->firstOrFail();
        $this->assertSame(-2, $movement->quantity);
        $this->assertSame(13, $movement->balance_after);
        $this->assertSame($this->seller->id, $movement->actor_id);
        $this->assertSame('adjustment', $movement->type);

        $this->actingAs($this->seller)->getJson(route('seller.centre.inventory'))
            ->assertOk()
            ->assertJsonPath('movements.0.note', 'Yearly count')
            ->assertJsonPath('movements.0.by', $this->seller->name);
    }

    public function test_an_adjustment_cannot_go_below_zero_or_skip_its_reason(): void
    {
        $product = $this->product(['stock_quantity' => 4]);
        $url = route('seller.centre.inventory.adjust', $product);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'remove', 'quantity' => 9, 'reason' => 'Lost'])
            ->assertUnprocessable()->assertJsonValidationErrors('quantity');
        $this->actingAs($this->seller)->postJson($url, ['mode' => 'add', 'quantity' => 1, 'reason' => ''])
            ->assertUnprocessable()->assertJsonValidationErrors('reason');
        $this->actingAs($this->seller)->postJson($url, ['mode' => 'fly', 'quantity' => 1, 'reason' => 'Because'])
            ->assertUnprocessable()->assertJsonValidationErrors('mode');

        $this->assertSame(4, $product->fresh()->stock_quantity);
    }

    public function test_a_product_with_options_is_adjusted_one_option_at_a_time(): void
    {
        $product = $this->product(['stock_quantity' => null]);
        $red = $product->variants()->create(['color' => 'Red', 'stock_quantity' => 3]);
        $blue = $product->variants()->create(['color' => 'Blue', 'stock_quantity' => 6]);
        $url = route('seller.centre.inventory.adjust', $product);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'add', 'quantity' => 1, 'reason' => 'Top up'])
            ->assertUnprocessable()->assertJsonValidationErrors('variant_id');

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'add', 'quantity' => 4, 'reason' => 'Top up', 'variant_id' => $red->id])
            ->assertOk();

        $this->assertSame(7, $red->fresh()->stock_quantity);
        $this->assertSame(6, $blue->fresh()->stock_quantity);

        $other = $this->product([], User::factory()->create(['role' => UserRole::Seller]));
        $foreign = $other->variants()->create(['color' => 'Green', 'stock_quantity' => 1]);
        $this->actingAs($this->seller)->postJson($url, ['mode' => 'add', 'quantity' => 1, 'reason' => 'Sneaky', 'variant_id' => $foreign->id])
            ->assertUnprocessable();
        $this->assertSame(1, $foreign->fresh()->stock_quantity);
    }

    public function test_the_shop_is_warned_once_when_stock_falls_to_its_chosen_level(): void
    {
        $product = $this->product(['stock_quantity' => 6, 'low_stock_threshold' => 3]);
        $url = route('seller.centre.inventory.adjust', $product);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'remove', 'quantity' => 1, 'reason' => 'Gift'])->assertOk();
        $this->assertCount(0, $this->seller->fresh()->notifications);

        $this->actingAs($this->seller)->postJson($url, ['mode' => 'remove', 'quantity' => 2, 'reason' => 'Gift'])->assertOk();
        $this->actingAs($this->seller)->postJson($url, ['mode' => 'remove', 'quantity' => 1, 'reason' => 'Gift'])->assertOk();

        $titles = $this->seller->fresh()->notifications->pluck('data.title')->all();
        $this->assertSame(['Low stock: Desk lamp'], $titles);
    }

    // ------------------------------------------------------ the simplified form

    public function test_a_form_that_leaves_out_advanced_fields_keeps_what_is_stored(): void
    {
        $product = $this->product(['sku' => 'KEEP-1', 'weight_kg' => 4.5, 'length_cm' => 40, 'low_stock_threshold' => 3, 'short_description' => 'Short words']);

        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form(['stock_quantity' => 10, 'stock_loaded' => 10]))
            ->assertRedirect();

        $fresh = $product->fresh();
        $this->assertSame('KEEP-1', $fresh->sku);
        $this->assertSame('4.500', $fresh->weight_kg);
        $this->assertSame(3, $fresh->low_stock_threshold);
        $this->assertSame('Short words', $fresh->short_description);
    }

    public function test_the_backend_requires_a_description_and_a_photo(): void
    {
        $post = fn (array $data) => $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form($data));

        $post(['description' => ''])->assertSessionHasErrors('description');
        $post(['images' => []])->assertSessionHasErrors('images');
        $this->assertDatabaseCount('products', 0);

        // Removing the last photo of a product is refused too.
        $product = $this->product();
        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form([
            'images' => [],
            'remove_image_ids' => $product->images()->pluck('id')->all(),
            'stock_loaded' => 10,
        ]))->assertSessionHasErrors('images');
        $this->assertSame(1, $product->images()->count());
    }

    public function test_an_incomplete_product_cannot_be_approved_and_goes_live_when_it_is_completed(): void
    {
        $incomplete = $this->product(['status' => ProductStatus::Incomplete, 'description' => null]);
        $incomplete->images()->delete();
        $operations = User::factory()->create(['role' => UserRole::Operations]);

        // Not in the moderation queue, and refused if approved directly.
        $this->actingAs($operations)->post(route('admin.operations.products.approve', $incomplete))->assertSessionHasErrors();
        $this->assertSame(ProductStatus::Incomplete, $incomplete->fresh()->status);
        $this->assertFalse($incomplete->fresh()->isPublished());

        // Saved from the form with everything compulsory, it goes live.
        $this->actingAs($this->seller)->patch(route('seller.products.update', $incomplete), $this->form(['stock_loaded' => 10]))->assertSessionHasNoErrors();
        $this->assertSame(ProductStatus::Approved, $incomplete->fresh()->status);
        $this->assertTrue($incomplete->fresh()->isPublished());
    }

    public function test_size_and_weight_are_saved_when_given(): void
    {
        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form(['weight_kg' => 4.5, 'length_cm' => 40, 'width_cm' => 20, 'height_cm' => 18]))->assertSessionHasNoErrors();

        $product = Product::query()->where('name', 'Steel toolbox')->firstOrFail();
        $this->assertSame('4.500', $product->weight_kg);
        $this->assertSame('40.00', $product->length_cm);

        $this->actingAs($this->seller)->get(route('seller.products.edit', $product))
            ->assertInertia(fn (Assert $page) => $page->where('product.weightKg', '4.500')->where('product.heightCm', '18.00')->has('measuredCategories'));
    }

    public function test_photos_are_copied_only_when_the_supplier_chooses(): void
    {
        Storage::fake('public');
        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form(['images' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.jpg')]]))->assertSessionHasNoErrors();
        $product = Product::query()->where('name', 'Steel toolbox')->firstOrFail();

        $this->actingAs($this->seller)->post(route('seller.products.duplicate', $product), ['include_photos' => false])->assertRedirect();
        $without = Product::query()->where('name', 'Steel toolbox (copy)')->firstOrFail();
        $this->assertSame(0, $without->images()->count());
        $this->assertSame(ProductStatus::Incomplete, $without->status);

        $this->actingAs($this->seller)->post(route('seller.products.duplicate', $product), ['include_photos' => true])->assertRedirect();
        $with = Product::query()->where('name', 'Steel toolbox (copy)')->latest('id')->firstOrFail();
        $this->assertSame(2, $with->images()->count());
        $this->assertSame(1, $with->images()->where('is_primary', true)->count());
        $this->assertNull($with->sku);
        Storage::disk('public')->assertExists($with->images()->first()->path);
        $this->assertNotSame($product->images()->first()->path, $with->images()->first()->path);
        $this->assertSame(ProductStatus::Incomplete, $with->status);
    }

    public function test_save_and_add_another_returns_to_an_empty_form(): void
    {
        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form(['add_another' => 1]))
            ->assertRedirect(route('seller.products.create'));

        $this->assertDatabaseHas('products', ['name' => 'Steel toolbox', 'status' => ProductStatus::Approved->value]);
    }

    public function test_photos_are_stored_in_the_chosen_order_with_the_chosen_cover(): void
    {
        Storage::fake('public');

        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form([
            'images' => [
                UploadedFile::fake()->image('a.jpg', 300, 300),
                UploadedFile::fake()->image('b.jpg', 300, 300),
                UploadedFile::fake()->image('c.jpg', 300, 300),
            ],
            'image_order' => ['new:2', 'new:0', 'new:1'],
            'image_cover' => 'new:1',
        ]))->assertRedirect();

        $product = Product::query()->where('name', 'Steel toolbox')->firstOrFail();
        $stored = $product->images()->reorder()->orderBy('id')->get();
        $arranged = $product->images()->reorder()->orderBy('position')->get();

        $this->assertCount(3, $stored);
        // Uploaded as a, b, c (ids ascending) and arranged c, a, b.
        $this->assertSame([$stored[2]->id, $stored[0]->id, $stored[1]->id], $arranged->pluck('id')->all());
        $this->assertSame(1, $product->images()->where('is_primary', true)->count());
        $this->assertTrue($stored[1]->fresh()->is_primary);
    }

    public function test_a_product_can_be_duplicated_without_its_stock_code_or_photos(): void
    {
        $product = $this->product(['sku' => 'LAMP-1', 'stock_quantity' => 7]);
        $product->variants()->create(['size' => 'Large', 'stock_quantity' => 4]);

        $this->actingAs($this->seller)->post(route('seller.products.duplicate', $product))->assertRedirect();

        $copy = Product::query()->where('name', 'Desk lamp (copy)')->firstOrFail();
        $this->assertNull($copy->sku);
        $this->assertSame(0, $copy->stock_quantity);
        $this->assertSame(ProductStatus::Incomplete, $copy->status);
        $this->assertSame([0], $copy->variants()->pluck('stock_quantity')->all());
        $this->assertSame(7, $product->fresh()->stock_quantity);
        $this->assertSame(0, $copy->images()->count());

        $stranger = User::factory()->create(['role' => UserRole::Seller]);
        $this->actingAs($stranger)->post(route('seller.products.duplicate', $product))->assertForbidden();
    }

    public function test_products_can_be_imported_from_a_csv_and_bad_rows_are_reported(): void
    {
        $this->product(['sku' => 'TAKEN']);
        $csv = "name,category,type,description,price,original_price,stock,smallest_order,sku,package_weight_kg,delivery_note\n"
            ."Steel toolbox,Tools & Hardware,Hand tools,Strong box,90000,,8,1,TB-1,5,\n"
            ."No price,tools-hardware,,,,,3,,,,\n"
            ."Odd category,Nonsense,,,1000,,3,,,,\n"
            ."Repeated code,tools-hardware,,,1000,,3,,TAKEN,,\n"
            ."Second box,tools-hardware,,,1000,,2,,TB-1,,\n";
        $file = UploadedFile::fake()->createWithContent('products.csv', $csv);

        $this->actingAs($this->seller)->post(route('seller.products.import'), ['file' => $file], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('created', 1)
            ->assertJsonPath('skipped', 4);

        $this->assertDatabaseHas('products', ['name' => 'Steel toolbox', 'sku' => 'TB-1', 'status' => ProductStatus::Incomplete->value, 'seller_id' => $this->seller->id]);
        $this->assertDatabaseMissing('products', ['name' => 'Second box']);

        $this->actingAs($this->seller)->get(route('seller.products.import.template'))->assertOk();
        $this->actingAs(User::factory()->create())->postJson(route('seller.products.import'), [])->assertForbidden();
    }

    // --------------------------------------------------------- orders and money

    public function test_a_paid_order_tells_the_supplier_and_is_recorded_in_their_earnings(): void
    {
        $order = $this->order($this->product());
        $order->update(['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);

        $this->assertContains("New paid order {$order->order_number}", $this->seller->fresh()->notifications->pluck('data.title')->all());

        $this->actingAs($this->seller)->getJson(route('seller.centre.finances'))
            ->assertOk()
            ->assertJsonPath('balance.earned', '47500.00')
            ->assertJsonPath('unrecordedOrders', 0)
            ->assertJsonPath('payoutsEnabled', false)
            ->assertJsonCount(1, 'entries');

        $this->actingAs($this->seller)->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.earnings', 47500)
                ->where('orderTotals.toSend', 1));
    }

    public function test_orders_are_paged_filtered_and_limited_to_the_shop(): void
    {
        $product = $this->product();

        foreach (range(1, 25) as $unused) {
            $this->order($product);
        }
        $this->order($product, ['payment_status' => PaymentStatus::Successful, 'status' => OrderStatus::Shipped]);
        $this->order($this->product([], User::factory()->create(['role' => UserRole::Seller])));

        $first = $this->actingAs($this->seller)->getJson(route('seller.centre.orders'))->assertOk();
        $first->assertJsonCount(20, 'orders')->assertJsonPath('total', 26)->assertJsonPath('lastPage', 2)
            ->assertJsonPath('counts.all', 26)->assertJsonPath('counts.unpaid', 25)->assertJsonPath('counts.shipped', 1);

        $this->actingAs($this->seller)->getJson(route('seller.centre.orders', ['page' => 2]))
            ->assertJsonCount(6, 'orders');

        $this->actingAs($this->seller)->getJson(route('seller.centre.orders', ['filter' => 'shipped']))
            ->assertJsonCount(1, 'orders')->assertJsonPath('orders.0.status', 'shipped');

        $this->actingAs($this->seller)->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page->has('orders', 5)->where('orderTotals.all', 26));

        $this->actingAs(User::factory()->create())->getJson(route('seller.centre.orders'))->assertForbidden();
    }

    public function test_reconcile_reports_first_then_records_with_a_reason_and_an_audit_entry(): void
    {
        $paid = $this->order($this->product(), ['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);
        $broken = $this->order($this->product(), ['payment_status' => PaymentStatus::Successful, 'paid_at' => now(), 'platform_fee_amount' => '1.00']);

        $this->artisan('shopmate:reconcile-ledger')->assertSuccessful();
        $this->assertDatabaseCount('ledger_entries', 0);

        $this->artisan('shopmate:reconcile-ledger', ['--apply' => true])->assertFailed();
        $this->assertDatabaseCount('ledger_entries', 0);

        $this->artisan('shopmate:reconcile-ledger', ['--apply' => true, '--reason' => 'Orders paid before the ledger existed'])->assertSuccessful();

        $this->assertSame(2, LedgerEntry::query()->where('order_id', $paid->id)->count());
        $this->assertSame(0, LedgerEntry::query()->where('order_id', $broken->id)->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'ledger_reconciled', 'subject_id' => $paid->id, 'reason' => 'Orders paid before the ledger existed']);

        $this->artisan('shopmate:reconcile-ledger', ['--apply' => true, '--reason' => 'again'])->assertSuccessful();
        $this->assertSame(2, LedgerEntry::query()->where('order_id', $paid->id)->count());
        $this->assertSame(1, AdminAction::query()->where('action', 'ledger_reconciled')->count());
    }

    public function test_reconcile_refuses_production_without_confirmation(): void
    {
        $this->order($this->product(), ['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);
        $this->app->detectEnvironment(fn () => 'production');

        $this->artisan('shopmate:reconcile-ledger', ['--apply' => true, '--reason' => 'test'])->assertFailed();
        $this->assertDatabaseCount('ledger_entries', 0);
    }

    public function test_paid_orders_without_an_earnings_entry_are_reported_not_hidden(): void
    {
        $this->order($this->product(), ['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);

        $this->actingAs($this->seller)->getJson(route('seller.centre.finances'))
            ->assertOk()
            ->assertJsonPath('balance.earned', '0.00')
            ->assertJsonPath('unrecordedOrders', 1);
    }

    public function test_figures_cover_only_the_signed_in_shop(): void
    {
        $mine = $this->product();
        $theirs = $this->product([], $other = User::factory()->create(['role' => UserRole::Seller]));
        $order = $this->order($mine);
        $order->update(['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);
        $this->order($theirs)->update(['payment_status' => PaymentStatus::Successful, 'paid_at' => now()]);

        $this->actingAs($this->seller)->getJson(route('seller.centre.analytics', ['days' => 7]))
            ->assertOk()
            ->assertJsonCount(7, 'series')
            ->assertJsonPath('totals.paid', 1)
            ->assertJsonPath('totals.net', 47500);

        $this->actingAs($other)->getJson(route('seller.centre.finances'))
            ->assertJsonCount(1, 'entries');
    }

    // ---------------------------------------------------------------- reviews

    public function test_reviews_a_moderator_hid_are_not_shown_or_counted(): void
    {
        $product = $this->product();
        $first = User::factory()->create();
        $second = User::factory()->create();
        ProductReview::query()->create(['product_id' => $product->id, 'user_id' => $first->id, 'rating' => 5, 'comment' => 'Great', 'status' => 'published']);
        ProductReview::query()->create(['product_id' => $product->id, 'user_id' => $second->id, 'rating' => 1, 'comment' => 'Rude spam', 'status' => 'hidden']);

        $this->actingAs($this->seller)->getJson(route('seller.centre.reviews'))
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('average', 5)
            ->assertJsonCount(1, 'items');

        $this->actingAs($this->seller)->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('reviewSummary.count', 1)
                ->where('reviewSummary.average', 5)
                ->has('reviews', 1));
    }

    // ------------------------------------------------------------- the shop

    public function test_shop_contact_and_policy_wording_save_without_touching_the_rest(): void
    {
        SellerProfile::query()->create(['user_id' => $this->seller->id, 'business_name' => 'Kampala Lamps', 'category' => 'gadget']);

        $this->actingAs($this->seller)->patch(route('seller.store-settings.update'), [
            'phone' => '0772 100 411',
            'email' => 'orders@lamps.example',
            'district' => 'Kampala',
            'town' => 'Nakawa',
            'delivery_policy' => 'Kampala same day.',
            'returns_policy' => 'Seven days, unopened.',
        ])->assertSessionHasNoErrors();

        $profile = SellerProfile::query()->where('user_id', $this->seller->id)->firstOrFail();
        $this->assertSame('Kampala Lamps', $profile->business_name);
        $this->assertSame('gadget', $profile->category);
        $this->assertSame('Nakawa', $profile->town);
        $this->assertSame('Seven days, unopened.', $profile->returns_policy);

        $this->actingAs($this->seller)->patch(route('seller.store-settings.update'), ['email' => 'not an email'])
            ->assertSessionHasErrors('email');
        $this->actingAs($this->seller)->patch(route('seller.store-settings.update'), ['phone' => 'call me'])
            ->assertSessionHasErrors('phone');

        $this->actingAs($this->seller)->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('settings.phone', '0772 100 411')
                ->where('settings.deliveryPolicy', 'Kampala same day.'));
    }

    public function test_a_shop_paused_by_staff_is_explained_to_the_supplier(): void
    {
        $shop = SellerProfile::query()->create(['user_id' => $this->seller->id, 'business_name' => 'Kampala Lamps']);
        $staff = User::factory()->create(['role' => UserRole::Operations]);

        app(ShopService::class)->pause($shop, $staff, 'Complaints about counterfeit goods');

        $this->assertContains('Your shop was paused', $this->seller->fresh()->notifications->pluck('data.title')->all());
        $this->actingAs($this->seller)->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('shopStatus.status', 'paused')
                ->where('shopStatus.reason', 'Complaints about counterfeit goods'));

        app(ShopService::class)->reopen($shop->fresh(), $staff, 'Resolved');
        $this->assertContains('Your shop is open again', $this->seller->fresh()->notifications->pluck('data.title')->all());
    }

    public function test_the_admin_inventory_page_shows_why_and_who_changed_stock(): void
    {
        $product = $this->product();
        $this->actingAs($this->seller)->postJson(route('seller.centre.inventory.adjust', $product), [
            'mode' => 'add', 'quantity' => 2, 'reason' => 'Supplier restock',
        ])->assertOk();

        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $this->actingAs($admin)->getJson("/admin/centre/inventory/{$product->id}")
            ->assertOk()
            ->assertJsonFragment(['note' => 'Supplier restock', 'by' => $this->seller->name]);
    }

    // ------------------------------------------------------------- brokers

    public function test_a_rejected_broker_is_told_and_a_decision_cannot_be_made_twice(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->seller->id, 'status' => 'pending',
        ]);

        $this->actingAs($this->seller)->post(route('seller.brokers.reject', $application), ['review_note' => 'Not now'])
            ->assertSessionHasNoErrors();

        $this->assertSame('rejected', $application->fresh()->status->value);
        $titles = $broker->fresh()->notifications->pluck('data.title')->all();
        $this->assertCount(1, $titles);
        $this->assertStringContainsString('not approved', $titles[0]);

        $this->actingAs($this->seller)->post(route('seller.brokers.reject', $application), ['review_note' => 'Again'])
            ->assertSessionHasErrors('application');
        $this->assertCount(1, $broker->fresh()->notifications);
    }

    // ------------------------------------------------- requests and messages

    public function test_requests_and_conversations_are_listed_for_this_shop(): void
    {
        // Requests are listed when they match something the shop sells.
        $this->product();
        $buyer = User::factory()->create();
        SourcingRequest::query()->create([
            'buyer_id' => $buyer->id, 'title' => 'Forty solar lamps', 'category' => 'gadget',
            'quantity' => 40, 'budget_min' => 1000000, 'budget_max' => 2000000, 'status' => 'open',
        ]);

        $this->actingAs($this->seller)->getJson(route('seller.centre.requests'))
            ->assertOk()
            ->assertJsonPath('open.0.title', 'Forty solar lamps')
            ->assertJsonCount(0, 'offers');

        $messaging = app(MessagingService::class);
        $messaging->send($messaging->between($buyer, $this->seller, 'Lamp question'), $buyer, 'Do you deliver to Jinja?');

        $this->actingAs($this->seller)->getJson(route('seller.centre.conversations'))
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.preview', 'Do you deliver to Jinja?');

        $stranger = User::factory()->create(['role' => UserRole::Seller]);
        $this->actingAs($stranger)->getJson(route('seller.centre.conversations'))->assertJsonCount(0, 'items');
    }

    public function test_only_suppliers_may_use_the_centre_data(): void
    {
        $customer = User::factory()->create();

        foreach (['inventory', 'finances', 'analytics', 'requests', 'notifications', 'conversations', 'reviews'] as $page) {
            $this->actingAs($customer)->getJson(route("seller.centre.{$page}"))->assertForbidden();
        }

        auth()->logout();
        $this->getJson(route('seller.centre.inventory'))->assertUnauthorized();
    }
}
