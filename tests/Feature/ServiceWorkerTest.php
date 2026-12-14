<?php

namespace Tests\Feature;

use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;
use Tests\TestCase;

/** Runs the service worker's push and click handling against a fake worker scope (tests/js/service-worker.mjs). */
class ServiceWorkerTest extends TestCase
{
    public function test_the_service_worker_shows_pushes_and_opens_only_local_destinations_on_click(): void
    {
        $node = (new ExecutableFinder)->find('node');

        if ($node === null) {
            $this->markTestSkipped('Node.js is not available to run the service worker checks.');
        }

        $process = new Process([$node, base_path('tests/js/service-worker.mjs')]);
        $process->run();

        $this->assertTrue($process->isSuccessful(), $process->getOutput().$process->getErrorOutput());
        $this->assertStringContainsString('service worker checks passed', $process->getOutput());
    }
}
