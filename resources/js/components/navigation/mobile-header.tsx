import { Link } from '@inertiajs/react';
import Logo from '@/components/brand/logo';
import { ShoppingCart } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useAccount } from '@/components/navigation/account-links';
import {
    MobileSearchBar,
    SearchTrigger,
} from '@/components/navigation/mobile-search';
import NotificationsButton from '@/components/navigation/notifications-button';
import { openMiniCart, useMiniCart } from '@/hooks/use-mini-cart';

export function CountBadge({ count }: { count: number }) {
    return count > 0 ? (
        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {count > 99 ? '99+' : count}
        </span>
    ) : null;
}

/** Phones only: logo, then search, notifications and cart. */
export default function MobileHeader({
    searchQuery,
}: {
    searchQuery?: string;
}) {
    const { cartCount, canOrder } = useAccount();
    const cartOpen = useMiniCart();
    const [searching, setSearching] = useState(false);
    const closeSearch = useCallback(() => setSearching(false), []);

    return (
        <>
            <header
                className={`sticky top-0 ${searching ? 'z-50' : 'z-40'} flex h-14 items-center justify-between border-b border-line bg-white pr-1.5 pl-3.5 md:hidden`}
            >
                {searching ? (
                    <MobileSearchBar
                        defaultValue={searchQuery}
                        onClose={closeSearch}
                    />
                ) : (
                    <>
                        <Link
                            href="/"
                            className="flex min-h-11 items-center gap-2"
                        >
                            <Logo variant="wordmark" height={30} />
                        </Link>
                        <div className="flex items-center">
                            <SearchTrigger onOpen={() => setSearching(true)} />
                            <NotificationsButton />
                            {canOrder && (
                                <button
                                    type="button"
                                    data-cart-trigger
                                    aria-haspopup="dialog"
                                    aria-controls="mini-cart"
                                    aria-expanded={cartOpen}
                                    onClick={(event) =>
                                        openMiniCart(event.currentTarget)
                                    }
                                    aria-label={`Cart, ${cartCount} items`}
                                    className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-page"
                                >
                                    <ShoppingCart
                                        aria-hidden="true"
                                        className="h-5.5 w-5.5"
                                    />
                                    <CountBadge count={cartCount} />
                                </button>
                            )}
                        </div>
                    </>
                )}
            </header>
        </>
    );
}
