<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Jobs\NotifyMatchingTraders;
use App\Models\BrokerApplication;
use App\Models\NotificationPreference;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RequestMatchingTest extends TestCase
{
    use RefreshDatabase;

    /** @var array{id: string, subcategories: list<string>} */
    private array $first;

    /** @var array{id: string, subcategories: list<string>} */
    private array $second;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config(['catalog.images.disk' => 'public']);
        [$this->first, $this->second] = Catalog::categories();
    }

    private function seller(string $category, ?string $subcategory): User
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->stock($seller, $category, $subcategory);

        return $seller;
    }

    private function stock(User $seller, string $category, ?string $subcategory): void
    {
        $seller->products()->create(['name' => 'Item '.uniqid(), 'price' => '10000.00', 'category' => $category, 'subcategory' => $subcategory, 'status' => ProductStatus::Approved]);
    }

    private function postRequest(User $buyer): SourcingRequest
    {
        $this->actingAs($buyer)->post(route('requests.store'), [
            'title' => 'Something I need', 'category' => $this->first['id'], 'subcategory' => $this->first['subcategories'][0],
            'description' => 'Exactly what I described.', 'quantity' => 3, 'budget_min' => 1000, 'budget_max' => 5000,
            'photos' => [UploadedFile::fake()->image('a.jpg', 600, 600)],
        ])->assertSessionHasNoErrors();

        return SourcingRequest::query()->latest('id')->firstOrFail();
    }

    private function told(User $user): int
    {
        return $user->notifications()->where('data->kind', 'requests')->count();
    }

    public function test_every_matching_trader_is_told_once_and_others_are_not(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $sameType = $this->seller($this->first['id'], $this->first['subcategories'][0]);
        $anyType = $this->seller($this->first['id'], null);
        $otherType = $this->seller($this->first['id'], $this->first['subcategories'][1] ?? 'Other type');
        $otherCategory = $this->seller($this->second['id'], null);
        $both = $this->seller($this->second['id'], null);
        $this->stock($both, $this->first['id'], $this->first['subcategories'][0]);

        $partner = User::factory()->create(['role' => UserRole::Broker]);
        BrokerApplication::query()->create(['broker_id' => $partner->id, 'seller_id' => $sameType->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '10.00']);

        $request = $this->postRequest($buyer);

        foreach ([$sameType, $anyType, $both, $partner] as $trader) {
            $this->assertSame(1, $this->told($trader));
        }
        foreach ([$otherType, $otherCategory, $buyer] as $outsider) {
            $this->assertSame(0, $this->told($outsider));
        }

        // Running the announcement again, or a retried job, tells nobody twice.
        NotifyMatchingTraders::dispatch($request->id, 'new');
        $this->assertSame(1, $this->told($sameType));
    }

    public function test_there_is_no_cap_on_how_many_traders_are_told(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $sellers = collect(range(1, 230))->map(fn () => $this->seller($this->first['id'], null));

        $this->postRequest($buyer);

        $this->assertSame(230, $sellers->filter(fn (User $seller): bool => $this->told($seller) === 1)->count());
    }

    public function test_muted_traders_are_not_shown_the_notice_and_are_not_retried(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $muted = $this->seller($this->first['id'], null);
        NotificationPreference::query()->create(['user_id' => $muted->id, 'topic' => 'requests', 'in_app' => false, 'email' => false, 'sms' => false]);

        $request = $this->postRequest($buyer);
        NotifyMatchingTraders::dispatch($request->id, 'new');

        $this->assertSame(0, $this->told($muted));
        $this->assertDatabaseHas('request_notifications', ['sourcing_request_id' => $request->id, 'user_id' => $muted->id, 'kind' => 'new']);
    }

    public function test_renewing_tells_traders_again_once(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $seller = $this->seller($this->first['id'], null);
        $request = $this->postRequest($buyer);
        $request->forceFill(['expires_at' => now()->subMinute()])->save();

        $this->actingAs($buyer)->post(route('requests.renew', $request))->assertSessionHasNoErrors();

        $this->assertSame(2, $this->told($seller));
    }

    public function test_centres_show_only_relevant_requests(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $matching = $this->seller($this->first['id'], null);
        $other = $this->seller($this->second['id'], null);
        $this->postRequest($buyer);

        $this->actingAs($matching)->getJson('/seller/centre/requests')->assertOk()->assertJsonCount(1, 'open');
        $this->actingAs($other)->getJson('/seller/centre/requests')->assertOk()->assertJsonCount(0, 'open');

        $broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerApplication::query()->create(['broker_id' => $broker->id, 'seller_id' => $matching->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '10.00']);
        $this->actingAs($broker)->get(route('broker.dashboard'))->assertInertia(fn ($page) => $page->has('requests', 1));
    }

    public function test_pruning_removes_only_unreferenced_request_photos(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $request = $this->postRequest($buyer);
        $kept = $request->images->first();
        Storage::disk('public')->put('requests/999/orphan.webp', 'x');
        touch(Storage::disk('public')->path('requests/999/orphan.webp'), now()->subDay()->getTimestamp());

        // A cancelled request keeps its photos as history.
        $this->actingAs($buyer)->post(route('requests.cancel', $request))->assertSessionHasNoErrors();

        $this->artisan('shopmate:prune-request-images')->assertSuccessful();

        Storage::disk('public')->assertMissing('requests/999/orphan.webp');
        Storage::disk('public')->assertExists($kept->path);
        Storage::disk('public')->assertExists($kept->thumbnail_path);
    }
}
