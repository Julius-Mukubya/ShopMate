import { Link, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    Download,
    LayoutGrid,
    LogOut,
    ShoppingCart,
} from 'lucide-react';
import {
    useAccount,
    useAccountLinks,
    useInstallApp,
} from '@/components/navigation/account-links';
import LocationSelector from '@/components/navigation/location-selector';
import MarketplaceSearch from '@/components/navigation/marketplace-search';
import { CountBadge } from '@/components/navigation/mobile-header';
import NotificationsButton from '@/components/navigation/notifications-button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useInitials } from '@/hooks/use-initials';
import { openMiniCart, useMiniCart } from '@/hooks/use-mini-cart';

const secondary = [
    { label: 'All products', href: '/products' },
    { label: 'New arrivals', href: '/#new-arrivals' },
    { label: 'Discover shops', href: '/suppliers' },
    { label: 'Request a product', href: '/requests' },
];

function AccountMenu() {
    const { user } = useAccount();
    const { main, more } = useAccountLinks();
    const initials = useInitials();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Account menu"
                    className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-ink hover:bg-page"
                >
                    <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-brand-soft text-xs font-semibold text-brand-hover">
                            {user ? initials(user.name) : '?'}
                        </AvatarFallback>
                    </Avatar>
                    <span className="hidden lg:block">
                        {user ? 'Account' : 'Sign in'}
                    </span>
                    <ChevronDown
                        aria-hidden="true"
                        className="h-4 w-4 text-muted-ink"
                    />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-white">
                {user ? (
                    <DropdownMenuLabel className="font-normal">
                        <p className="truncate text-sm font-semibold">
                            {user.name}
                        </p>
                        <p className="truncate text-xs text-muted-ink">
                            {user.email}
                        </p>
                    </DropdownMenuLabel>
                ) : (
                    <>
                        <DropdownMenuItem asChild>
                            <Link
                                href="/login"
                                className="w-full font-semibold"
                            >
                                Sign in
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link href="/register" className="w-full">
                                Create an account
                            </Link>
                        </DropdownMenuItem>
                    </>
                )}
                {[main, more].map(
                    (group, index) =>
                        group.length > 0 && (
                            <div key={index}>
                                <DropdownMenuSeparator />
                                {group.map(({ label, href, icon: Icon }) => (
                                    <DropdownMenuItem key={label} asChild>
                                        <Link
                                            href={href}
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <Icon className="h-4 w-4" />
                                            {label}
                                        </Link>
                                    </DropdownMenuItem>
                                ))}
                            </div>
                        ),
                )}
                {user && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="flex w-full cursor-pointer items-center gap-2 text-danger"
                            >
                                <LogOut className="h-4 w-4" />
                                Log out
                            </Link>
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** Tablets and larger. */
export default function DesktopHeader({
    searchQuery,
}: {
    searchQuery?: string;
}) {
    const { cartCount, sellHref } = useAccount();
    const cartOpen = useMiniCart();
    const install = useInstallApp();
    const path = usePage().url.split(/[?#]/)[0];
    const isCartPage = path.replace(/\/+$/, '') === '/cart';

    return (
        <header className="sticky top-0 z-40 hidden border-b border-line bg-white md:block">
            <div className="mx-auto flex h-17 max-w-[1440px] items-center gap-3 px-6 lg:gap-6 lg:px-8">
                <Link href="/" className="flex shrink-0 items-center gap-2">
                    <img src="/images/logo.svg" alt="" width={36} height={36} />
                    <span className="text-xl font-bold tracking-tight text-ink">
                        ShopMate
                    </span>
                </Link>
                <div className="min-w-0 flex-1">
                    <MarketplaceSearch
                        defaultValue={searchQuery}
                        placeholder="Search products and shops"
                        withButton
                    />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <div className="hidden lg:block">
                        <LocationSelector variant="compact" />
                    </div>
                    <NotificationsButton />
                    <button
                        type="button"
                        data-cart-trigger
                        aria-haspopup="dialog"
                        aria-controls="mini-cart"
                        aria-expanded={cartOpen}
                        onClick={(event) => openMiniCart(event.currentTarget)}
                        aria-label={`Cart, ${cartCount} items`}
                        className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-page"
                    >
                        <ShoppingCart
                            aria-hidden="true"
                            className="h-5.5 w-5.5"
                        />
                        <CountBadge count={cartCount} />
                    </button>
                    <AccountMenu />
                </div>
            </div>
            <div className="border-t border-line">
                <nav
                    aria-label="Shopping"
                    className="mx-auto flex h-11 max-w-[1440px] items-center gap-1 px-4 text-sm font-medium lg:px-6"
                >
                    {!isCartPage && (
                        <Link
                            href="/categories"
                            className="flex h-9 items-center gap-2 rounded-lg px-2.5 font-semibold text-brand hover:bg-brand-light"
                        >
                            <LayoutGrid
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            Categories
                        </Link>
                    )}
                    {secondary.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={
                                path === item.href ? 'page' : undefined
                            }
                            className="flex h-9 items-center rounded-lg px-2.5 text-ink hover:bg-page aria-[current=page]:text-brand"
                        >
                            {item.label}
                        </Link>
                    ))}
                    <div className="ml-auto flex items-center gap-1">
                        {install && (
                            <button
                                type="button"
                                onClick={install}
                                className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-muted-ink hover:bg-page"
                            >
                                <Download
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Install app
                            </button>
                        )}
                        {!isCartPage && (
                            <>
                                <Link
                                    href="/help"
                                    className="hidden h-9 items-center rounded-lg px-2.5 text-muted-ink hover:bg-page lg:flex"
                                >
                                    Help
                                </Link>
                                <Link
                                    href={sellHref}
                                    className="flex h-9 items-center rounded-lg px-2.5 text-muted-ink hover:bg-page"
                                >
                                    Sell on ShopMate
                                </Link>
                            </>
                        )}
                    </div>
                </nav>
            </div>
        </header>
    );
}
