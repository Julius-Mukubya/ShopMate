<?php

namespace App\Http\Controllers\Seller;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function dashboard(Request $request): Response
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return Inertia::render('seller/dashboard', [
            'sellerName' => $seller->name,
            'sellerEmail' => $seller->email,
            'initialView' => $request->query('view') === 'products' ? 'Products' : 'Overview',
            'products' => $this->productRows($seller),
        ]);
    }

    public function index(Request $request): Response
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return Inertia::render('seller/products', [
            'products' => $this->productRows($seller),
        ]);
    }

    public function store(StoreProductRequest $request): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $seller->products()->create([
            ...$request->validated(),
            'status' => ProductStatus::PendingReview,
        ]);

        return $request->routeIs('seller.dashboard.products.store')
            ? to_route('seller.dashboard', ['view' => 'products'])
            : to_route('seller.products.index');
    }

    /**
     * @return list<array{id: int, name: string, description: string|null, price: string, status: string, moderationNote: string|null, createdAt: string|null}>
     */
    private function productRows(User $seller): array
    {
        return array_values($seller->products()
            ->latest()
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'description' => $product->description,
                'price' => $product->price,
                'status' => $product->status->value,
                'moderationNote' => $product->moderation_note,
                'createdAt' => $product->created_at?->toDateString(),
            ])
            ->all());
    }
}
