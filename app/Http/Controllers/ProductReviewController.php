<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\User;
use App\Services\ReviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ProductReviewController extends Controller
{
    public function store(Request $request, Product $product, ReviewService $review): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $product->isPublished(), 403);

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $review->submit($user, $product, (int) $validated['rating'], $validated['comment'] ?? null);

        return back()->with('success', 'Review submitted.');
    }
}
