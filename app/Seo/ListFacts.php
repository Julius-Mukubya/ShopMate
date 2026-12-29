<?php

namespace App\Seo;

/** What the products of a category or type really are, for describing it: how many, their prices and a few names. */
final class ListFacts
{
    /** @param  list<string>  $names */
    public function __construct(
        public readonly int $count,
        public readonly float $min,
        public readonly float $max,
        public readonly array $names,
    ) {}
}
