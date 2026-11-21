<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Support\FeaturedProducts;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(Request $request): Response
    {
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

        $dbProducts = Product::query()
            ->with('seller:id,name')
            ->where('status', ProductStatus::Approved)
            ->latest()
            ->get()
            ->map(fn (Product $product): array => [
                'slug' => $product->slug ?? Str::slug($product->name).'-'.$product->id,
                'name' => $product->name,
                'category' => $categoryNames[$product->category] ?? ucfirst($product->category),
                'seller' => $product->seller->name,
                'sellerType' => 'Supplier',
                'price' => (float) $product->price,
                'rating' => 5.0,
                'reviews' => $product->reviews()->count(),
                'image' => 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&h=600&fit=crop',
                'description' => $product->description ?? 'Approved marketplace listing.',
            ]);

        $dbSlugs = $dbProducts->pluck('slug')->all();
        $fallbackFeatured = array_values(array_filter(
            FeaturedProducts::all(),
            static fn (array $item): bool => ! in_array($item['slug'], $dbSlugs, true),
        ));

        $products = array_merge($dbProducts->all(), $fallbackFeatured);
        $search = $request->query('search');
        $search = is_string($search) ? Str::lower(Str::ascii(trim($search))) : '';
        $category = $request->query('category');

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

        $user = $request->user();
        $customerOrders = $user instanceof User && $user->role === UserRole::Customer
            ? Order::query()
                ->with(['product:id,name', 'seller:id,name', 'broker:id,name'])
                ->where('buyer_id', $user->id)
                ->latest()
                ->get()
                ->map(fn (Order $order): array => [
                    'id' => $order->id,
                    'orderNumber' => $order->order_number,
                    'productName' => $order->product->name,
                    'sellerName' => $order->seller->name,
                    'brokerName' => $order->broker?->name,
                    'quantity' => $order->quantity,
                    'grossAmount' => $order->gross_amount,
                    'currency' => $order->currency,
                    'status' => $order->status->value,
                    'paymentStatus' => $order->payment_status->value,
                    'createdAt' => $order->created_at?->toDateString(),
                ])
                ->values()
                ->all()
            : [];

        return Inertia::render('home', [
            'products' => $products,
            'searchQuery' => is_string($request->query('search')) ? $request->query('search') : '',
            'customerOrders' => $customerOrders,
        ]);
    }
}
