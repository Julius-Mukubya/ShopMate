<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SourcingRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_buyer_can_post_request_and_accept_offer_from_seller_or_broker(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->actingAs($buyer)->post(route('requests.store'), [
            'title' => 'Bulk 50kg Organic Shea Butter',
            'category' => 'skincare',
            'description' => 'Looking for Grade A unrefined.',
            'quantity' => 50,
            'budget_min' => 500000,
            'budget_max' => 900000,
        ])->assertSessionHasNoErrors();

        $sourcingRequest = SourcingRequest::query()->firstOrFail();
        $this->assertSame('open', $sourcingRequest->status);

        // Customer cannot submit offers
        $this->actingAs($buyer)->post(route('requests.offers.store', $sourcingRequest), [
            'unit_price' => 15000,
            'delivery_estimate' => '2 days',
        ])->assertForbidden();

        $this->actingAs($seller)->post(route('requests.offers.store', $sourcingRequest), [
            'unit_price' => 16000,
            'delivery_estimate' => '3 days',
            'notes' => 'Direct from Lira.',
        ])->assertSessionHasNoErrors();

        $this->actingAs($broker)->post(route('requests.offers.store', $sourcingRequest), [
            'unit_price' => 14500,
            'delivery_estimate' => '2 days',
            'notes' => 'Fast Kampala delivery.',
        ])->assertSessionHasNoErrors();

        $sourcingRequest->refresh();
        $this->assertSame('offers_received', $sourcingRequest->status);
        $this->assertDatabaseCount('request_offers', 2);

        $brokerOffer = RequestOffer::query()->where('user_id', $broker->id)->firstOrFail();
        $sellerOffer = RequestOffer::query()->where('user_id', $seller->id)->firstOrFail();

        $this->actingAs($buyer)
            ->post(route('requests.offers.accept', [$sourcingRequest, $brokerOffer]))
            ->assertSessionHasNoErrors();

        $sourcingRequest->refresh();
        $brokerOffer->refresh();
        $sellerOffer->refresh();

        $this->assertSame('accepted', $sourcingRequest->status);
        $this->assertSame('accepted', $brokerOffer->status);
        $this->assertSame('rejected', $sellerOffer->status);
    }
}
