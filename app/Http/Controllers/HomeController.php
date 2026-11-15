<?php

namespace App\Http\Controllers;

use App\Support\FeaturedProducts;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $products = FeaturedProducts::all();
        $search = $request->query('search');
        $search = is_string($search) ? Str::lower(Str::ascii(trim($search))) : '';
        $category = $request->query('category');
        $categoryNames = [
            'skincare' => 'Beauty & care',
            'home-living' => 'Home & living',
            'gadget' => 'Electronics',
            'groceries' => 'Groceries',
            'baby-kids' => 'Baby & kids',
            'hobbies' => 'Hobbies',
            'pet-supplies' => 'Pet supplies',
            'fashion' => 'Fashion',
        ];

        if (is_string($category)) {
            $categoryName = $categoryNames[$category] ?? null;
            $products = array_values(array_filter(
                $products,
                static fn (array $product): bool => $categoryName !== null && $product['category'] === $categoryName,
            ));
        }

        if ($search !== '') {
            $products = array_values(array_filter($products, static function (array $product) use ($search): bool {
                $searchable = Str::lower(Str::ascii(implode(' ', [
                    $product['name'],
                    $product['category'],
                    $product['seller'],
                ])));

                return str_contains($searchable, $search);
            }));
        }

        return Inertia::render('home', [
            'products' => $products,
            'searchQuery' => is_string($request->query('search')) ? $request->query('search') : '',
        ]);
    }
}
