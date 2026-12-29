<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_redirects_users_to_their_role_workspace(): void
    {
        $cases = [
            [UserRole::Seller, 'seller.dashboard'],
            [UserRole::Superadmin, 'admin.dashboard'],
            [UserRole::Operations, 'admin.operations.dashboard'],
            [UserRole::Support, 'admin.support.dashboard'],
            [UserRole::Finance, 'admin.finance.dashboard'],
        ];

        foreach ($cases as [$role, $route]) {
            $user = $this->userWithRole($role);

            $this->actingAs($user)
                ->get(route('dashboard'))
                ->assertRedirect(route($route));
        }
    }

    public function test_seller_dashboard_uses_the_copied_workspace_and_database_products(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $seller->products()->create([
            'name' => 'Handwoven basket',
            'price' => '45000',
            'status' => ProductStatus::PendingReview,
        ]);

        $this->actingAs($seller)
            ->get(route('seller.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('seller/dashboard')
                ->where('sellerName', $seller->name)
                ->where('initialView', 'Overview')
                ->where('summary.products', 1)
                ->where('summary.pendingProducts', 1));
    }

    public function test_a_complete_product_goes_live_when_the_seller_saves_it(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);

        $this->actingAs($seller)
            ->post(route('seller.products.store'), [
                'name' => 'Handwoven basket',
                'description' => 'Made in Uganda.',
                'price' => '45000',
                'category' => 'home-living',
                'stock_quantity' => 4,
                'images' => [UploadedFile::fake()->image('basket.jpg')],
            ])
            ->assertRedirect(route('seller.products.index'));

        $this->assertDatabaseHas('products', [
            'seller_id' => $seller->id,
            'name' => 'Handwoven basket',
            'status' => ProductStatus::Approved->value,
        ]);
    }

    public function test_operations_workspace_displays_real_pending_submissions(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $operations = $this->userWithRole(UserRole::Operations);
        $seller->products()->create([
            'name' => 'Pending listing',
            'price' => '12000',
            'status' => ProductStatus::PendingReview,
        ]);

        $this->actingAs($operations)
            ->get(route('admin.operations.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboard')
                ->where('workspace', 'Operations')
                ->where('actorName', $operations->name)
                ->has('moderationProducts', 1)
                ->where('moderationProducts.0.name', 'Pending listing'));
    }

    public function test_operations_dashboard_can_approve_a_submission_and_return_to_its_queue(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);
        $operations = $this->userWithRole(UserRole::Operations);
        $product = $this->complete($seller->products()->create([
            'name' => 'Pending listing',
            'price' => '12000',
            'status' => ProductStatus::PendingReview,
        ]));

        $this->actingAs($operations)
            ->post(route('admin.operations.dashboard.products.approve', $product))
            ->assertRedirect(route('admin.operations.dashboard', ['section' => 'catalog']));

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'status' => ProductStatus::Approved->value,
            'reviewed_by' => $operations->id,
        ]);
    }

    public function test_dashboard_routes_remain_role_restricted(): void
    {
        $seller = $this->userWithRole(UserRole::Seller);

        $this->actingAs($seller)
            ->get(route('admin.operations.dashboard'))
            ->assertForbidden();
    }

    public function test_admin_overview_has_a_two_week_sales_trend_and_opens_on_a_section(): void
    {
        $admin = $this->userWithRole(UserRole::Superadmin);

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['section' => 'orders']))
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/dashboard')
                ->where('initialSection', 'Orders')
                ->has('salesTrend', 14)
                ->where('salesTrend.13.date', now()->toDateString())
                ->where('salesTrend.13.amount', 0)
                ->has('orderStatusCounts'));
    }

    private function userWithRole(UserRole $role): User
    {
        $user = User::factory()->create();
        $user->role = $role;
        $user->save();

        return $user;
    }
}
