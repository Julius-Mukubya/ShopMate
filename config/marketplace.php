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

    // Product requests. Each can be changed by a superadmin under Platform Settings; these are the starting values.
    'requests' => [
        'expiry_days' => (int) env('REQUEST_EXPIRY_DAYS', 30),
        'max_renewals' => (int) env('REQUEST_MAX_RENEWALS', 2),
        'selection_hold_hours' => (int) env('REQUEST_SELECTION_HOLD_HOURS', 48),
        'daily_limit' => (int) env('REQUEST_DAILY_LIMIT', 5),
        'min_photos' => (int) env('REQUEST_MIN_PHOTOS', 1),
        'max_photos' => (int) env('REQUEST_MAX_PHOTOS', 6),
        'max_image_mb' => (int) env('REQUEST_MAX_IMAGE_MB', 8),
    ],

    'platform_fee_percent' => (float) env('MARKETPLACE_PLATFORM_FEE_PERCENT', 5),

    /*
     * Not decided yet, so off by default. Each can also be set in Platform
     * Settings. Until set, settlements are released only by a finance
     * decision, payout requests stay closed and there is no minimum.
     */
    // Days after delivery before earnings are released automatically (0 releases them on delivery). A superadmin can change it.
    'settlement_release_days' => (int) env('MARKETPLACE_SETTLEMENT_RELEASE_DAYS', 3),
    'payouts_enabled' => (bool) env('MARKETPLACE_PAYOUTS_ENABLED', false),
    'payout_minimum' => env('MARKETPLACE_PAYOUT_MINIMUM'),
];
