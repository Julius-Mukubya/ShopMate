<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\PlatformSetting;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\Catalog;
use App\Support\RequestRules;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SourcingRequestTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config(['catalog.images.disk' => 'public']);
    }

    /** @return array<string, mixed> */
    private function payload(array $override = []): array
    {
        $category = Catalog::categories()[0];

        return [
            'title' => 'Bulk 50kg Organic Shea Butter',
            'category' => $category['id'],
            'subcategory' => $category['subcategories'][0],
            'description' => 'Looking for Grade A unrefined.',
            'quantity' => 50,
            'budget_min' => 500000,
            'budget_max' => 900000,
            'photos' => [UploadedFile::fake()->image('want.jpg', 800, 600)],
            ...$override,
        ];
    }

    private function request(?User $buyer = null, array $override = []): SourcingRequest
    {
        $buyer ??= User::factory()->create(['name' => 'Aisha Nakato', 'role' => UserRole::Customer]);
        $this->actingAs($buyer)->post(route('requests.store'), $this->payload($override))->assertSessionHasNoErrors();

        return SourcingRequest::query()->latest('id')->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function sourcedPayload(int $price = 16000, array $override = []): array
    {
        return [
            'kind' => 'sourced', 'unit_price' => $price, 'delivery_estimate' => '3 days', 'notes' => 'Direct.',
            'name' => 'Shea butter, grade A', 'description' => 'Unrefined, from Lira, sealed tubs.', 'sourcing_days' => 4,
            'photos' => [UploadedFile::fake()->image('shea.jpg', 600, 600)], ...$override,
        ];
    }

    private function offer(User $trader, SourcingRequest $request, int $price = 16000)
    {
        return $this->actingAs($trader)->post(route('requests.offers.store', $request), $this->sourcedPayload($price));
    }

    public function test_request_needs_a_photo_and_stores_it_with_an_expiry(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['photos' => []]))->assertSessionHasErrors('photos');
        $this->assertDatabaseCount('sourcing_requests', 0);

        $request = $this->request($buyer);

        $this->assertSame('open', $request->status);
        $this->assertCount(1, $request->images);
        Storage::disk('public')->assertExists($request->images->first()->path);
        $this->assertEqualsWithDelta(RequestRules::expiryDays(), now()->diffInDays($request->expires_at), 1);
    }

    public function test_photo_count_type_and_size_are_enforced(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $max = RequestRules::maxPhotos();
        $many = array_map(fn () => UploadedFile::fake()->image('a.jpg'), range(1, $max + 1));

        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['photos' => $many]))->assertSessionHasErrors('photos');
        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['photos' => [UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')]]))->assertSessionHasErrors('photos.0');
        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['photos' => [UploadedFile::fake()->create('big.jpg', RequestRules::maxImageMb() * 1024 + 10, 'image/jpeg')]]))->assertSessionHasErrors('photos.0');
        $this->assertDatabaseCount('sourcing_requests', 0);
    }

    public function test_category_and_subcategory_must_match(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['category' => 'nope']))->assertSessionHasErrors('category');
        $this->actingAs($buyer)->post(route('requests.store'), $this->payload(['subcategory' => 'Not a type']))->assertSessionHasErrors('subcategory');
        $this->assertDatabaseCount('sourcing_requests', 0);
    }

    public function test_daily_limit_applies_and_is_a_platform_setting(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        PlatformSetting::setValue('request_daily_limit', '2');

        $this->request($buyer);
        $this->request($buyer);
        $this->actingAs($buyer)->post(route('requests.store'), $this->payload())->assertSessionHasErrors();
        $this->assertDatabaseCount('sourcing_requests', 2);
    }

    public function test_public_sees_first_name_only_and_never_the_offers_or_buyer_id(): void
    {
        $buyer = User::factory()->create(['name' => 'Aisha Nakato', 'email' => 'aisha@example.test', 'role' => UserRole::Customer]);
        $request = $this->request($buyer);
        $seller = User::factory()->create(['name' => 'Secret Seller', 'role' => UserRole::Seller]);
        $this->offer($seller, $request)->assertSessionHasNoErrors();

        auth()->logout();
        $page = $this->get(route('requests.show', $request->id))->assertOk();
        $body = $page->getContent();

        $this->assertStringContainsString('Aisha', $body);
        $this->assertStringNotContainsString('Nakato', $body);
        $this->assertStringNotContainsString('aisha@example.test', $body);
        $this->assertStringNotContainsString('Secret Seller', $body);
        $this->assertStringNotContainsString('buyerId', $body);
        $page->assertInertia(fn ($p) => $p->where('dbRequest.offersCount', 1)->where('dbRequest.offers', []));

        $this->get(route('requests.index'))->assertOk()->assertDontSee('Nakato');
    }

    public function test_offers_are_sealed_between_traders_but_the_owner_sees_all(): void
    {
        $request = $this->request();
        $first = User::factory()->create(['role' => UserRole::Seller]);
        $second = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($first, $request, 16000);
        $this->offer($second, $request, 14500);

        $this->actingAs($first)->get(route('requests.show', $request->id))->assertInertia(
            fn ($p) => $p->where('dbRequest.offersCount', 2)->has('dbRequest.offers', 1)->where('dbRequest.offers.0.mine', true)->where('dbRequest.offers.0.unitPrice', 16000)
        );
        $this->actingAs($request->buyer)->get(route('requests.show', $request->id))->assertInertia(
            fn ($p) => $p->has('dbRequest.offers', 2)->where('dbRequest.viewer', 'owner')
        );
    }

    public function test_offer_rules(): void
    {
        $request = $this->request();
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        $this->offer($customer, $request)->assertForbidden();
        $this->offer($request->buyer, $request)->assertForbidden();
        $this->offer($seller, $request)->assertSessionHasNoErrors();
        $this->assertSame('offers_received', $request->fresh()->status);

        // A second live offer from the same trader is refused.
        $this->offer($seller, $request, 15000)->assertSessionHasErrors();
        $this->assertSame(1, RequestOffer::query()->count());

        $offer = RequestOffer::query()->firstOrFail();
        $this->actingAs($seller)->put(route('requests.offers.update', [$request, $offer]), $this->sourcedPayload(15500, ['delivery_estimate' => '2 days', 'photos' => []]))->assertSessionHasNoErrors();
        $this->assertSame('15500.00', $offer->fresh()->unit_price);

        // Someone else cannot change it.
        $other = User::factory()->create(['role' => UserRole::Seller]);
        $this->actingAs($other)->post(route('requests.offers.withdraw', [$request, $offer]))->assertForbidden();

        $this->actingAs($seller)->post(route('requests.offers.withdraw', [$request, $offer]))->assertSessionHasNoErrors();
        $this->assertSame('withdrawn', $offer->fresh()->status);
        $this->assertSame('open', $request->fresh()->status);

        // After withdrawing, the trader may offer again.
        $this->offer($seller, $request, 15000)->assertSessionHasNoErrors();
        $this->assertSame(2, RequestOffer::query()->count());
    }

    public function test_expiry_is_enforced_without_the_scheduler(): void
    {
        $request = $this->request();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $request->forceFill(['expires_at' => now()->subMinute()])->save();

        $this->assertSame('expired', $request->fresh()->effectiveStatus());
        $this->offer($seller, $request)->assertSessionHasErrors();
        $this->assertDatabaseCount('request_offers', 0);

        auth()->logout();
        $this->get(route('requests.show', $request->id))->assertNotFound();
        $this->actingAs($request->buyer)->get(route('requests.show', $request->id))->assertOk();

        $this->artisan('shopmate:expire-requests')->assertSuccessful();
        $this->assertSame('expired', $request->fresh()->status);
    }

    public function test_owner_can_renew_only_up_to_the_limit_and_cancel(): void
    {
        $request = $this->request();
        $buyer = $request->buyer;
        PlatformSetting::setValue('request_max_renewals', '1');

        $this->actingAs($buyer)->post(route('requests.renew', $request))->assertSessionHasErrors();

        $request->forceFill(['expires_at' => now()->subMinute()])->save();
        $this->actingAs($buyer)->post(route('requests.renew', $request))->assertSessionHasNoErrors();
        $this->assertSame('open', $request->fresh()->status);
        $this->assertSame(1, $request->fresh()->renewed_count);

        $request->forceFill(['expires_at' => now()->subMinute()])->save();
        $this->actingAs($buyer)->post(route('requests.renew', $request))->assertSessionHasErrors();

        $other = User::factory()->create(['role' => UserRole::Customer]);
        $this->actingAs($other)->post(route('requests.cancel', $request))->assertForbidden();

        $fresh = $this->request($buyer);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($seller, $fresh);
        $this->actingAs($buyer)->post(route('requests.cancel', $fresh))->assertSessionHasNoErrors();
        $this->assertSame('cancelled', $fresh->fresh()->status);
        $this->assertSame('unsuccessful', RequestOffer::query()->firstOrFail()->status);
        $this->offer($seller, $fresh)->assertSessionHasErrors();
    }

    public function test_material_edit_asks_traders_to_reconfirm(): void
    {
        $request = $this->request();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($seller, $request);
        $offer = RequestOffer::query()->firstOrFail();

        // A budget change is not material.
        $this->actingAs($request->buyer)->put(route('requests.update', $request), $this->payload(['photos' => [], 'budget_max' => 950000]))->assertSessionHasNoErrors();
        $this->assertNull($offer->fresh()->reconfirm_required_at);

        // A new quantity is.
        $this->actingAs($request->buyer)->put(route('requests.update', $request), $this->payload(['photos' => [], 'quantity' => 80]))->assertSessionHasNoErrors();
        $this->assertNotNull($offer->fresh()->reconfirm_required_at);

        $this->actingAs($seller)->post(route('requests.offers.reconfirm', [$request, $offer]))->assertSessionHasNoErrors();
        $this->assertNull($offer->fresh()->reconfirm_required_at);

        // Only the owner may edit.
        $this->actingAs($seller)->put(route('requests.update', $request), $this->payload(['photos' => []]))->assertForbidden();
    }

    public function test_a_sourced_offer_cannot_be_chosen_by_anyone_but_the_customer(): void
    {
        $request = $this->request();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($seller, $request);
        $offer = RequestOffer::query()->firstOrFail();

        $this->actingAs($seller)->post(route('requests.offers.select', [$request, $offer]))->assertForbidden();
        $this->assertSame('pending', $offer->fresh()->status);
        $this->assertSame('offers_received', $request->fresh()->status);
    }

    public function test_historical_requests_stay_readable(): void
    {
        $buyer = User::factory()->create(['name' => 'Old Buyer', 'role' => UserRole::Customer]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $legacy = SourcingRequest::query()->create(['buyer_id' => $buyer->id, 'title' => 'Old request', 'category' => 'general', 'description' => 'Old text', 'quantity' => 2, 'budget_min' => 1, 'budget_max' => 2, 'status' => 'accepted']);
        RequestOffer::query()->create(['sourcing_request_id' => $legacy->id, 'user_id' => $seller->id, 'offerer_type' => 'seller', 'unit_price' => 5, 'delivery_estimate' => '1 day', 'status' => 'accepted']);

        $this->get(route('requests.show', $legacy->id))->assertOk()->assertInertia(
            fn ($p) => $p->where('dbRequest.status', 'accepted')->where('dbRequest.offersCount', 1)->where('dbRequest.acceptsOffers', false)
        );
        $this->get(route('requests.index'))->assertOk()->assertSee('Old request');
    }

    public function test_staff_see_offers_only_after_a_deliberate_audited_opening(): void
    {
        $request = $this->request();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($seller, $request);
        $staff = User::factory()->create(['role' => UserRole::Operations]);
        $url = '/admin/centre/requests/'.$request->id;

        // Opening the page, or refreshing it, shows no offers and writes nothing.
        $this->actingAs($staff)->getJson($url)->assertOk()->assertJsonCount(0, 'detail.tables');
        $this->actingAs($staff)->getJson($url)->assertOk()->assertJsonCount(0, 'detail.tables');
        $this->assertSame(0, AdminAction::query()->where('action', 'request_offers_viewed')->count());

        // A reason is required, and the opening is recorded once with it.
        $this->actingAs($staff)->postJson($url.'/reveal_offers', ['reason' => ''])->assertStatus(422);
        $this->actingAs($staff)->postJson($url.'/reveal_offers', ['reason' => 'Checking a complaint'])->assertOk();
        $this->actingAs($staff)->getJson($url)->assertOk()->assertJsonCount(1, 'detail.tables');
        $this->actingAs($staff)->getJson($url)->assertOk();
        $this->assertSame(1, AdminAction::query()->where('action', 'request_offers_viewed')->count());

        // It closes again after the hour.
        $this->travel(61)->minutes();
        $this->actingAs($staff)->getJson($url)->assertOk()->assertJsonCount(0, 'detail.tables');
    }

    public function test_operations_can_take_down_a_spam_request_and_everyone_involved_is_told(): void
    {
        $request = $this->request();
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->offer($seller, $request);
        $ops = User::factory()->create(['role' => UserRole::Operations]);
        $support = User::factory()->create(['role' => UserRole::Support]);
        $url = '/admin/centre/requests/'.$request->id.'/take_down';

        $this->actingAs($support)->postJson($url, ['reason' => 'Looks like spam'])->assertForbidden();
        $this->actingAs($ops)->postJson($url, ['reason' => 'Looks like spam'])->assertOk();

        $this->assertSame('cancelled', $request->fresh()->status);
        $this->assertSame('moderation', $request->fresh()->closed_reason);
        $this->assertSame('unsuccessful', RequestOffer::query()->firstOrFail()->status);
        $this->assertGreaterThan(0, $request->buyer->notifications()->count());
        $this->assertSame(1, AdminAction::query()->where('action', 'request_taken_down')->count());
    }

    public function test_the_budget_is_optional_but_complete_when_given(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $post = fn (array $extra) => $this->actingAs($buyer)->post(route('requests.store'), [...$this->payload(), ...$extra]);

        $post(['budget_min' => null, 'budget_max' => null])->assertSessionHasNoErrors();
        $this->assertSame('0.00', SourcingRequest::query()->firstOrFail()->budget_max);

        $post(['budget_min' => 500, 'budget_max' => null])->assertSessionHasErrors('budget_max');
        $post(['budget_min' => 900, 'budget_max' => 500])->assertSessionHasErrors('budget_max');
        $this->assertSame(1, SourcingRequest::query()->count());
    }

    public function test_requests_are_a_notification_topic(): void
    {
        $this->assertArrayHasKey('requests', AppNotice::TOPICS);
    }
}
