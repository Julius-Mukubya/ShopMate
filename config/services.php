<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'flutterwave' => [
        // Online payments stay off until a gateway is approved and switched on. The integration below is kept ready.
        'enabled' => (bool) env('FLUTTERWAVE_ENABLED', false),
        'public_key' => env('FLW_PUBLIC_KEY'),
        'secret_key' => env('FLW_SECRET_KEY'),
        'webhook_secret_hash' => env('FLW_WEBHOOK_SECRET_HASH'),
        'base_url' => env('FLW_BASE_URL', 'https://api.flutterwave.com/v3'),
        'currency' => env('FLW_CURRENCY', 'UGX'),
    ],

    // "Continue with Google" on the sign-in page; hidden until both are set.
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', '/auth/google/callback'),
    ],

    /*
     * Reverse geocoding for device locations. Empty (the default) means no outside service is contacted and captured
     * locations stay unresolved. Set GEOCODER_URL to a Nominatim-compatible endpoint only after the business has
     * approved sharing rounded coordinates with that service.
     */
    'geocoder' => [
        'url' => env('GEOCODER_URL', ''),
        'agent' => env('GEOCODER_AGENT', 'Aire-Marketplace'),
    ],

];
