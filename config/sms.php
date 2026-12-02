<?php

return [
    /*
    | How sign-in codes are sent by SMS.
    |
    | "log" writes the message to storage/logs/laravel.log instead of sending
    | it: for local work only. Phone sign-in is hidden outside local
    | development until a real driver is set.
    |
    | "africastalking" sends through Africa's Talking (africastalking.com),
    | which covers MTN and Airtel Uganda. Use the username "sandbox" and the
    | sandbox API key to test without sending real messages.
    */
    'driver' => env('SMS_DRIVER', 'log'),

    'africastalking' => [
        'username' => env('AFRICASTALKING_USERNAME'),
        'api_key' => env('AFRICASTALKING_API_KEY'),
        // A registered sender ID such as "ShopMate"; empty uses the default.
        'from' => env('AFRICASTALKING_FROM'),
    ],

    /* Sign-in codes. */
    'code_minutes' => 10,
    'resend_seconds' => 30,
    'max_attempts' => 5,
];
