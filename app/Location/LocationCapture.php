<?php

namespace App\Location;

use App\Analytics\Identity;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Stores where a customer was when they allowed their device to share it. Only after an explicit browser permission;
 * a browser that asks not to be tracked is respected; nothing is collected in the background; a customer is captured at
 * most once every few hours; and the coordinates are rounded (about 100 m) and removed after the retention period, leaving
 * only the derived area for analytics. Coordinates are never returned to a browser or shown in any report.
 */
final class LocationCapture
{
    /** A new capture for the same person is ignored until this many hours have passed. */
    public const MIN_HOURS = 6;

    /** Coordinates of a capture are rounded to this many decimals (3 is roughly 110 m). */
    private const DECIMALS = 3;

    /**
     * @return array{stored: bool, reason: string|null, area: array<string, string|null>|null}
     */
    public static function record(Request $request, float $latitude, float $longitude, ?int $accuracy): array
    {
        $user = $request->user();
        $identity = Identity::of($request);

        if (Identity::respectsSignals($request)) {
            return ['stored' => false, 'reason' => 'privacy_signal', 'area' => null];
        }

        $userId = $user instanceof User ? $user->id : null;
        $visitor = $identity['visitor'] ?? null;

        if ($userId === null && $visitor === null) {
            return ['stored' => false, 'reason' => 'no_identity', 'area' => null];
        }

        $latest = self::latest($userId, $visitor);

        if ($latest !== null && CarbonImmutable::parse((string) $latest->captured_at, 'UTC')->gt(now('UTC')->subHours(self::MIN_HOURS))) {
            return ['stored' => false, 'reason' => 'recent', 'area' => self::area($latest)];
        }

        $area = LocationResolver::resolve($latitude, $longitude);
        $row = [
            'user_id' => $userId, 'visitor_id' => $visitor, 'kind' => 'current',
            'latitude' => round($latitude, self::DECIMALS), 'longitude' => round($longitude, self::DECIMALS), 'accuracy_m' => $accuracy,
            'captured_at' => now('UTC'),
        ] + $area;

        DB::table('customer_locations')->insert($row);

        // Browsing is placed in the area the customer was in: the session records the derived area, not the coordinates.
        if (($identity['session'] ?? null) !== null && $area['resolution'] !== 'unresolved') {
            DB::table('analytics_sessions')->where('session_id', $identity['session'])->update(['district' => $area['district'], 'city' => $area['city'] ?? $area['town']]);
        }

        // The account's first capture, close to sign-up, is also kept as the registration snapshot.
        if ($user instanceof User && $user->created_at !== null && $user->created_at->gt(now()->subDay())
            && ! DB::table('customer_locations')->where('user_id', $user->id)->where('kind', 'registration')->exists()) {
            DB::table('customer_locations')->insert(['kind' => 'registration'] + $row);
        }

        return ['stored' => true, 'reason' => null, 'area' => self::area((object) $row)];
    }

    /**
     * What the person has shared, as areas only.
     *
     * @return array{shared: bool, captured_at: mixed, area: array<string, string|null>|null}
     */
    public static function status(Request $request): array
    {
        $identity = Identity::of($request);
        $user = $request->user();
        $latest = self::latest($user instanceof User ? $user->id : null, $identity['visitor'] ?? null);

        return ['shared' => $latest !== null, 'captured_at' => $latest?->captured_at, 'area' => $latest !== null ? self::area($latest) : null];
    }

    /** Removes everything this person has shared, and the area on the current session. */
    public static function forget(Request $request): int
    {
        $identity = Identity::of($request);
        $user = $request->user();
        $userId = $user instanceof User ? $user->id : null;
        $visitor = $identity['visitor'] ?? null;

        if ($userId === null && $visitor === null) {
            return 0;
        }

        $query = DB::table('customer_locations')->where(function ($w) use ($userId, $visitor): void {
            if ($userId !== null) {
                $w->orWhere('user_id', $userId);
            }

            if ($visitor !== null) {
                $w->orWhere('visitor_id', $visitor);
            }
        });
        $deleted = $query->delete();

        if (($identity['session'] ?? null) !== null) {
            DB::table('analytics_sessions')->where('session_id', $identity['session'])->update(['district' => null, 'city' => null]);
        }

        return $deleted;
    }

    /** @return (object{captured_at: string, district: ?string, city: ?string, town: ?string, division: ?string, resolution: ?string})|null */
    private static function latest(?int $userId, ?string $visitor): ?object
    {
        /** @var object{captured_at: string, district: ?string, city: ?string, town: ?string, division: ?string, resolution: ?string}|null $row */
        $row = DB::table('customer_locations')->where('kind', 'current')->where(function ($w) use ($userId, $visitor): void {
            if ($userId !== null) {
                $w->orWhere('user_id', $userId);
            }

            if ($visitor !== null) {
                $w->orWhere('visitor_id', $visitor);
            }
        })->orderByDesc('captured_at')->orderByDesc('id')->first();

        return $row;
    }

    /** @return array<string, string|null> */
    private static function area(object $row): array
    {
        return ['district' => $row->district ?? null, 'city' => $row->city ?? null, 'town' => $row->town ?? null, 'division' => $row->division ?? null, 'resolution' => $row->resolution ?? 'unresolved'];
    }

    /** Removes the coordinates of captures older than the retention period; the derived area stays. */
    public static function pruneCoordinates(int $days): int
    {
        return DB::table('customer_locations')->whereNotNull('latitude')->where('captured_at', '<', now('UTC')->subDays($days))->update(['latitude' => null, 'longitude' => null, 'accuracy_m' => null]);
    }
}
