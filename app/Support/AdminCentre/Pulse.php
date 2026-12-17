<?php

namespace App\Support\AdminCentre;

use App\Models\CartItem;
use App\Models\PhoneCode;
use App\Models\ShopFollow;
use App\Models\WishlistItem;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Throwable;

/**
 * A marker that moves whenever a record changes. Open admin pages ask for it
 * every couple of seconds and reload only when it has moved, so checking costs
 * one cache read however busy or quiet the platform is.
 */
final class Pulse
{
    private const KEY = 'admin.pulse';

    /** Shoppers' own lists: nothing on an admin screen changes with them. */
    private const IGNORED = [CartItem::class, WishlistItem::class, ShopFollow::class, PhoneCode::class];

    public static function watch(): void
    {
        Event::listen(['eloquent.created: *', 'eloquent.updated: *', 'eloquent.deleted: *'], function (string $event, array $data): void {
            $record = $data[0] ?? null;

            if (! $record instanceof Model || in_array($record::class, self::IGNORED, true)) {
                return;
            }

            if (str_starts_with($record::class, 'App\\Models\\') || $record instanceof DatabaseNotification) {
                // After the commit, so a page that reloads at once can see the change.
                DB::afterCommit(fn () => self::bump());
            }
        });
    }

    public static function bump(): void
    {
        try {
            Cache::forever(self::KEY, (string) Str::ulid());
        } catch (Throwable $exception) {
            // Live updates are a convenience: they never stop a record being saved.
            report($exception);
        }
    }

    public static function version(): string
    {
        return (string) Cache::get(self::KEY, '0');
    }
}
