<?php

namespace App\Analytics\Jobs;

use App\Analytics\Exporter;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\Middleware\WithoutOverlapping;

/**
 * Builds an export file. A short period is built straight away; a longer one runs on the database queue, one
 * export at a time, so it cannot hold a web process or crowd out marketplace jobs.
 */
class GenerateExport implements ShouldQueue
{
    use Dispatchable, Queueable;

    /** Periods up to this many days are small enough to build during the request. */
    public const SMALL_DAYS = 31;

    public int $tries = 1;

    public int $timeout = 300;

    public function __construct(public readonly int $exportId) {}

    /** @return list<WithoutOverlapping> */
    public function middleware(): array
    {
        return [(new WithoutOverlapping('bi-export'))->releaseAfter(60)->expireAfter(600)];
    }

    public function handle(): void
    {
        Exporter::generate($this->exportId);
    }
}
