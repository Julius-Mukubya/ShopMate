<?php

/*
 * Occasions a shop can run a campaign for. Sellers pick one; the label is
 * what shoppers read. Dates are set per campaign, since many of these move
 * every year.
 */
return [
    'occasions' => [
        'christmas' => 'Christmas',
        'black-friday' => 'Black Friday',
        'new-year' => 'New Year',
        'valentines' => 'Valentine’s Day',
        'easter' => 'Easter',
        'eid' => 'Eid',
        'mothers-day' => 'Mother’s Day',
        'martyrs-day' => 'Martyrs Day',
        'back-to-school' => 'Back to school',
        'independence' => 'Independence Day',
        'clearance' => 'Clearance sale',
        'new-stock' => 'New stock',
        'other' => 'Special offer',
    ],

    // Longest a campaign may run, and how far ahead it may be planned.
    'max_days' => 45,
    'plan_ahead_days' => 120,
    'max_products' => 24,
];
