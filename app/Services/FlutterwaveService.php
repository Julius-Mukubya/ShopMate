<?php

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class FlutterwaveService
{
    /**
     * @throws RequestException
     */
    public function initializePayment(Order $order, User $buyer, string $redirectUrl): string
    {
        $secretKey = (string) config('services.flutterwave.secret_key');
        $baseUrl = rtrim((string) config('services.flutterwave.base_url', 'https://api.flutterwave.com/v3'), '/');

        if ($secretKey === '') {
            throw new RuntimeException('Flutterwave secret key is not configured.');
        }

        $response = Http::withToken($secretKey)
            ->acceptJson()
            ->post("{$baseUrl}/payments", [
                'tx_ref' => $order->tx_ref,
                'amount' => $order->gross_amount,
                'currency' => $order->currency,
                'redirect_url' => $redirectUrl,
                'customer' => [
                    // Flutterwave requires an email; phone-only accounts get a
                    // placeholder so payment works (receipts go by SMS/app).
                    'email' => $buyer->email ?? 'customer-'.$buyer->id.'@shopmate.ug',
                    'phone_number' => $buyer->mobile_number ?? $buyer->phone,
                    'name' => $buyer->name,
                ],
                'customizations' => [
                    'title' => 'ShopMate Order '.$order->order_number,
                ],
                'meta' => [
                    'order_id' => $order->id,
                    'seller_id' => $order->seller_id,
                    'broker_id' => $order->broker_id,
                ],
            ])
            ->throw();

        $link = $response->json('data.link');
        if (! is_string($link) || $link === '') {
            throw new RuntimeException('Flutterwave did not return a payment link.');
        }

        return $link;
    }

    /**
     * @return array<string, mixed>
     *
     * @throws RequestException
     */
    public function verifyTransaction(string $transactionId): array
    {
        $secretKey = (string) config('services.flutterwave.secret_key');
        $baseUrl = rtrim((string) config('services.flutterwave.base_url', 'https://api.flutterwave.com/v3'), '/');

        if ($secretKey === '') {
            throw new RuntimeException('Flutterwave secret key is not configured.');
        }

        $response = Http::withToken($secretKey)
            ->acceptJson()
            ->get("{$baseUrl}/transactions/{$transactionId}/verify")
            ->throw();

        /** @var array<string, mixed> $payload */
        $payload = $response->json('data') ?? [];

        return $payload;
    }

    public function isValidWebhookSignature(?string $signature): bool
    {
        $expected = (string) config('services.flutterwave.webhook_secret_hash');

        return $expected !== '' && is_string($signature) && hash_equals($expected, $signature);
    }
}
