<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OperationsModerationController extends Controller
{
    public function index(): Response
    {
        $products = Product::query()
            ->with(['seller:id,name,email', 'images'])
            ->whereNull('archived_at')
            ->where('status', ProductStatus::PendingReview)
            ->oldest()
            ->get();

        return Inertia::render('admin/operations/moderation', [
            'products' => $products->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'description' => $product->description,
                'price' => $product->price,
                'sellerName' => $product->seller->name,
                'sellerEmail' => $product->seller->email,
                'images' => $product->images->map(fn ($image): string => $image->thumbnailUrl())->all(),
                'createdAt' => $product->created_at?->toDateString(),
            ])->values(),
        ]);
    }

    public function approve(Request $request, Product $product): RedirectResponse
    {
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        return $this->review(
            $product,
            $reviewer,
            ProductStatus::Approved,
            null,
            $request->routeIs('admin.operations.dashboard.products.*'),
        );
    }

    public function reject(Request $request, Product $product): RedirectResponse
    {
        $validated = $request->validate([
            'note' => ['required', 'string', 'max:1000'],
        ]);
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        return $this->review(
            $product,
            $reviewer,
            ProductStatus::Rejected,
            $validated['note'],
            $request->routeIs('admin.operations.dashboard.products.*'),
        );
    }

    private function review(
        Product $product,
        User $reviewer,
        ProductStatus $status,
        ?string $note,
        bool $fromDashboard,
    ): RedirectResponse {
        $reviewed = DB::transaction(function () use ($product, $reviewer, $status, $note): bool {
            $pendingProduct = Product::query()
                ->whereKey($product->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($pendingProduct->status !== ProductStatus::PendingReview) {
                return false;
            }

            $pendingProduct->status = $status;
            $pendingProduct->moderation_note = $note;
            $pendingProduct->reviewed_by = $reviewer->id;
            $pendingProduct->reviewed_at = now();
            $pendingProduct->save();

            return true;
        });

        if (! $reviewed) {
            throw ValidationException::withMessages([
                'product' => 'This product has already been reviewed.',
            ]);
        }

        return $fromDashboard
            ? to_route('admin.operations.dashboard', ['section' => 'catalog'])
            : to_route('admin.operations.moderation.index');
    }
}
