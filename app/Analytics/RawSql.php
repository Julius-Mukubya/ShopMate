<?php

namespace App\Analytics;

use Illuminate\Contracts\Database\Query\Expression;
use Illuminate\Database\Grammar;

/**
 * A fragment of SQL that Aire BI assembled itself from fixed text and its own column names (never from request input;
 * user choices always travel as bindings). The query builder accepts it wherever it accepts a raw expression.
 */
final class RawSql implements Expression
{
    public function __construct(private readonly string $sql) {}

    public function getValue(Grammar $grammar): string
    {
        return $this->sql;
    }
}
