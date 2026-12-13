<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Quiet by design: the service sends at most one notice per shop per run and spaces repeats days apart.
Schedule::command('shopmate:remind-cash-collection')->dailyAt('09:00')->withoutOverlapping();

Schedule::command('shopmate:expire-requests')->hourly()->withoutOverlapping();
Schedule::command('shopmate:prune-product-images')->weekly()->withoutOverlapping();
Schedule::command('shopmate:prune-request-images')->weekly()->withoutOverlapping();
