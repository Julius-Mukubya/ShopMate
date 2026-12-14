<?php

namespace App\Analytics;

use Illuminate\Support\Facades\DB;

/**
 * Rebuilds what the order records can prove: one attribution row per order that has none, marked as having no known
 * source. It never invents visits, views or searches. Running it again changes nothing (an order is only added once).
 */
final class Backfill
{
    /** @return array{orders: int, added: int} */
    public static function run(bool $dry = false): array
    {
        $missing = DB::table('orders')->leftJoin('analytics_attributions as a', 'a.order_id', '=', 'orders.id')->whereNull('a.id')->select('orders.id', 'orders.buyer_id', 'orders.created_at');
        $total = (clone $missing)->count();
        $added = 0;
        $id = DB::table('analytics_runs')->insertGetId(['kind' => 'backfill', 'status' => 'running', 'dry_run' => $dry, 'started_at' => now('UTC')]);

        if (! $dry) {
            (clone $missing)->orderBy('orders.id')->chunk(500, function ($rows) use (&$added): void {
                $insert = [];

                foreach ($rows as $o) {
                    $earlier = $o->buyer_id !== null && DB::table('orders')->where('buyer_id', $o->buyer_id)->where('id', '<', $o->id)->exists();
                    $insert[] = ['order_id' => $o->id, 'visitor_id' => null, 'session_id' => null, 'first_source' => 'unknown', 'first_medium' => null, 'first_campaign' => null, 'last_source' => 'unknown', 'last_medium' => null, 'last_campaign' => null,
                        'device' => null, 'is_new_customer' => ! $earlier, 'placed_at' => $o->created_at];
                }

                DB::table('analytics_attributions')->insertOrIgnore($insert);
                $added += count($insert);
            });
        }

        DB::table('analytics_runs')->where('id', $id)->update(['status' => 'done', 'rows' => $dry ? $total : $added, 'note' => $dry ? "Dry run: {$total} orders would get a record with source “unknown”." : 'Source is unknown for these orders: tracking did not exist when they were placed.', 'finished_at' => now('UTC')]);

        return ['orders' => $total, 'added' => $added];
    }
}
