<?php

namespace App\Seo;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductDetail;
use App\Models\ProductImage;
use App\Models\ProductReview;
use App\Models\ProductVariant;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Throwable;

/**
 * A marker that changes whenever something a search engine can see changes: a product, its photos or details, a shop's
 * standing, a category. Sitemaps, feeds and category counts are built under it, so they are replaced at once, not after
 * a timer, and never serve a product that is no longer for sale.
 */
final class Version
{
    private const KEY = 'seo.version';

    /** What a search engine can see. */
    private const WATCHED = [Product::class, ProductImage::class, ProductDetail::class, ProductVariant::class, ProductReview::class, SellerProfile::class, User::class, Category::class];

    public static function get(): string
    {
        return (string) Cache::get(self::KEY, '0');
    }

    public static function bump(): void
    {
        try {
            Cache::forever(self::KEY, (string) Str::ulid());
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public static function watch(): void
    {
        Event::listen(['eloquent.saved: *', 'eloquent.deleted: *'], function (string $event, array $data): void {
            $record = $data[0] ?? null;

            if (! $record instanceof Model || ! in_array($record::class, self::WATCHED, true)) {
                return;
            }

            // Stock moving on every order is not a change a search engine cares about.
            if ($record instanceof Product && $record->exists && ! $record->wasRecentlyCreated && ! $record->wasChanged(Product::SEO_FIELDS)) {
                return;
            }

            if ($record instanceof User && ! $record->wasChanged(['suspended_at', 'closed_at', 'role', 'can_sell'])) {
                return;
            }

            if (($record instanceof ProductImage || $record instanceof ProductDetail || $record instanceof ProductVariant) && $record->getAttribute('product_id') !== null) {
                DB::table('products')->where('id', $record->getAttribute('product_id'))->update(['content_updated_at' => now()]);
            }

            DB::afterCommit(fn () => self::bump());
        });
    }
}
