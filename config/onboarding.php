<?php

return [
    /*
    | Where identity and business papers are kept. This must be a private
    | disk: files here are never given a public URL. Any disk from
    | config/filesystems.php works; each file remembers its own disk.
    */
    'disk' => env('ONBOARDING_DISK', 'local'),
    'directory' => env('ONBOARDING_DIRECTORY', 'supplier-applications'),

    'max_kilobytes' => (int) env('ONBOARDING_MAX_KB', 8192),
    'max_megapixels' => (int) env('ONBOARDING_MAX_MEGAPIXELS', 40),
    // Photos are saved at most this many pixels on the longest side.
    'max_side' => 2200,
    'quality' => 85,
];
