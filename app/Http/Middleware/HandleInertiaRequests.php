<?php

namespace App\Http\Middleware;

use App\Models\CartItem;
use App\Models\WishlistItem;
use App\Services\CartService;
use App\Support\Catalog;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'cartCount' => $user !== null
                ? (int) CartItem::query()->where('user_id', $user->id)->sum('quantity')
                : array_sum(array_column(app(CartService::class)->guestLines($request->session()), 'quantity')),
            // The bell's unread marker; the messages themselves load when it opens.
            'unreadNotifications' => $user !== null ? $user->unreadNotifications()->count() : 0,
            'wishlistCount' => $user !== null
                ? WishlistItem::query()->where('user_id', $user->id)->count()
                : 0,
            // The category list for the header's Categories menu (from config, no query).
            'categoryMenu' => fn (): array => array_map(
                fn (array $category): array => ['id' => $category['id'], 'name' => $category['name'], 'subcategories' => $category['subcategories']],
                Catalog::categories(),
            ),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'workspaceContext' => fn (): ?array => $user === null ? null : [
                'shop' => $user->sellerProfile === null ? null : [
                    'id' => $user->sellerProfile->id,
                    'name' => $user->sellerProfile->business_name,
                    'ownerId' => $user->id,
                ],
                'canSell' => $user->canSell(),
                'canBroker' => $user->canBroker(),
            ],
        ];
    }
}
