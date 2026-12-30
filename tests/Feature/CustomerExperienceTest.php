<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\SellerProfile;
use App\Models\SupportCase;
use App\Models\User;
use App\Seo\ProductSeo;
use App\Services\MessagingService;
use App\Support\AdminCentre\Sections\UsersSection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class CustomerExperienceTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $name): User
    {
        $seller = User::factory()->create(['role' => UserRole::Seller, 'can_sell' => true]);
        SellerProfile::query()->create(['user_id' => $seller->id, 'business_name' => $name]);

        return $seller;
    }

    private function product(User $seller, string $name, int $stock = 5): Product
    {
        $product = $seller->products()->create(['name' => $name, 'price' => '2000.00', 'status' => ProductStatus::Approved, 'category' => 'books-stationery', 'subcategory' => 'Office supplies', 'description' => 'Writes well.', 'stock_quantity' => $stock]);
        ProductImage::query()->create(['product_id' => $product->id, 'disk' => 'public', 'path' => "p/{$product->id}.webp", 'thumbnail_path' => "p/{$product->id}-t.webp", 'position' => 0, 'is_primary' => true]);

        return $product->fresh();
    }

    public function test_each_account_has_its_own_recently_viewed_list_and_a_new_account_has_none(): void
    {
        $shop = $this->shop('Kampala Stationers');
        $pen = $this->product($shop, 'Blue pen');
        $book = $this->product($shop, 'Notebook');
        $anna = User::factory()->create();
        $ben = User::factory()->create();

        $this->actingAs($anna)->withHeader('User-Agent', 'Mozilla/5.0')->get(ProductSeo::path($pen))->assertOk();
        $this->actingAs($anna)->withHeader('User-Agent', 'Mozilla/5.0')->get(ProductSeo::path($book))->assertOk();

        $names = fn (User $user, string $query = '') => collect($this->actingAs($user)->getJson('/recently-viewed'.$query)->assertOk()->json())->pluck('name')->all();

        $this->assertSame(['Notebook', 'Blue pen'], $names($anna), 'Newest first.');
        $this->assertSame([], $names($ben), 'Another account on the same device sees none of it.');
        // A signed-in person's list is the account's own: what a browser sends is ignored.
        $this->assertSame([], $names($ben, '?ids='.$pen->id));
        // Only a visitor who is not signed in uses the list their own browser keeps.
        auth()->logout();
        $this->assertSame(['Blue pen'], collect($this->getJson('/recently-viewed?ids='.$pen->id)->json())->pluck('name')->all());
    }

    public function test_a_sold_out_product_offers_the_same_product_from_other_shops_and_an_in_stock_one_does_not(): void
    {
        $a = $this->shop('Shop A');
        $b = $this->shop('Shop B');
        $own = $this->product($a, 'Élair blue pen', 0);
        $sameElsewhere = $this->product($b, 'Élair Blue Pen');
        $this->product($b, 'Red pen');
        $this->product($b, 'Blue pen (sold out too)', 0);
        $this->product($a, 'Blue pen', 3);

        $this->get(ProductSeo::path($own))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/product-detail')
            ->has('sameProducts', 1)
            ->where('sameProducts.0.id', $sameElsewhere->id));

        // In stock: only similar products, never the same-product row.
        $this->get(ProductSeo::path($sameElsewhere))->assertOk()->assertInertia(fn (Assert $page) => $page->has('sameProducts', 0));
    }

    public function test_the_customer_settings_have_no_notifications_tab(): void
    {
        $this->assertStringNotContainsString('/settings/notifications', (string) file_get_contents(base_path('resources/js/components/customer/customer-layout.tsx')));
    }

    public function test_the_help_centre_opens_a_ticket_with_a_reference_that_staff_can_follow_up(): void
    {
        $person = User::factory()->create();
        $superadmin = User::factory()->create(['role' => UserRole::Superadmin]);

        $this->actingAs($person)->get('/help')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('concernCategories.0.value', 'orders'));

        $response = $this->actingAs($person)->post('/support-cases', ['category' => 'technical', 'subject' => 'Checkout fails', 'message' => 'It hangs on the pay button.']);
        $case = SupportCase::query()->firstOrFail();

        $response->assertRedirect(route('support.show', $case));
        $this->assertMatchesRegularExpression('/^TKT-/', $case->reference);
        $this->assertStringContainsString($case->reference, (string) session('success'), 'The person is shown the reference.');
        $this->assertSame(1, $superadmin->notifications()->count(), 'The superadmin is told.');

        // Staff work it from the Admin Centre.
        $this->actingAs($superadmin)->getJson('/admin/centre/support')->assertOk();
    }

    public function test_only_a_superadmin_changes_an_email_and_it_must_be_unique(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $person = User::factory()->create(['email' => 'old@example.com']);
        User::factory()->create(['email' => 'taken@example.com']);
        $section = new UsersSection;

        $this->assertContains('email', array_column($section->actions($person, $admin), 'id'));
        $this->assertSame([], $section->actions($person, User::factory()->create(['role' => UserRole::Support])));

        $section->act($person, 'email', ['email' => 'New@Example.com', 'reason' => 'Typed wrongly at sign-up'], $admin);
        $this->assertSame('new@example.com', $person->fresh()->email);
        $this->assertTrue(AdminAction::query()->where('action', 'email_changed')->where('actor_id', $admin->id)->exists());

        foreach (['TAKEN@example.com', 'not-an-email'] as $bad) {
            try {
                $section->act($person, 'email', ['email' => $bad, 'reason' => 'Check'], $admin);
                $this->fail("{$bad} should be refused.");
            } catch (ValidationException $e) {
                $this->assertArrayHasKey('email', $e->errors());
            }
        }

        $this->assertSame('new@example.com', $person->fresh()->email);
        $this->expectException(HttpException::class);
        $section->act($person, 'email', ['email' => 'x@example.com', 'reason' => 'No'], User::factory()->create(['role' => UserRole::Support]));
    }

    public function test_the_conversation_list_previews_the_last_message_and_marks_what_is_unread(): void
    {
        $customer = User::factory()->create();
        $seller = $this->shop('Kampala Stationers');
        $messages = app(MessagingService::class);
        $conversation = $messages->between($customer, $seller);

        $messages->send($conversation, $customer, "Is the blue pen\nstill in stock?");
        $this->travel(1)->minutes();
        $messages->send($conversation, $seller, 'Yes, we have twelve.');

        $list = fn (User $user) => $this->actingAs($user)->get('/messages')->assertOk()->viewData('page')['props']['conversations'][0];

        $this->assertSame('Yes, we have twelve.', $list($customer)['preview']);
        $this->assertTrue($list($customer)['unread'], 'The reply is new to the customer.');
        $this->assertSame('You: Yes, we have twelve.', $list($seller)['preview'], 'Your own message says so, on one line.');
        $this->assertFalse($list($seller)['unread']);

        // Opening it reads it.
        $this->actingAs($customer)->get("/messages/{$conversation->id}")->assertOk();
        $this->assertFalse($list($customer)['unread']);
    }
}
