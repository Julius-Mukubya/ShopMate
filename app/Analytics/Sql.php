<?php

namespace App\Analytics;

use Illuminate\Support\Facades\DB;

/**
 * Date and JSON expressions that give the same answer on SQLite and MariaDB.
 * Timestamps are stored in UTC; Uganda is UTC+3 all year with no daylight saving,
 * so a fixed offset is exact for Africa/Kampala.
 */
final class Sql
{
    public const OFFSET_HOURS = 3;

    public const TZ = 'Africa/Kampala';

    private static function sqlite(): bool
    {
        return DB::connection()->getDriverName() === 'sqlite';
    }

    /**
     * Raw SQL assembled by this class from its own fixed fragments and column names, never from request input.
     */
    public static function raw(string $sql): RawSql
    {
        return new RawSql($sql);
    }

    /**
     * The Kampala calendar day of a UTC timestamp column.
     */
    public static function day(string $column): RawSql
    {
        $h = self::OFFSET_HOURS;

        return new RawSql(self::sqlite() ? "date({$column}, '+{$h} hours')" : "DATE(DATE_ADD({$column}, INTERVAL {$h} HOUR))");
    }

    /**
     * Hour of the day, 0-23, in Kampala.
     */
    public static function hour(string $column): RawSql
    {
        $h = self::OFFSET_HOURS;

        return new RawSql(self::sqlite() ? "cast(strftime('%H', {$column}, '+{$h} hours') as integer)" : "HOUR(DATE_ADD({$column}, INTERVAL {$h} HOUR))");
    }

    /**
     * Day of the week in Kampala: 0 = Sunday … 6 = Saturday.
     */
    public static function weekday(string $column): RawSql
    {
        $h = self::OFFSET_HOURS;

        return new RawSql(self::sqlite() ? "cast(strftime('%w', {$column}, '+{$h} hours') as integer)" : "(DAYOFWEEK(DATE_ADD({$column}, INTERVAL {$h} HOUR)) - 1)");
    }

    /** A JSON text value, unquoted, e.g. the category recorded in an order's snapshot. */
    public static function json(string $column, string $path): string
    {
        return self::sqlite() ? "json_extract({$column}, '\$.{$path}')" : "JSON_UNQUOTE(JSON_EXTRACT({$column}, '\$.{$path}'))";
    }

    /** The category an order was sold in: what its snapshot recorded, else the product's current one. */
    public static function orderCategory(): string
    {
        return 'coalesce('.self::json('orders.snapshot', 'category').', products.category)';
    }

    public static function orderSubcategory(): string
    {
        return 'coalesce('.self::json('orders.snapshot', 'subcategory').', products.subcategory)';
    }
}
