<?php

namespace Tests\Feature;

use App\Analytics\Aggregator;
use App\Analytics\Behaviour;
use App\Analytics\Period;
use App\Analytics\Retention;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The behavioural history that has to outlive the raw events. */
class AireBiHistoryTest extends TestCase
{
    use RefreshDatabase;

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
}
