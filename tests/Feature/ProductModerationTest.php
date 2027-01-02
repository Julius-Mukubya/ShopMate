<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductModerationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_complete_seller_product_is_live_and_the_form_cannot_choose_its_status_beyond_that(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);

        $this->actingAs($seller)->post(route('seller.products.store'), [
            'name' => 'Handwoven basket',
            'description' => 'Made in Uganda.',
            'price' => '45000',
            'category' => 'home-living',
            'stock_quantity' => 3,
            'images' => [UploadedFile::fake()->image('basket.jpg')],
            'status' => 'approved',
        ])->assertRedirect(route('seller.products.index'));

        $this->assertDatabaseHas('products', [
            'seller_id' => $seller->id,
            'name' => 'Handwoven basket',
            'status' => ProductStatus::Approved->value,
        ]);
    }

    public function test_seller_cannot_open_operations_moderation(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);

        $this->actingAs($seller)
            ->get(route('admin.operations.moderation.index'))
            ->assertForbidden();
    }

    public function test_seller_only_sees_its_own_products(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $otherSeller = $this->userWithRole(UserRole::Seller);
        $this->pendingProductFor($seller, 'Visible product');
        $this->pendingProductFor($otherSeller, 'Private product');

        $this->actingAs($seller)
            ->get(route('seller.products.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('seller/products')
                ->has('products', 1)
                ->where('products.0.name', 'Visible product'));
    }

    public function test_the_products_page_gives_each_product_a_link_and_the_shop_for_the_share_picture(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $product = $this->pendingProductFor($seller, 'Shared product');

        $this->actingAs($seller)
            ->get(route('seller.products.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('products.0.link', '/product/'.$product->id)
                ->has('shop.name')
                ->has('shop.logo'));
    }

    public function test_operations_admin_can_approve_a_pending_product(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $operationsAdmin = $this->userWithRole(UserRole::Operations);
        $product = $this->pendingProductFor($seller);

        $this->actingAs($operationsAdmin)
            ->post(route('admin.operations.products.approve', $product))
            ->assertRedirect(route('admin.operations.moderation.index'));

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'status' => ProductStatus::Approved->value,
            'reviewed_by' => $operationsAdmin->id,
        ]);
        $this->assertNotNull($product->fresh()->reviewed_at);
    }

    public function test_rejection_requires_a_reason_and_preserves_pending_status_on_validation_error(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $operationsAdmin = $this->userWithRole(UserRole::Operations);
        $product = $this->pendingProductFor($seller);

        $this->actingAs($operationsAdmin)
            ->post(route('admin.operations.products.reject', $product), ['note' => ''])
            ->assertSessionHasErrors('note');

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'status' => ProductStatus::PendingReview->value,
            'reviewed_by' => null,
        ]);
    }

    public function test_operations_admin_can_reject_a_product_with_a_reason(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $operationsAdmin = $this->userWithRole(UserRole::Operations);
        $product = $this->pendingProductFor($seller);

        $this->actingAs($operationsAdmin)
            ->post(route('admin.operations.products.reject', $product), [
                'note' => 'Please provide a clearer product photo.',
            ])
            ->assertRedirect(route('admin.operations.moderation.index'));

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'status' => ProductStatus::Rejected->value,
            'moderation_note' => 'Please provide a clearer product photo.',
            'reviewed_by' => $operationsAdmin->id,
        ]);
    }

    private function userWithRole(UserRole $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }

    private function pendingProductFor(User $seller, string $name = 'Pending product'): Product
    {
        return $this->complete($seller->products()->create([
            'name' => $name,
            'price' => '12500.00',
            'status' => ProductStatus::PendingReview,
        ]));
    }

    public function test_the_one_off_command_puts_live_what_waited_for_review_and_leaves_taken_down_items_alone(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $make = fn (string $name, array $extra = []) => tap($seller->products()->create([
            'name' => $name, 'description' => 'A thing.', 'price' => '1000', 'category' => 'home-living', 'stock_quantity' => 2,
            'status' => ProductStatus::PendingReview, ...$extra,
        ]), fn ($product) => $product->images()->create(['disk' => 'public', 'path' => "p/{$name}.jpg", 'thumbnail_path' => "p/{$name}-t.jpg", 'is_primary' => true, 'position' => 0]));

        $waiting = $make('Waiting');
        $takenDown = $make('Taken down', ['reviewed_by' => User::factory()->create()->id]);

        $this->artisan('shopmate:publish-waiting-products', ['--dry-run' => true])->expectsOutput('Would put live: 1 product(s), 0 campaign(s).')->assertExitCode(0);
        $this->assertSame(ProductStatus::PendingReview, $waiting->fresh()->status);

        $this->artisan('shopmate:publish-waiting-products')->expectsOutput('Put live: 1 product(s), 0 campaign(s).')->assertExitCode(0);
        $this->assertSame(ProductStatus::Approved, $waiting->fresh()->status);
        $this->assertSame(ProductStatus::PendingReview, $takenDown->fresh()->status);
    }
}
