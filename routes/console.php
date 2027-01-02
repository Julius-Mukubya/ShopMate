<?php

use App\Models\AuthEvent;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Quiet by design: the service sends at most one notice per shop per run and spaces repeats days apart.
Schedule::command('shopmate:remind-cash-collection')->dailyAt('09:00')->withoutOverlapping();

Schedule::command('shopmate:expire-requests')->hourly()->withoutOverlapping();

// Earnings of delivered orders become available once their waiting period has passed.
Schedule::command('shopmate:release-settlements')->hourly()->withoutOverlapping();
Schedule::command('shopmate:prune-product-images')->weekly()->withoutOverlapping();
Schedule::command('shopmate:prune-request-images')->weekly()->withoutOverlapping();

// Old security events (sign-ins, failures) are removed after a year.
Schedule::command('model:prune', ['--model' => [AuthEvent::class]])->daily()->withoutOverlapping();

// Aire BI. Reports stay correct without these jobs; they keep the daily summary and insights fresh.
Schedule::command('bi:aggregate')->hourly()->withoutOverlapping();
Schedule::command('bi:insights')->dailyAt('06:00')->withoutOverlapping();
Schedule::command('bi:prune')->weekly()->withoutOverlapping();

// Announcements scheduled for a start time are published, and each recipient told once.
Schedule::command('shopmate:release-announcements')->everyMinute()->withoutOverlapping();

// Suppliers with overdue commission on cash orders are reminded.
Schedule::command('shopmate:remind-commission')->dailyAt('09:30')->withoutOverlapping();
