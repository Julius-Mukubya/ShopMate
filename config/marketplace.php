<?php

return [
    'broker_markup_cap' => (float) env('MARKETPLACE_BROKER_MARKUP_CAP', 20),
    // One-time superadmin setup or recovery; see shopmate:create-admin.
    'bootstrap_admin' => [
        'email' => env('SHOPMATE_ADMIN_EMAIL'),
        'password' => env('SHOPMATE_ADMIN_PASSWORD'),
    ],
    // Brokers per product. Both can be changed in Platform Settings; these are
    // the proposed starting points and are used until a value is saved there.
    'broker_default_per_product' => (int) env('MARKETPLACE_BROKER_DEFAULT_PER_PRODUCT', 5),
    'broker_platform_max_per_product' => (int) env('MARKETPLACE_BROKER_PLATFORM_MAX_PER_PRODUCT', 20),
    // Cash on delivery settlements, and any payout of them, stay on hold until BOTH the commission collection
    // policy and the broker payment policy have been approved and this is switched on.
    'cod_settlements_approved' => (bool) env('COD_SETTLEMENTS_APPROVED', false),
    // In-app reminders to record the cash of a delivered cash on delivery order: first after this many hours,
    // then no sooner than the gap, and no more than the maximum.
    'cod_cash_reminder_after_hours' => (int) env('COD_CASH_REMINDER_AFTER_HOURS', 24),
    'cod_cash_reminder_gap_hours' => (int) env('COD_CASH_REMINDER_GAP_HOURS', 72),
    'cod_cash_reminder_max' => (int) env('COD_CASH_REMINDER_MAX', 3),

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
