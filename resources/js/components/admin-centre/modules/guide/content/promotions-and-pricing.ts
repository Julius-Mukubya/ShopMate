import { p, page } from '../helpers';

export const promotionsAndPricingTopics = [
    page(
        'tax-rates',
        'Tax Rates',
        'Tax and VAT rules',
        [
            p(
                'Admin-configured tax and VAT rates applied by category or region.',
            ),
        ],
        'tax vat rate',
    ),
    page(
        'currencies',
        'Currencies',
        'Currencies and exchange rates',
        [
            p(
                'Supported currencies and admin-configured exchange rates.',
            ),
        ],
        'currency exchange rate',
    ),
    page(
        'coupons',
        'Coupons & Promo Codes',
        'Coupons and promo codes',
        [
            p(
                'Checkout discount codes (percentage or fixed amount) with optional expiry and usage limits.',
            ),
        ],
        'coupon promo discount code',
    ),
    page(
        'gift-cards',
        'Gift Cards',
        'Gift cards',
        [
            p(
                'Prepaid store-credit balances redeemable across orders.',
            ),
        ],
        'gift card balance credit',
    ),
];
