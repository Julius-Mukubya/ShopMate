<?php

/*
 * Web Push (background notifications). Generate a key pair once with
 * `php artisan shopmate:push-keys` and put it in the environment. The private
 * key is a secret: never commit it, and never change it casually, because
 * every saved device subscription is tied to the public key.
 */
return [
    'public_key' => env('VAPID_PUBLIC_KEY'),
    'private_key' => env('VAPID_PRIVATE_KEY'),
    // A contact the push services can reach, "mailto:" or an https URL. Never a person's private details.
    'subject' => env('VAPID_SUBJECT', env('APP_URL', 'https://localhost')),
    // Seconds a push service keeps a message for a device that is offline.
    'ttl' => (int) env('PUSH_TTL', 86400),
    // A device is switched off after this many failed sends in a row.
    'max_failures' => (int) env('PUSH_MAX_FAILURES', 5),
    // Only these push services may be contacted. A subscription from anywhere else is refused.
    'allowed_hosts' => ['googleapis.com', 'mozilla.com', 'mozaws.net', 'apple.com', 'windows.com', 'microsoft.com'],
    'max_devices_per_user' => (int) env('PUSH_MAX_DEVICES', 10),
];
