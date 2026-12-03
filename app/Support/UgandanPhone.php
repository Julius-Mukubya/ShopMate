<?php

namespace App\Support;

/** Ugandan mobile numbers, as typed after the +256 prefix. */
class UgandanPhone
{
    /**
     * "0772 123 456", "772123456" or "+256 772 123456" become
     * "+256772123456". Anything that is not a Ugandan mobile (7 and eight
     * more digits) gives null.
     */
    public static function normalize(?string $input): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $input) ?? '';

        if (str_starts_with($digits, '256')) {
            $digits = substr($digits, 3);
        }

        $digits = ltrim($digits, '0');

        return preg_match('/^7\d{8}$/', $digits) === 1 ? '+256'.$digits : null;
    }
}
