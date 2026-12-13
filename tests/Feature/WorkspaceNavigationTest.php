<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Business pages stay in the Supplier or Broker Centre; shopping pages stay in the shop. */
class WorkspaceNavigationTest extends TestCase
{
    use RefreshDatabase;

    private SourcingRequest $request;

    private User $buyer;

    protected function setUp(): void
    {
        parent::setUp();

        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);
        $this->request = SourcingRequest::query()->create([
            'buyer_id' => $this->buyer->id, 'title' => 'Office chairs', 'category' => 'furniture', 'subcategory' => null,
            'description' => 'Ten ergonomic chairs', 'quantity' => 10, 'budget_min' => 0, 'budget_max' => 0,
            'status' => 'open', 'expires_at' => now()->addDays(10),
        ]);
    }

    /** Another role's centre is refused, by a redirect or a 403. */
    private function assertDenied(TestResponse $response): void
    {
        $this->assertContains($response->getStatusCode(), [302, 403]);
    }

    private function workspaceOf(User $user, string $url): string
    {
        $found = null;
        $this->actingAs($user)->get($url)->assertOk()->assertInertia(function ($page) use (&$found) {
            $page->component('marketplace/request-detail');
            $found = $page->toArray()['props']['workspace'];
        });

        return (string) $found;
    }

    public function test_a_supplier_opens_a_request_inside_the_supplier_centre(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        $this->assertSame('seller', $this->workspaceOf($seller, "/seller/requests/{$this->request->id}"));
        // The public address is the shopping page, an explicit choice.
        $this->assertSame('customer', $this->workspaceOf($seller, "/requests/{$this->request->id}"));
    }

    public function test_a_broker_opens_a_request_inside_the_broker_centre(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->assertSame('broker', $this->workspaceOf($broker, "/broker/requests/{$this->request->id}"));
    }

    public function test_each_centre_is_closed_to_the_other_role_and_to_shoppers(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->assertDenied($this->actingAs($broker)->get("/seller/requests/{$this->request->id}"));
        $this->assertDenied($this->actingAs($seller)->get("/broker/requests/{$this->request->id}"));
        $this->assertDenied($this->actingAs($this->buyer)->get("/seller/requests/{$this->request->id}"));
        $this->assertDenied($this->actingAs($this->buyer)->get("/broker/requests/{$this->request->id}"));
    }

    public function test_an_owner_who_is_also_a_trader_reads_their_own_request_as_a_customer(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $own = SourcingRequest::query()->create([
            'buyer_id' => $seller->id, 'title' => 'Packaging', 'category' => 'furniture', 'description' => 'Boxes', 'quantity' => 5,
            'budget_min' => 0, 'budget_max' => 0, 'status' => 'open', 'expires_at' => now()->addDays(5),
        ]);

        $this->actingAs($seller)->get("/seller/requests/{$own->id}")->assertRedirect(route('requests.show', $own->id));
    }

    public function test_a_supplier_reads_messages_in_the_centre_and_a_shopper_in_the_account(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        $this->actingAs($seller)->get('/seller/messages')->assertOk()->assertInertia(fn ($p) => $p->component('messages/index')->where('workspace', 'seller'));
        $this->actingAs($seller)->get('/messages')->assertOk()->assertInertia(fn ($p) => $p->where('workspace', 'customer'));
        $this->assertDenied($this->actingAs($this->buyer)->get('/seller/messages'));
    }

    public function test_links_in_notices_follow_the_persons_workspace(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->assertSame("/seller/requests/{$this->request->id}", Workspace::requestUrl($seller, $this->request->id));
        $this->assertSame("/broker/requests/{$this->request->id}", Workspace::requestUrl($broker, $this->request->id));
        $this->assertSame("/requests/{$this->request->id}", Workspace::requestUrl($this->buyer, $this->request->id, true));
        $this->assertSame("/requests/{$this->request->id}", Workspace::requestUrl($seller, $this->request->id, true));
        $this->assertSame('/seller/messages/4', Workspace::messageUrl($seller, 4));
        $this->assertSame('/messages/4', Workspace::messageUrl($this->buyer, 4));
    }

    public function test_the_trader_lists_open_requests_inside_their_own_centre(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        BrokerApplication::query()->create(['broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '10.00']);

        // The centres' lists are built from these pages; a trader's own link into a request is a business address.
        $this->actingAs($broker)->get('/broker/dashboard?section=requests')->assertOk();
        $this->actingAs($supplier)->get('/seller/dashboard?view=requests')->assertOk();
    }
}
