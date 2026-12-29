<?php

namespace App\Http\Middleware;

use App\Models\Announcement;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use App\Seo\Seo;
use App\Services\AnnouncementService;
use App\Services\CartService;
use App\Support\Catalog;
use App\Support\Workspace;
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
            'name' => config('seo.brand'),
            'auth' => [
                'user' => $user,
            ],
            // Only customers (and visitors who are not signed in) shop; the cart and buy buttons follow this.
            'canOrder' => $user === null || $user->canPlaceOrders(),
            // Where "My orders" leads: the shopper's list, or the orders of a supplier's or broker's own business.
            'ordersHref' => match (true) {
                $user === null, $user->canPlaceOrders() => '/orders',
                $user->canSell() => route('seller.centre.orders', absolute: false),
                $user->canBroker() => '/broker/dashboard?section=orders',
                default => null,
            },
            'cartCount' => $user !== null
                ? (int) CartItem::query()->where('user_id', $user->id)->sum('quantity')
                : array_sum(array_column(app(CartService::class)->guestLines($request->session()), 'quantity')),
            // The bell's unread marker; the messages themselves load when it opens.
            'workspace' => Workspace::current($request, $user),
            // Persistent cards: announcements for this role that the person has not opened yet.
            'announcements' => $user !== null ? $this->announcementCards($user) : ['unread' => 0, 'cards' => []],
            'unreadNotifications' => $user !== null ? $user->unreadNotifications()->count() : 0,
            // The tag on "My orders" in the shopper's own sidebar.
            'ordersCount' => fn (): int => $user !== null && $user->canPlaceOrders() ? Order::query()->where('buyer_id', $user->id)->count() : 0,
            'wishlistCount' => $user !== null
                ? WishlistItem::query()->where('user_id', $user->id)->count()
                : 0,
            // The category list for the header's Categories menu (from config, no query).
            'categoryMenu' => fn (): array => array_map(
                fn (array $category): array => ['id' => $category['id'], 'name' => $category['name'], 'subcategories' => $category['subcategories']],
                Catalog::categories(),
            ),
            // What the page says about itself, so the tab title follows the visitor between pages.
            'seo' => fn (): array => app(Seo::class)->forClient(),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /** @return array{unread: int, cards: array<int, array{id: int, title: string, excerpt: string, linkUrl: string|null, linkLabel: string}>} */
    private function announcementCards(User $user): array
    {
        $service = app(AnnouncementService::class);

        return [
            'unread' => $service->unviewedFor($user)->count(),
            'cards' => $service->unviewedFor($user)->latest('starts_at')->latest('id')->limit(2)->get()
                ->map(fn (Announcement $a): array => [
                    'id' => $a->id,
                    'title' => $a->title,
                    'excerpt' => mb_substr($a->body, 0, 160),
                    'linkUrl' => $a->link_url,
                    'linkLabel' => $a->link_label ?: 'Learn more',
                ])->values()->all(),
        ];
    }
}
