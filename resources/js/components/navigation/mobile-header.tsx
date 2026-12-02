import { Link } from '@inertiajs/react';
import { ShoppingCart } from 'lucide-react';
import { useAccount } from '@/components/navigation/account-links';
import LocationSelector from '@/components/navigation/location-selector';
import MarketplaceSearch from '@/components/navigation/marketplace-search';
import NotificationsButton from '@/components/navigation/notifications-button';
import { openMiniCart, useMiniCart } from '@/hooks/use-mini-cart';

export function CountBadge({ count }: { count: number }) {
    return count > 0 ? (
        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {count > 99 ? '99+' : count}
        </span>
    ) : null;
}

/**
 * Phones only. The logo row scrolls away; the search bar stays, so the sticky
 * part is short. These are siblings so the search can stick to the page.
 */
export default function MobileHeader({
    searchQuery,
    showLocation = false,
}: {
    searchQuery?: string;
    showLocation?: boolean;
}) {
    const { cartCount } = useAccount();
    const cartOpen = useMiniCart();

    return (
        <>
            <header className="flex h-14 items-center justify-between bg-white pr-1.5 pl-3.5 md:hidden">
                <Link href="/" className="flex min-h-11 items-center gap-2">
                    <img src="/images/logo.svg" alt="" width={30} height={30} />
                    <span className="text-lg font-bold tracking-tight text-ink">
                        ShopMate
                    </span>
                </Link>
                <div className="flex items-center">
                    <NotificationsButton />
                    <button
                        type="button"
                        data-cart-trigger
                        aria-haspopup="dialog"
                        aria-controls="mini-cart"
                        aria-expanded={cartOpen}
                        onClick={(event) => openMiniCart(event.currentTarget)}
                        aria-label={`Cart, ${cartCount} items`}
                        className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-page"
                    >
                        <ShoppingCart
                            aria-hidden="true"
                            className="h-5.5 w-5.5"
                        />
                        <CountBadge count={cartCount} />
                    </button>
                </div>
            </header>
            <div className="sticky top-0 z-40 border-b border-line bg-white px-3.5 pt-1 pb-2 md:hidden">
                <MarketplaceSearch defaultValue={searchQuery} />
            </div>
            {showLocation && (
                <div className="bg-white px-3.5 md:hidden">
                    <LocationSelector variant="row" />
                </div>
            )}
        </>
    );
}
