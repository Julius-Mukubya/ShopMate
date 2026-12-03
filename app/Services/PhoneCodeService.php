<?php

namespace App\Services;

use App\Models\PhoneCode;
use App\Services\Sms\SmsSender;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** Six-digit SMS codes for signing in or creating an account by phone. */
class PhoneCodeService
{
    public function __construct(private readonly SmsSender $sms) {}

    /** @param 'login'|'register' $purpose */
    public function send(string $phone, string $purpose): void
    {
        $last = PhoneCode::query()->where('phone', $phone)->latest('id')->first();
        $wait = (int) config('sms.resend_seconds');

        if ($last !== null && $last->created_at !== null && $last->created_at->diffInSeconds(now()) < $wait) {
            $seconds = (int) ceil($wait - $last->created_at->diffInSeconds(now()));

            throw ValidationException::withMessages([
                'phone' => "Please wait {$seconds} seconds before asking for another code.",
            ]);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PhoneCode::query()->where('phone', $phone)->where('purpose', $purpose)->delete();
        PhoneCode::query()->create([
            'phone' => $phone,
            'purpose' => $purpose,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes((int) config('sms.code_minutes')),
        ]);

        $minutes = (int) config('sms.code_minutes');
        $this->sms->send($phone, "Your ShopMate code is {$code}. It expires in {$minutes} minutes. Never share it with anyone.");
    }

    /**
     * Checks a code and uses it up. Wrong guesses count; after too many the
     * shopper has to ask for a new code.
     *
     * @param  'login'|'register'  $purpose
     */
    public function verify(string $phone, string $purpose, string $code): void
    {
        $record = PhoneCode::query()
            ->where('phone', $phone)
            ->where('purpose', $purpose)
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if ($record === null || $record->attempts >= (int) config('sms.max_attempts')) {
            throw ValidationException::withMessages([
                'code' => 'This code has expired. Ask for a new one.',
            ]);
        }

        if (! Hash::check($code, $record->code_hash)) {
            $record->increment('attempts');

            throw ValidationException::withMessages([
                'code' => 'That code is not right. Check the SMS and try again.',
            ]);
        }

        $record->delete();
    }
}
