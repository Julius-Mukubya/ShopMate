<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CampaignTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    private Product $dress;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-02 10:00:00');
        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->dress = $this->seller->products()->create([
            'name' => 'Kitenge Dress', 'category' => 'fashion', 'price' => '85000.00',
            'compare_at_price' => '100000.00', 'status' => ProductStatus::Approved,
        ]);
    }

    /** @param array<string, mixed> $extra */
    private function form(array $extra = []): array
    {
        return [
            'title' => 'Christmas outfits', 'occasion' => 'christmas', 'description' => 'For church and visits.',
            'starts_on' => '2026-12-02', 'ends_on' => '2026-12-26', 'product_ids' => [$this->dress->id],
            ...$extra,
        ];
    }

    public function test_a_seller_campaign_waits_for_an_admin_before_shoppers_see_it(): void
    {
        $this->actingAs($this->seller)->post(route('seller.campaigns.store'), $this->form())->assertSessionHasNoErrors();
        $campaign = Campaign::query()->firstOrFail();
        $this->assertSame(ProductStatus::PendingReview, $campaign->status);

        $this->get(route('campaigns.show', $campaign))->assertNotFound();
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->has('campaigns', 0));

        $admin = User::factory()->create(['role' => UserRole::Operations]);
        $this->actingAs($admin)->get(route('admin.operations.moderation.index'))
            ->assertInertia(fn (Assert $page) => $page->has('campaigns', 1)->where('campaigns.0.title', 'Christmas outfits'));
        $this->actingAs($admin)->post(route('admin.operations.campaigns.approve', $campaign))->assertRedirect();

        $this->get(route('campaigns.show', $campaign))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/campaign')
            ->where('campaign.occasionLabel', 'Christmas')
            ->where('products.0.name', 'Kitenge Dress'));
        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->has('campaigns', 1)
            ->where('campaigns.0.bestDiscount', 15));
    }

    public function test_campaigns_show_only_between_their_dates(): void
    {
        $campaign = new Campaign($this->form(['starts_on' => '2026-12-10', 'ends_on' => '2026-12-20']));
        $campaign->seller_id = $this->seller->id;
        $campaign->status = ProductStatus::Approved;
        $campaign->save();
        $campaign->products()->sync([$this->dress->id]);

        $this->get(route('campaigns.show', $campaign))->assertNotFound();

        $this->travelTo('2026-12-20 23:00:00');
        $this->get(route('campaigns.show', $campaign))->assertOk();

        $this->travelTo('2026-12-21 08:00:00');
        $this->get(route('campaigns.show', $campaign))->assertNotFound();
    }

    public function test_editing_an_approved_campaign_sends_it_back_for_review(): void
    {
        $campaign = new Campaign($this->form());
        $campaign->seller_id = $this->seller->id;
        $campaign->status = ProductStatus::Approved;
        $campaign->save();

        $this->actingAs($this->seller)->patch(route('seller.campaigns.update', $campaign), $this->form(['title' => 'Bigger Christmas sale']))
            ->assertSessionHasNoErrors();

        $this->assertSame(ProductStatus::PendingReview, $campaign->fresh()?->status);

        $other = User::factory()->create(['role' => UserRole::Seller]);
        $this->actingAs($other)->patch(route('seller.campaigns.update', $campaign), $this->form())->assertForbidden();
        $this->actingAs($other)->delete(route('seller.campaigns.destroy', $campaign))->assertForbidden();
    }

    public function test_campaign_rules(): void
    {
        $someoneElses = User::factory()->create(['role' => UserRole::Seller])->products()->create([
            'name' => 'Not mine', 'category' => 'fashion', 'price' => '1000.00', 'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($this->seller)->post(route('seller.campaigns.store'), $this->form([
            'occasion' => 'halloween',
            'starts_on' => '2026-12-01',
            'product_ids' => [$someoneElses->id],
        ]))->assertSessionHasErrors(['occasion', 'starts_on', 'product_ids.0']);

        $this->actingAs($this->seller)->post(route('seller.campaigns.store'), $this->form(['ends_on' => '2027-03-01']))
            ->assertSessionHasErrors(['ends_on']);

        $this->assertSame(0, Campaign::query()->count());
    }
}
