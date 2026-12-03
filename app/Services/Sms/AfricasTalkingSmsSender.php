<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Sends through Africa's Talking's bulk SMS API. */
class AfricasTalkingSmsSender implements SmsSender
{
    public function __construct(
        private readonly string $username,
        private readonly string $apiKey,
        private readonly ?string $from = null,
    ) {}

    public function send(string $to, string $message): void
    {
        $host = $this->username === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';

        $response = Http::asForm()
            ->acceptJson()
            ->withHeaders(['apiKey' => $this->apiKey])
            ->timeout(15)
            ->post("https://{$host}/version1/messaging", array_filter([
                'username' => $this->username,
                'to' => $to,
                'message' => $message,
                'from' => $this->from,
            ]));

        $status = $response->json('SMSMessageData.Recipients.0.status');

        if ($response->failed() || $status !== 'Success') {
            throw new RuntimeException('SMS not sent: '.($status ?? $response->status()));
        }
    }
}
