<?php

namespace App\Services;

use App\Models\Order;
use App\Models\PaymentGroup;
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
        return $this->hostedLink($order->tx_ref, (string) $order->gross_amount, $order->currency, $buyer, $redirectUrl, 'Aire Order '.$order->order_number, [
            'order_id' => $order->id,
            'seller_id' => $order->seller_id,
            'broker_id' => $order->broker_id,
        ]);
    }

    /**
     * One payment for every order of a cart.
     *
     * @throws RequestException
     */
    public function initializeGroupPayment(PaymentGroup $group, User $buyer, string $redirectUrl): string
    {
        return $this->hostedLink($group->tx_ref, (string) $group->amount, $group->currency, $buyer, $redirectUrl, 'Aire Order', [
            'payment_group_id' => $group->id,
        ]);
    }

    /**
     * @param  array<string, int|null>  $meta
     *
     * @throws RequestException
     */
    private function hostedLink(string $txRef, string $amount, string $currency, User $buyer, string $redirectUrl, string $title, array $meta): string
    {
        $secretKey = (string) config('services.flutterwave.secret_key');
        $baseUrl = rtrim((string) config('services.flutterwave.base_url', 'https://api.flutterwave.com/v3'), '/');

        if ($secretKey === '') {
            throw new RuntimeException('Flutterwave secret key is not configured.');
        }

        $response = Http::withToken($secretKey)
            ->acceptJson()
            ->post("{$baseUrl}/payments", [
                'tx_ref' => $txRef,
                'amount' => $amount,
                'currency' => $currency,
                'redirect_url' => $redirectUrl,
                'customer' => [
                    // Flutterwave requires an email; phone-only accounts get a
                    // placeholder so payment works (receipts go by SMS/app).
                    'email' => $buyer->email ?? 'customer-'.$buyer->id.'@shopmate.ug',
                    'phone_number' => $buyer->mobile_number ?? $buyer->phone,
                    'name' => $buyer->name,
                ],
                'customizations' => [
                    'title' => $title,
                ],
                'meta' => $meta,
            ])
            ->throw();

        $link = $response->json('data.link');
        if (! is_string($link) || $link === '') {
            throw new RuntimeException('Flutterwave did not return a payment link.');
        }

        return $link;
    }

    /** Whether the provider has a key to call it with. */
    public function isConfigured(): bool
    {
        return (string) config('services.flutterwave.secret_key') !== '';
    }

    /** Whether customers may pay online: switched on, and able to call the provider. */
    public function isEnabled(): bool
    {
        return (bool) config('services.flutterwave.enabled') && $this->isConfigured();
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
