<?php

namespace Database\Seeders\Concerns;

use App\Models\User;

/** Every account has a phone number, so demonstration accounts get a made-up, repeatable one. */
trait GivesDemoPhone
{
    protected function givePhone(User $user): User
    {
        if ($user->mobile_number !== null) {
            return $user;
        }

        $number = (int) sprintf('%u', crc32((string) $user->email)) % 100_000_000;

        do {
            $phone = '+2567'.str_pad((string) $number, 8, '0', STR_PAD_LEFT);
            $number = ($number + 1) % 100_000_000;
        } while (User::query()->where('mobile_number', $phone)->exists());

        $user->forceFill(['mobile_number' => $phone])->save();

        return $user;
    }
}
