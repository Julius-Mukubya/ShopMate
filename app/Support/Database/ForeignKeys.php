<?php

namespace App\Support\Database;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sets the delete rule of existing foreign keys, in a way that can run
 * again over a half-finished attempt: a key that already has the wanted
 * rule is left alone, and a key that is missing (dropped by a run that
 * stopped part-way) is added. MariaDB cannot roll back schema changes.
 */
final class ForeignKeys
{
    /**
     * @param  array<string, array{0: string, 1: 'restrict'|'cascade'|'set null'}>  $columns
     *                                                                                        column => [referenced table, delete rule]
     */
    public static function set(string $table, array $columns): void
    {
        if (! Schema::hasTable($table)) {
            return;
        }

        $current = Schema::getForeignKeys($table);
        $changes = [];

        foreach ($columns as $column => [$on, $rule]) {
            $key = null;

            foreach ($current as $candidate) {
                if ($candidate['columns'] === [$column]) {
                    $key = $candidate;
                    break;
                }
            }

            if ($key !== null && self::rule((string) $key['on_delete']) === $rule) {
                continue;
            }

            $changes[$column] = [$on, $rule, $key === null ? null : (string) ($key['name'] ?? '')];
        }

        if ($changes === []) {
            return;
        }

        Schema::table($table, function (Blueprint $blueprint) use ($changes): void {
            foreach ($changes as $column => [, , $name]) {
                if ($name === null) {
                    continue;
                }

                // SQLite keys have no name; Laravel then rebuilds the table.
                $blueprint->dropForeign($name !== '' ? $name : [$column]);
            }

            foreach ($changes as $column => [$on, $rule]) {
                $key = $blueprint->foreign($column)->references('id')->on($on);

                match ($rule) {
                    'restrict' => $key->restrictOnDelete(),
                    'cascade' => $key->cascadeOnDelete(),
                    'set null' => $key->nullOnDelete(),
                };
            }
        });
    }

    /** The delete rule of one column's key, or null when it has none. */
    public static function ruleOf(string $table, string $column): ?string
    {
        foreach (Schema::getForeignKeys($table) as $key) {
            if ($key['columns'] === [$column]) {
                return self::rule((string) $key['on_delete']);
            }
        }

        return null;
    }

    private static function rule(string $value): string
    {
        $value = strtolower(trim($value));

        // SQLite and MariaDB report the default as "no action"; it refuses
        // a delete just like "restrict".
        return $value === 'no action' ? 'restrict' : $value;
    }
}
