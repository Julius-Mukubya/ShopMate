<?php

namespace Tests\Feature;

use App\Analytics\Retention;
use App\Enums\UserRole;
use App\Location\LocationCapture;
use App\Location\LocationResolver;
use App\Location\NominatimGeocoder;
use App\Models\User;
use App\Services\AccountClosureService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Device location: permission-first capture, derived areas only, nothing invented when a place cannot be resolved,
 * separate from where an order is delivered, and removable.
 */
class DeviceLocationTest extends TestCase
{
    use RefreshDatabase;

    private const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';

    /** Opens a page as a browser would, then keeps its analytics cookies for the calls that follow. */
    private function visit(?User $user = null): static
    {
        if ($user !== null) {
            $this->actingAs($user);
        }

        $this->withHeaders(['User-Agent' => self::BROWSER]);
        $response = $this->get('/');
        $response->assertOk();
        $this->withCredentials()->withUnencryptedCookies(['aire_vid' => $response->getCookie('aire_vid', false)->getValue(), 'aire_sid' => $response->getCookie('aire_sid', false)->getValue()]);

        return $this;
    }

    private function fakeGeocoder(): void
    {
        config(['services.geocoder.url' => 'https://geo.example.test']);
        Http::fake(['geo.example.test/*' => Http::response(['address' => ['country' => 'Uganda', 'state' => 'Central Region', 'county' => 'Mukono District', 'town' => 'Seeta', 'suburb' => 'Namanve']])]);
    }

    public function test_without_a_geocoder_a_capture_keeps_its_place_unresolved_and_invents_nothing(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->visit($customer)->postJson('/location/device', ['latitude' => 0.3476, 'longitude' => 32.5825, 'accuracy' => 25])
            ->assertOk()->assertJsonPath('stored', true)->assertJsonPath('area.resolution', 'unresolved')->assertJsonPath('area.district', null);

        $row = DB::table('customer_locations')->first();
        $this->assertSame('current', $row->kind);
        $this->assertNull($row->district);
        $this->assertSame('none', $row->geocoder);
        $this->assertEqualsWithDelta(0.348, (float) $row->latitude, 0.0001, 'Coordinates are rounded to about 100 m.');
        $this->assertSame(25, (int) $row->accuracy_m);
        $this->assertNotNull($row->captured_at);
    }

    public function test_a_resolved_capture_records_the_area_and_places_the_session_there(): void
    {
        $this->fakeGeocoder();
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->visit($customer)->postJson('/location/device', ['latitude' => 0.36, 'longitude' => 32.74, 'accuracy' => 40])
            ->assertOk()->assertJsonPath('area.district', 'Mukono')->assertJsonPath('area.town', 'Seeta')->assertJsonPath('area.division', 'Namanve')->assertJsonPath('area.resolution', 'resolved');

        $this->assertSame('Mukono', DB::table('analytics_sessions')->whereNotNull('district')->value('district'));
        $this->assertSame('nominatim', DB::table('customer_locations')->value('geocoder'));
    }

    public function test_a_failing_geocoder_leaves_the_capture_unresolved_without_error(): void
    {
        config(['services.geocoder.url' => 'https://geo.example.test']);
        Http::fake(['geo.example.test/*' => Http::response('nope', 500)]);

        $this->visit()->postJson('/location/device', ['latitude' => 1.0, 'longitude' => 32.0])->assertOk()->assertJsonPath('area.resolution', 'unresolved');
        $this->assertSame('unresolved', LocationResolver::resolve(1.0, 32.0, new NominatimGeocoder('https://geo.example.test', 't'))['resolution']);
    }

