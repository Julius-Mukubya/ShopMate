import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    Download,
    Home,
    LayoutGrid,
    LogOut,
    ShoppingCart,
    Store,
    UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import {
    useAccount,
    useAccountLinks,
    useInstallOffer,
} from '@/components/navigation/account-links';
import { CountBadge } from '@/components/navigation/mobile-header';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';

const itemClass = (active: boolean) =>
    `relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:bg-page ${active ? 'font-semibold text-brand' : 'text-muted-ink'}`;

function Item({
    href,
    label,
    icon: Icon,
    active,
    badge = 0,
}: {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
    badge?: number;
}) {
    return (
        <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className={itemClass(active)}
        >
            <span className="relative px-3">
                <Icon aria-hidden="true" className="h-5.5 w-5.5" />
                <span className="absolute -top-2 right-0">
                    <CountBadge count={badge} />
                </span>
            </span>
            {label}
        </Link>
    );
}

/** Phones only. "My Aire" opens a sheet with everything account related. */
export default function MobileBottomNavigation() {
    const path = usePage().url.split(/[?#]/)[0];
    const { user, cartCount, canOrder } = useAccount();
    const { main, more } = useAccountLinks();
    const { mode: installMode, install } = useInstallOffer();
    const [open, setOpen] = useState(false);
    const inAccount = ['/settings', '/orders', '/wishlist'].some((prefix) =>
        path.startsWith(prefix),
    );

    return (
        <>
            <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
            >
                <Item href="/" label="Home" icon={Home} active={path === '/'} />
                <Item
                    href="/categories"
                    label="Categories"
                    icon={LayoutGrid}
                    active={path.startsWith('/categor')}
                />
                <Item
                    href="/suppliers"
                    label="Shops"
                    icon={Store}
                    active={path.startsWith('/suppliers')}
                />
                {canOrder && (
                    <Item
                        href="/cart"
                        label="Cart"
                        icon={ShoppingCart}
                        active={path.startsWith('/cart')}
                        badge={cartCount}
                    />
                )}
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-haspopup="dialog"
                    className={itemClass(inAccount || open)}
                >
                    <span className="px-3">
                        <UserRound aria-hidden="true" className="h-5.5 w-5.5" />
                    </span>
                    My Aire
                </button>
            </nav>
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink"
                >
                    <SheetTitle className="text-ink">
                        {user ? user.name : 'Your account'}
                    </SheetTitle>
                    <SheetDescription className="truncate text-muted-ink">
                        {user
                            ? user.email
                            : 'Sign in at checkout or to see your orders.'}
                    </SheetDescription>
                    {!user && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <Link
                                href="/login"
                                className="flex min-h-11 items-center justify-center rounded-lg bg-brand text-sm font-semibold text-white"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/register"
                                className="flex min-h-11 items-center justify-center rounded-lg border border-line text-sm font-semibold"
                            >
                                Create account
                            </Link>
                        </div>
                    )}
                    <ul className="mt-3 divide-y divide-line">
                        {[...main, ...more].map(
                            ({ label, href, icon: Icon }) => (
                                <li key={label}>
                                    <Link
                                        href={href}
                                        onClick={() => setOpen(false)}
                                        className="flex min-h-12 items-center gap-3 text-sm active:bg-page"
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-5 w-5 text-brand"
                                        />
                                        <span className="flex-1">{label}</span>
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="h-4 w-4 text-muted-ink"
                                        />
                                    </Link>
                                </li>
                            ),
                        )}
                        {installMode === 'prompt' && (
                            <li>
                                <button
                                    type="button"
                                    onClick={install}
                                    className="flex min-h-12 w-full items-center gap-3 text-sm active:bg-page"
                                >
                                    <Download
                                        aria-hidden="true"
                                        className="h-5 w-5 text-brand"
                                    />
                                    Install Aire app
                                </button>
                            </li>
                        )}
                        {user && (
                            <li>
                                <Link
                                    href="/logout"
                                    method="post"
                                    as="button"
                                    className="flex min-h-12 w-full items-center gap-3 text-sm text-danger active:bg-page"
                                >
                                    <LogOut
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                    Log out
                                </Link>
                            </li>
                        )}
                    </ul>
                </SheetContent>
            </Sheet>
        </>
    );
}
