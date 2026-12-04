<?php

return [
    'broker_markup_cap' => (float) env('MARKETPLACE_BROKER_MARKUP_CAP', 20),
    // One-time superadmin setup or recovery; see shopmate:create-admin.
    'bootstrap_admin' => [
        'email' => env('SHOPMATE_ADMIN_EMAIL'),
        'password' => env('SHOPMATE_ADMIN_PASSWORD'),
    ],
    'platform_fee_percent' => (float) env('MARKETPLACE_PLATFORM_FEE_PERCENT', 5),

    /*
     * Not decided yet, so off by default. Each can also be set in Platform
     * Settings. Until set, settlements are released only by a finance
     * decision, payout requests stay closed and there is no minimum.
     */
    'settlement_release_days' => env('MARKETPLACE_SETTLEMENT_RELEASE_DAYS'),
    'payouts_enabled' => (bool) env('MARKETPLACE_PAYOUTS_ENABLED', false),
    'payout_minimum' => env('MARKETPLACE_PAYOUT_MINIMUM'),
];
