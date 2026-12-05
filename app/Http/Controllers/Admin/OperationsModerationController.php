<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\User;
use App\Services\CatalogModerationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OperationsModerationController extends Controller
{
    public function index(): Response
    {
        $products = Product::query()
            ->with(['seller:id,name,email,role,can_sell,suspended_at', 'images'])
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
            'campaigns' => Campaign::query()
                ->with(['seller:id,name,email,role,can_sell,suspended_at', 'products' => fn ($query) => $query->with('primaryImage')])
                ->where('status', ProductStatus::PendingReview)
                ->whereDate('ends_on', '>=', today())
                ->oldest()
                ->get()
                ->map(fn (Campaign $campaign): array => [
                    'id' => $campaign->id,
                    'title' => $campaign->title,
                    'occasion' => $campaign->occasionLabel(),
                    'description' => $campaign->description,
                    'startsOn' => $campaign->starts_on->toDateString(),
                    'endsOn' => $campaign->ends_on->toDateString(),
                    'sellerName' => $campaign->seller->name,
                    'sellerEmail' => $campaign->seller->email,
                    'products' => $campaign->products->map(fn (Product $product): array => [
                        'id' => $product->id,
                        'name' => $product->name,
                        'price' => (float) $product->price,
                        'compareAtPrice' => $product->discountPercent() !== null ? (float) $product->compare_at_price : null,
                        'image' => $product->primaryImage?->thumbnailUrl(),
                        'published' => $product->status === ProductStatus::Approved && $product->archived_at === null,
                    ])->values(),
                ])->values(),
        ]);
    }

    public function approveCampaign(Request $request, Campaign $campaign): RedirectResponse
    {
        return $this->reviewCampaign($request, $campaign, ProductStatus::Approved, null);
    }

    public function rejectCampaign(Request $request, Campaign $campaign): RedirectResponse
    {
        $validated = $request->validate(['note' => ['required', 'string', 'max:1000']]);

        return $this->reviewCampaign($request, $campaign, ProductStatus::Rejected, $validated['note']);
    }

    private function reviewCampaign(Request $request, Campaign $campaign, ProductStatus $status, ?string $note): RedirectResponse
    {
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        app(CatalogModerationService::class)->reviewCampaign($campaign, $reviewer, $status, $note);

        return to_route('admin.operations.moderation.index');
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
        app(CatalogModerationService::class)->reviewProduct($product, $reviewer, $status, $note);

        return $fromDashboard
            ? to_route('admin.operations.dashboard', ['section' => 'catalog'])
            : to_route('admin.operations.moderation.index');
    }
}
