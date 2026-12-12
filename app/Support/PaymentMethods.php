<?php

namespace App\Support;

use App\Models\Order;
use App\Services\FlutterwaveService;

/**
 * The payment choices a customer sees at checkout. Cash on delivery is the only
 * one that works today; mobile money and cards are shown as unavailable until a
 * gateway is switched on (FLUTTERWAVE_ENABLED), when the provider replaces them.
 */
final class PaymentMethods
{
    public const ONLINE = 'flutterwave';

    /** @return list<array{key: string, label: string, detail: string, enabled: bool, note: string|null}> */
    public static function forCheckout(FlutterwaveService $flutterwave): array
    {
        $methods = [[
            'key' => Order::PAY_ON_DELIVERY,
            'label' => 'Cash on delivery',
            'detail' => 'Pay in cash when your order is delivered. Your order is confirmed now.',
            'enabled' => true,
            'note' => null,
        ]];

        if ($flutterwave->isEnabled()) {
            return [...$methods, [
                'key' => self::ONLINE,
                'label' => 'Mobile money or card',
                'detail' => 'You choose on the secure Flutterwave page.',
                'enabled' => true,
                'note' => null,
            ]];
        }

        foreach (['mobile_money' => 'Mobile money', 'card' => 'Debit or credit card'] as $key => $label) {
            $methods[] = ['key' => $key, 'label' => $label, 'detail' => '', 'enabled' => false, 'note' => 'Service not available'];
        }

        return $methods;
    }

    /** Whether a method key may be used to place an order right now. */
    public static function accepts(string $key, FlutterwaveService $flutterwave): bool
    {
        return $key === Order::PAY_ON_DELIVERY || ($key === self::ONLINE && $flutterwave->isEnabled());
    }
}
