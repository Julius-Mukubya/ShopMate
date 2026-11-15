<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function superadmin(Request $request): Response
    {
        return $this->render($request, 'Superadmin');
    }

    public function operations(Request $request): Response
    {
        return $this->render($request, 'Operations');
    }

    public function support(Request $request): Response
    {
        return $this->render($request, 'Support');
    }

    public function finance(Request $request): Response
    {
        return $this->render($request, 'Finance');
    }

    private function render(Request $request, string $workspace): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $moderationProducts = in_array($workspace, ['Superadmin', 'Operations'], true)
            ? Product::query()
                ->with('seller:id,name,email')
                ->where('status', ProductStatus::PendingReview)
                ->oldest()
                ->get()
                ->map(fn (Product $product): array => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'description' => $product->description,
                    'price' => $product->price,
                    'sellerName' => $product->seller->name,
                    'sellerEmail' => $product->seller->email,
                    'createdAt' => $product->created_at?->toDateString(),
                ])
                ->values()
            : collect();

        return Inertia::render('admin/dashboard', [
            'workspace' => $workspace,
            'actorName' => $user->name,
            'initialSection' => $request->query('section') === 'catalog'
                ? 'Catalog & Moderation'
                : 'Overview',
            'moderationProducts' => $moderationProducts,
        ]);
    }
}