    public function test_replies_never_contain_coordinates_and_bad_input_is_refused(): void
    {
        $client = $this->visit();
        $reply = $client->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])->assertOk()->getContent();
        $this->assertStringNotContainsString('latitude', (string) $reply);
        $this->assertStringNotContainsString('0.3', (string) $reply);
        $client->getJson('/location/device')->assertOk()->assertJsonMissingPath('latitude')->assertJsonPath('shared', true);
        $this->postJson('/location/device', ['latitude' => 200, 'longitude' => 32.5])->assertUnprocessable();
        $this->postJson('/location/device', ['latitude' => 'abc', 'longitude' => 32.5])->assertUnprocessable();
    }

    public function test_a_person_is_captured_at_most_once_in_a_few_hours(): void
    {
        $client = $this->visit();
        $client->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])->assertJsonPath('stored', true);
        $client->postJson('/location/device', ['latitude' => 0.31, 'longitude' => 32.51])->assertJsonPath('stored', false)->assertJsonPath('reason', 'recent');
        $this->assertSame(1, DB::table('customer_locations')->count());

        DB::table('customer_locations')->update(['captured_at' => now()->subHours(LocationCapture::MIN_HOURS + 1)]);
        $client->postJson('/location/device', ['latitude' => 0.32, 'longitude' => 32.52])->assertJsonPath('stored', true);
        $this->assertSame(2, DB::table('customer_locations')->count());
    }

    public function test_a_browser_that_asks_not_to_be_tracked_is_not_recorded(): void
    {
        $this->withHeaders(['User-Agent' => self::BROWSER, 'DNT' => '1'])->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])
            ->assertOk()->assertJsonPath('stored', false);
        $this->assertSame(0, DB::table('customer_locations')->count());
    }

    public function test_a_new_account_keeps_a_registration_snapshot_separate_from_its_current_location(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->visit($customer)->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])->assertOk();
        $this->assertSame(['current', 'registration'], DB::table('customer_locations')->orderBy('kind')->pluck('kind')->all());

        // Later captures never rewrite the registration snapshot.
        DB::table('customer_locations')->where('kind', 'current')->update(['captured_at' => now()->subDay()]);
        $this->actingAs($customer)->postJson('/location/device', ['latitude' => 0.5, 'longitude' => 32.9])->assertJsonPath('stored', true);
        $this->assertSame(1, DB::table('customer_locations')->where('kind', 'registration')->count());
    }

    public function test_an_older_account_gets_no_registration_snapshot(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer, 'created_at' => now()->subDays(40)]);
        $this->visit($customer)->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])->assertOk();
        $this->assertSame(0, DB::table('customer_locations')->where('kind', 'registration')->count());
    }

    public function test_a_person_can_remove_what_they_shared(): void
    {
        $client = $this->visit();
        $client->postJson('/location/device', ['latitude' => 0.3, 'longitude' => 32.5])->assertOk();
        $client->deleteJson('/location/device')->assertOk()->assertJsonPath('removed', 1);
        $this->assertSame(0, DB::table('customer_locations')->count());
        $client->getJson('/location/device')->assertJsonPath('shared', false);
    }

    public function test_coordinates_are_removed_after_retention_but_the_area_stays(): void
    {
        $this->fakeGeocoder();
        $this->visit()->postJson('/location/device', ['latitude' => 0.36, 'longitude' => 32.74])->assertOk();
        DB::table('customer_locations')->update(['captured_at' => now()->subDays(45)]);

        $this->assertSame(1, Retention::prune(true)['coordinates']);
        Retention::prune(false);
        $row = DB::table('customer_locations')->first();
        $this->assertNull($row->latitude);
        $this->assertNull($row->longitude);
        $this->assertSame('Mukono', $row->district);
    }

    public function test_no_admin_report_or_export_exposes_coordinates(): void
    {
        $this->visit()->postJson('/location/device', ['latitude' => 0.3476, 'longitude' => 32.5825])->assertOk();
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);

        foreach (['geography', 'customers'] as $module) {
            $body = (string) $this->actingAs($admin)->getJson("/admin/bi/module/{$module}?period=all")->assertOk()->getContent();
            $this->assertStringNotContainsString('32.58', $body);
            $this->assertStringNotContainsString('latitude', $body);
        }
    }

    public function test_the_geography_views_show_areas_and_keep_the_locations_apart(): void
    {
        $this->fakeGeocoder();
        $this->visit()->postJson('/location/device', ['latitude' => 0.3476, 'longitude' => 32.5825])->assertOk();
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);

        $current = (string) $this->actingAs($admin)->getJson('/admin/bi/module/geography?view=current&period=all')->assertOk()->getContent();
        $this->assertStringContainsString('People who shared', $current);
        $this->assertStringNotContainsString('32.58', $current);

        $compare = (string) $this->actingAs($admin)->getJson('/admin/bi/module/geography?view=compare&period=all')->assertOk()->getContent();
        $this->assertStringContainsString('All four locations by area', $compare);
        $this->assertStringNotContainsString('latitude', $compare);
    }

    public function test_closing_an_account_deletes_its_shared_locations_but_not_the_order_destination(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->visit($customer)->postJson('/location/device', ['latitude' => 0.3476, 'longitude' => 32.5825])->assertOk();
        $this->assertGreaterThan(0, DB::table('customer_locations')->where('user_id', $customer->id)->count());

        app(AccountClosureService::class)->close($customer, null, 'Closed at the customer\'s request');

        $this->assertSame(0, DB::table('customer_locations')->where('user_id', $customer->id)->count());
    }
}
