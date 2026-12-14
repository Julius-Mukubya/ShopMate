<?php

namespace Tests\Feature;

use App\Analytics\Aggregator;
use App\Analytics\Behaviour;
use App\Analytics\Period;
use App\Analytics\Retention;
use App\Enums\UserRole;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The behavioural history that has to outlive the raw events. */
class AireBiHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // The events are placed on UTC days and summarised by Kampala days (three hours ahead). Fixing the time of day
        // to midday keeps both views on the same calendar day, so the test does not fail between 21:00 and midnight UTC.
        $this->travelTo(now()->utc()->setTime(9, 0));
    }

    private function search(string $key, int $daysAgo, string $term, string $source, string $visitor): void
    {
        DB::table('analytics_events')->insert(['dedupe_key' => $key, 'name' => 'search', 'schema_version' => 1, 'occurred_at' => now()->subDays($daysAgo)->setTime(10, 0), 'received_at' => now(), 'is_internal' => false, 'term' => $term, 'source' => $source, 'visitor_id' => $visitor, 'session_id' => 's'.$key, 'results' => 2]);
    }

    public function test_a_pruned_period_gives_the_same_totals_as_before_pruning(): void
    {
        foreach ([[200, 'a', 'solar lamp', 'google', 'v1'], [200, 'b', 'solar lamp', 'direct', 'v2'], [199, 'c', 'kettle', 'google', 'v1'], [10, 'd', 'solar lamp', 'google', 'v3'], [9, 'e', 'kettle', 'direct', 'v3']] as [$ago, $key, $term, $source, $visitor]) {
            $this->search($key, $ago, $term, $source, $visitor);
        }

        $period = Period::from(['period' => 'custom', 'from' => now()->subDays(210)->toDateString(), 'to' => now()->toDateString()]);
        $before = Behaviour::byDimension('term', ['search'], $period);
        $sourcesBefore = Behaviour::byDimension('source', ['search'], $period);

        Aggregator::run(CarbonImmutable::now('UTC')->subDays(210), CarbonImmutable::now('UTC')->subDay());
        $this->assertGreaterThan(0, Retention::prune(false)['events']);
        $this->assertSame(2, DB::table('analytics_events')->count());

        $this->assertSame($before, Behaviour::byDimension('term', ['search'], $period));
        $this->assertSame($sourcesBefore, Behaviour::byDimension('source', ['search'], $period));
        $this->assertSame(3, $before['solar lamp']);
    }

    public function test_running_the_summary_twice_does_not_double_count(): void
    {
        $this->search('a', 3, 'solar lamp', 'google', 'v1');
        $this->search('b', 3, 'solar lamp', 'google', 'v1');
        $day = CarbonImmutable::now('UTC')->subDays(3);

        Aggregator::day($day);
        $first = DB::table('analytics_daily')->count();
        Aggregator::day($day);

        $this->assertSame($first, DB::table('analytics_daily')->count());
        $this->assertSame(2, (int) DB::table('analytics_daily')->where('dim', 'term')->where('dim_key', 'solar lamp')->value('events'));
        // Unique visitors are kept per day only.
        $this->assertSame(1, (int) DB::table('analytics_daily')->where('dim', 'term')->where('dim_key', 'solar lamp')->value('visitors'));
    }

    public function test_coverage_names_days_that_have_events_but_no_summary(): void
    {
        $this->search('a', 4, 'solar lamp', 'google', 'v1');
        $coverage = Aggregator::coverage(CarbonImmutable::now('UTC')->subDays(6)->startOfDay(), CarbonImmutable::now('UTC')->subDay()->startOfDay());

        $this->assertCount(1, $coverage['raw_only']);

        Aggregator::run(CarbonImmutable::now('UTC')->subDays(6), CarbonImmutable::now('UTC')->subDay());
        $this->assertSame([], Aggregator::coverage(CarbonImmutable::now('UTC')->subDays(6)->startOfDay(), CarbonImmutable::now('UTC')->subDay()->startOfDay())['raw_only']);
    }

    public function test_a_report_after_pruning_adds_the_whole_period_history_and_says_where_detail_starts(): void
    {
        foreach ([[200, 'a', 'solar lamp', 'google', 'v1'], [200, 'b', 'solar lamp', 'direct', 'v2'], [10, 'd', 'solar lamp', 'google', 'v3']] as [$ago, $key, $term, $source, $visitor]) {
            DB::table('analytics_events')->insert(['dedupe_key' => $key, 'name' => 'page_view', 'schema_version' => 1, 'occurred_at' => now()->subDays($ago)->setTime(10, 0), 'received_at' => now(), 'is_internal' => false, 'source' => $source, 'device' => 'mobile', 'visitor_id' => $visitor, 'session_id' => 's'.$key]);
        }

        Aggregator::run(CarbonImmutable::now('UTC')->subDays(210), CarbonImmutable::now('UTC')->subDay());
        Retention::prune(false);
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $from = now()->subDays(210)->toDateString();
        $to = now()->toDateString();

        $body = $this->actingAs($admin)->getJson("/admin/bi/module/usage?view=platform&period=custom&from={$from}&to={$to}")->assertOk()->json();
        $titles = array_column($body['blocks'], 'title');
        $this->assertContains('Page views by device, whole period', $titles);
        $this->assertNotNull($body['coverage']['detailed_from']);
        $device = collect($body['blocks'])->firstWhere('title', 'Page views by device, whole period');
        $this->assertSame(3, $device['items'][0]['value']);

        // Within the retained days nothing is added.
        $recent = $this->actingAs($admin)->getJson('/admin/bi/module/usage?view=platform&period=custom&from='.now()->subDays(5)->toDateString()."&to={$to}")->assertOk()->json();
        $this->assertNotContains('Page views by device, whole period', array_column($recent['blocks'], 'title'));
    }

    public function test_metric_coverage_comes_from_the_stored_rows(): void
    {
        $this->search('a', 4, 'solar lamp', 'google', 'v1');
        $this->search('b', 3, 'solar lamp', 'google', 'v1');
        Aggregator::day(CarbonImmutable::now('UTC')->subDays(4));

        $row = collect(Aggregator::metricCoverage())->firstWhere('label', 'Search made');

        $this->assertSame(2, $row['raw_days']);
        $this->assertSame(1, $row['summary_days']);
        $this->assertSame(1, $row['missing']);
        $this->assertSame('Partial', $row['status']);
    }

    public function test_an_event_that_arrives_late_is_picked_up_by_the_next_run_on_its_own_date(): void
    {
        $this->search('a', 1, 'solar lamp', 'google', 'v1');
        Aggregator::run(CarbonImmutable::now('UTC')->subDays(3), CarbonImmutable::now('UTC')->subDay());
        $this->assertSame(1, (int) DB::table('analytics_daily')->where('dim', 'term')->where('dim_key', 'solar lamp')->sum('events'));

        // Recorded after the run, but it happened yesterday.
        $this->search('late', 1, 'solar lamp', 'google', 'v2');
        Aggregator::run();

        $this->assertSame(2, (int) DB::table('analytics_daily')->where('dim', 'term')->where('dim_key', 'solar lamp')->sum('events'));
        $this->assertSame(1, DB::table('analytics_daily')->where('dim', 'term')->where('dim_key', 'solar lamp')->count());
    }
}
