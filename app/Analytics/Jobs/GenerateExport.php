<?php

namespace App\Analytics\Jobs;

use App\Analytics\Exporter;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;

/** Builds an export file in the background. Dispatched after the response so it needs no queue worker to finish. */
class GenerateExport implements ShouldQueue
{
    use Dispatchable, Queueable;

    public int $tries = 1;

    public int $timeout = 300;

    public function __construct(public readonly int $exportId) {}

    public function handle(): void
    {
        Exporter::generate($this->exportId);
    }
}
