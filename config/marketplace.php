<?php

return [
    'broker_markup_cap' => (float) env('MARKETPLACE_BROKER_MARKUP_CAP', 20),
    // One-time superadmin setup or recovery; see shopmate:create-admin.
    'bootstrap_admin' => [
        'email' => env('SHOPMATE_ADMIN_EMAIL'),
        'password' => env('SHOPMATE_ADMIN_PASSWORD'),
    ],
    'platform_fee_percent' => (float) env('MARKETPLACE_PLATFORM_FEE_PERCENT', 5),
];
