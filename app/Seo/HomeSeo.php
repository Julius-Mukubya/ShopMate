<?php

namespace App\Seo;

use App\Support\Catalog;

/**
 * What the home page says in the HTML itself, for crawlers and visitors that do not run JavaScript: what AIRE is, the
 * categories that have products, and the products on show. It repeats what the page already presents; nothing here
 * is drawn on the visible page, and every product and category comes from the catalogue.
 */
final class HomeSeo
{
    /**
     * @param  list<array<string, mixed>>  $cards  the product cards the home page shows, in the order it shows them
     */
    public static function fallback(array $cards): string
    {
        $e = fn (?string $value): string => e((string) $value);
        $brand = Seo::brand();
        $html = '<h1>'.$brand.': online shopping in Uganda</h1>'
            .'<p>'.$brand.' is an online marketplace for Uganda. Independent shops and verified suppliers list their products, and brokers promote them under their own shops. Prices are in Uganda shillings (UGX).</p>'
            .'<p>Add what you want to your cart and check out once. Pay with MTN Mobile Money, Airtel Money or Visa and Mastercard. The shop that sells an item delivers it, and you can follow your order from My Orders. When you cannot find something, post a Product Request and shops send you offers to compare.</p>';

        $categories = '';

        foreach (Catalog::categories() as $category) {
            if ((CategorySeo::counts()[$category['id']] ?? 0) > 0) {
                $categories .= '<li><a href="'.$e(Seo::url(CategorySeo::path($category['id']))).'">'.$e($category['name']).'</a></li>';
            }
        }

        if ($categories !== '') {
            $html .= '<h2>Shop by category</h2><ul>'.$categories.'</ul>';
        }

        $seen = [];
        $products = '';

        foreach ($cards as $card) {
            $id = (int) ($card['id'] ?? 0);

            if ($id === 0 || isset($seen[$id]) || ! isset($card['url'], $card['name'])) {
                continue;
            }

            $seen[$id] = true;
            $products .= '<li><a href="'.$e(Seo::url((string) $card['url'])).'">'.$e((string) $card['name']).'</a> · UGX '.number_format((float) ($card['price'] ?? 0)).'</li>';

            if (count($seen) >= 12) {
                break;
            }
        }

        if ($products !== '') {
            $html .= '<h2>Products on '.$brand.'</h2><ul>'.$products.'</ul>';
        }

        return $html.'<p><a href="'.$e(Seo::url('/products')).'">All products</a> · <a href="'.$e(Seo::url('/categories')).'">All categories</a> · <a href="'.$e(Seo::url('/suppliers')).'">Shops and suppliers</a> · <a href="'.$e(Seo::url('/help')).'">Help Centre</a></p>';
    }
}
