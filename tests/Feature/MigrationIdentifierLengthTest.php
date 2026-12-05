<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * MariaDB and MySQL reject any table, column, index or constraint name longer
 * than 64 characters (error 1059). SQLite, which the tests run on, accepts
 * them, so a name that is too long would pass here and fail in production.
 * This reads the names the migrations produced and checks their length.
 */
class MigrationIdentifierLengthTest extends TestCase
{
    use RefreshDatabase;

    private const LIMIT = 64;

    public function test_every_name_the_migrations_create_fits_mariadb_and_mysql(): void
    {
        $tooLong = [];

        foreach (Schema::getTables() as $table) {
            $name = $table['name'];

            $this->check($tooLong, "table {$name}", $name);

            foreach (Schema::getColumnListing($name) as $column) {
                $this->check($tooLong, "column {$name}.{$column}", $column);
            }

            foreach (Schema::getIndexes($name) as $index) {
                $this->check($tooLong, "index on {$name}", (string) $index['name']);
            }

            // SQLite does not keep foreign key names, so use the one Laravel
            // gives by default: table_column_foreign.
            foreach (Schema::getForeignKeys($name) as $foreign) {
                $this->check($tooLong, "foreign key on {$name}", $name.'_'.implode('_', $foreign['columns']).'_foreign');
            }
        }

        $this->assertSame([], $tooLong, "These names are longer than 64 characters, which MariaDB and MySQL refuse. Give them a short explicit name:\n".implode("\n", $tooLong));
    }

    /** @param  list<string>  $found */
    private function check(array &$found, string $what, string $name): void
    {
        if (strlen($name) > self::LIMIT) {
            $found[] = "{$what}: {$name} (".strlen($name).')';
        }
    }
}
