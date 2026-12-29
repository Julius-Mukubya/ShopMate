<?php

namespace App\Support;

/**
 * The Help Centre's questions and answers. The page and the text served to crawlers both read them from here,
 * so the two can never differ.
 */
final class HelpContent
{
    /** @return list<array{category: string, question: string, answer: string}> */
    public static function faqs(): array
    {
        return [
            ['category' => 'Buying & Delivery', 'question' => 'How long does delivery take across Uganda?', 'answer' => 'Orders within Kampala, Entebbe, and Wakiso typically arrive same-day or within 1–2 business days. Upcountry deliveries take 2–4 business days depending on the supplier and courier.'],
            ['category' => 'Payments', 'question' => 'What payment methods does Aire support?', 'answer' => 'You can pay securely using MTN Mobile Money, Airtel Money, or Visa/Mastercard via Flutterwave checkout.'],
            ['category' => 'Sourcing Requests', 'question' => 'How do Product Requests work?', 'answer' => 'If you cannot find a specific item or want competitive bulk quotes, post a sourcing request with your target budget and delivery location. Verified suppliers and brokers will submit offers you can compare and accept.'],
            ['category' => 'Brokers', 'question' => 'How do I become a broker on Aire?', 'answer' => 'Open Become a Broker, sign in and send your request. Our team approves brokers. Once you are approved, ask the verified suppliers whose products you want to promote for permission to resell. An account can be a supplier or a broker, not both. Once approved, you add your own markup within the supplier limit and earn it on each sale.'],
            ['category' => 'Sellers', 'question' => 'How do I start selling on Aire?', 'answer' => 'Open Sell on Aire, sign in or create an account, and send your shop details for review. Creating an account does not activate selling. Once selling access is enabled, the same link opens your Seller Dashboard to manage your store and products.'],
            ['category' => 'Orders & Support', 'question' => 'How can I track an order or report an issue?', 'answer' => 'Open My Orders from your account menu to view live fulfillment and payment status, or reach our support team directly at support@shopmate.ug.'],
        ];
    }
}
