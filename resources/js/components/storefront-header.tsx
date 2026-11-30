import { Link, useForm, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ClipboardList,
    Download,
    Heart,
    LayoutDashboard,
    LogOut,
    LocateFixed,
    Palette,
    Settings,
    Shield,
    ShoppingBag,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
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
import type { User } from '@/types';

type Props = {
    searchQuery?: string;
};

function SearchForm({
    searchQuery = '',
    mobile = false,
}: Props & { mobile?: boolean }) {
    return (
        <form
            action="/products"
            method="get"
            role="search"
            className={`relative ${mobile ? 'pb-3 md:hidden' : 'hidden max-w-2xl flex-1 md:block'}`}
        >
            <input
                type="search"
                name="search"
                defaultValue={searchQuery}
                placeholder="Search products or shops"
                aria-label="Search products"
                className="w-full rounded-lg border border-gray-300 py-2 pr-4 pl-10 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
            <button
                type="submit"
                className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400"
                aria-label="Submit search"
            >
                <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                </svg>
            </button>
        </form>
    );
}

export default function StorefrontHeader({ searchQuery = '' }: Props) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { auth, cartCount = 0 } = usePage<{
        auth?: {
            user?:
                | (User & { role?: string; shipping_city?: string | null })
                | null;
        };
        cartCount?: number;
    }>().props;
    const user = auth?.user ?? null;
    const getInitials = useInitials();
    const isCustomer = user?.role === 'customer';

    const [savedLocation, setSavedLocation] = useState<string>(
        user?.shipping_city ?? '',
    );
    const [installPrompt, setInstallPrompt] = useState<{
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    } | null>(null);
    const [locationModalOpen, setLocationModalOpen] = useState(false);
    const [detectingLocation, setDetectingLocation] = useState(false);
    const [locationError, setLocationError] = useState('');
    const locationForm = useForm({
        shipping_city: user?.shipping_city ?? '',
    });

    useEffect(() => {
        if (user?.shipping_city) {
            setSavedLocation(user.shipping_city);
            locationForm.setData('shipping_city', user.shipping_city);
            return;
        }
        if (typeof window !== 'undefined') {
            const stored = window.localStorage.getItem('shopmate_location');
            if (stored) {
                setSavedLocation(stored);
                locationForm.setData('shipping_city', stored);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.shipping_city]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onBeforeInstallPrompt = (event: Event) => {
            event.preventDefault();
            setInstallPrompt(
                event as unknown as {
                    prompt: () => Promise<void>;
                    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
                },
            );
        };
        const onAppInstalled = () => setInstallPrompt(null);

        window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
        window.addEventListener('appinstalled', onAppInstalled);

        return () => {
            window.removeEventListener(
                'beforeinstallprompt',
                onBeforeInstallPrompt,
            );
            window.removeEventListener('appinstalled', onAppInstalled);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!installPrompt) return;
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            setInstallPrompt(null);
        }
    };

    const persistLocation = (city: string) => {
        const trimmed = city.trim();
        if (!trimmed) return;
        setSavedLocation(trimmed);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem('shopmate_location', trimmed);
        }
        if (user) {
            locationForm.transform(() => ({ shipping_city: trimmed }));
            locationForm.patch('/location', {
                preserveScroll: true,
                onSuccess: () => setLocationModalOpen(false),
            });
        } else {
            setLocationModalOpen(false);
        }
    };

    const detectBrowserLocation = () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setLocationError('Geolocation is not supported by your browser.');
            return;
        }
        setLocationError('');
        setDetectingLocation(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`,
                    );
                    const data = await res.json();
                    const addr = data?.address ?? {};
                    const city =
                        addr.city ||
                        addr.town ||
                        addr.municipality ||
                        addr.suburb ||
                        addr.county ||
                        addr.state ||
                        `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`;
                    locationForm.setData('shipping_city', city);
                    persistLocation(city);
                } catch {
                    setLocationError(
                        'Could not resolve your city name. Please enter it manually.',
                    );
                } finally {
                    setDetectingLocation(false);
                }
            },
            () => {
                setDetectingLocation(false);
                setLocationError(
                    'Location permission denied. Please enter your city manually.',
                );
            },
            { timeout: 10000 },
        );
    };

    const submitLocationForm = (event: FormEvent) => {
        event.preventDefault();
        persistLocation(locationForm.data.shipping_city);
    };

    const displayLocation = savedLocation || 'Set location';

    return (
        <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
            <div className="border-b border-gray-200 bg-gray-100 py-2 text-gray-700">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <nav
                        aria-label="Store navigation"
                        className="flex items-center gap-4 overflow-x-auto text-xs sm:gap-6 sm:text-sm"
                    >
                        <Link
                            href="/products"
                            className="whitespace-nowrap transition-colors hover:text-black"
                        >
                            All Products
                        </Link>
                        <Link
                            href="/category"
                            className="whitespace-nowrap transition-colors hover:text-black"
                        >
                            Categories
                        </Link>
                        <Link
                            href="/suppliers"
                            className="whitespace-nowrap transition-colors hover:text-black"
                        >
                            Become a Broker
                        </Link>
                        <Link
                            href="/requests"
                            className="whitespace-nowrap transition-colors hover:text-black"
                        >
                            Product Requests
                        </Link>
                    </nav>
                    <div className="ml-4 hidden shrink-0 items-center gap-4 text-sm md:flex">
                        <Link
                            href="/help"
                            className="transition-colors hover:text-black"
                        >
                            Help Center
                        </Link>
                        <Link
                            href="/seller/dashboard"
                            className="transition-colors hover:text-black"
                        >
                            Sell on ShopMate
                        </Link>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-14 items-center justify-between gap-3 sm:h-16 sm:gap-4">
                    <Link href="/" className="flex shrink-0 items-center gap-2">
                        <img
                            src="/images/logo.svg"
                            alt=""
                            className="h-8 w-8"
                        />
                        <span className="text-lg font-bold text-gray-900 sm:text-xl">
                            ShopMate
                        </span>
                    </Link>

                    <SearchForm searchQuery={searchQuery} />

                    <div className="flex items-center gap-1 sm:gap-2">
                        {installPrompt && (
                            <button
                                type="button"
                                onClick={handleInstallClick}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition-colors hover:bg-gray-100"
                                title="Install ShopMate App"
                            >
                                <Download className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">
                                    Install App
                                </span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setLocationModalOpen(true)}
                            className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 lg:flex"
                        >
                            <svg
                                className="h-4 w-4 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                                />
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                                />
                            </svg>
                            <span className="max-w-[120px] truncate">
                                {displayLocation}
                            </span>
                        </button>

                        <button
                            type="button"
                            className="relative rounded-full p-2 transition-colors hover:bg-gray-100"
                            aria-label="Notifications (coming soon)"
                            title="Notifications coming soon"
                        >
                            <svg
                                className="h-6 w-6 text-gray-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                />
                            </svg>
                            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500" />
                        </button>

                        <Link
                            href={user ? '/cart' : '/login'}
                            className="relative rounded-full p-2 transition-colors hover:bg-gray-100"
                            aria-label={
                                user
                                    ? 'Open shopping cart'
                                    : 'Sign in to access your cart'
                            }
                        >
                            <svg
                                className="h-6 w-6 text-gray-600"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                                />
                            </svg>
                            {user && cartCount > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                                    {cartCount}
                                </span>
                            )}
                        </Link>

                        <div className="mx-1 hidden h-6 w-px bg-gray-300 sm:block" />
                        {user ? (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        aria-label="Open account menu"
                                        className="flex items-center gap-1.5 rounded-full p-1 pr-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none"
                                    >
                                        <Avatar className="h-8 w-8">
                                            <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                                                {getInitials(user.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <ChevronDown className="hidden h-4 w-4 text-gray-500 sm:block" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="end"
                                    className="w-56"
                                >
                                    <DropdownMenuLabel className="font-normal">
                                        <div className="flex flex-col space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="truncate text-sm font-semibold text-gray-900">
                                                    {user.name}
                                                </p>
                                                {user.role && (
                                                    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 capitalize">
                                                        {user.role}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="truncate text-xs text-gray-500">
                                                {user.email}
                                            </p>
                                        </div>
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {!isCustomer && (
                                        <DropdownMenuItem asChild>
                                            <Link
                                                href="/dashboard"
                                                className="flex w-full cursor-pointer items-center gap-2"
                                            >
                                                <LayoutDashboard className="h-4 w-4" />
                                                <span>Workspace</span>
                                            </Link>
                                        </DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/orders"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <ShoppingBag className="h-4 w-4" />
                                            <span>My Orders</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/wishlist"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <Heart className="h-4 w-4" />
                                            <span>Wishlist</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/requests"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <ClipboardList className="h-4 w-4" />
                                            <span>Sourcing Requests</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/settings/profile"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <Settings className="h-4 w-4" />
                                            <span>Profile Settings</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/settings/security"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <Shield className="h-4 w-4" />
                                            <span>Security & Passkeys</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/settings/appearance"
                                            className="flex w-full cursor-pointer items-center gap-2"
                                        >
                                            <Palette className="h-4 w-4" />
                                            <span>Appearance</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href="/logout"
                                            method="post"
                                            as="button"
                                            className="flex w-full cursor-pointer items-center gap-2 text-red-600"
                                        >
                                            <LogOut className="h-4 w-4" />
                                            <span>Log out</span>
                                        </Link>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        ) : (
                            <>
                                <Link
                                    href="/login"
                                    className="hidden px-3 py-2 text-sm font-medium whitespace-nowrap text-gray-700 transition-colors hover:text-primary sm:block"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="hidden rounded-lg bg-primary px-3 py-2 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90 sm:block lg:px-4"
                                >
                                    Sign up
                                </Link>
                            </>
                        )}

                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="rounded-full p-2 hover:bg-gray-100 sm:hidden"
                            aria-label="Toggle menu"
                            aria-expanded={mobileMenuOpen}
                        >
                            {mobileMenuOpen ? (
                                <svg
                                    className="h-6 w-6"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            ) : (
                                <svg
                                    className="h-6 w-6"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>

                <SearchForm searchQuery={searchQuery} mobile />
            </div>

            {mobileMenuOpen && (
                <div className="space-y-3 border-t border-gray-200 bg-white px-4 pt-3 pb-4 shadow-lg sm:hidden">
                    <button
                        type="button"
                        onClick={() => setLocationModalOpen(true)}
                        className="flex w-full items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
                    >
                        <svg
                            className="h-4 w-4 shrink-0 text-gray-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                            />
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                        </svg>
                        <span>
                            Delivering to <strong>{displayLocation}</strong>
                        </span>
                    </button>
                    <nav
                        aria-label="More store navigation"
                        className="grid grid-cols-2 gap-2 text-sm font-medium text-gray-700"
                    >
                        <Link
                            href="/products"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            All Products
                        </Link>
                        <Link
                            href="/category"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            Categories
                        </Link>
                        <Link
                            href="/suppliers"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            Become a Broker
                        </Link>
                        <Link
                            href="/requests"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            Product Requests
                        </Link>
                        <Link
                            href={user ? '/orders' : '/login'}
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            My Orders
                        </Link>
                        <Link
                            href={user ? '/settings/profile' : '/login'}
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            My Account
                        </Link>
                        {!isCustomer && user && (
                            <Link
                                href="/dashboard"
                                onClick={() => setMobileMenuOpen(false)}
                                className="col-span-2 rounded-lg px-3 py-2 hover:bg-gray-100"
                            >
                                Workspace
                            </Link>
                        )}
                    </nav>
                    {user ? (
                        <div className="flex gap-3 border-t border-gray-100 pt-2">
                            <Link
                                href="/orders"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 rounded-lg border border-gray-300 py-2.5 text-center text-sm font-semibold text-gray-800 hover:bg-gray-50"
                            >
                                My Orders
                            </Link>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 rounded-lg bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                                Log out
                            </Link>
                        </div>
                    ) : (
                        <div className="flex gap-3 border-t border-gray-100 pt-2">
                            <Link
                                href="/login"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 rounded-lg border border-gray-300 py-2.5 text-center text-sm font-semibold text-gray-800 hover:bg-gray-50"
                            >
                                Sign in
                            </Link>
                            <Link
                                href="/register"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 rounded-lg bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                                Sign up
                            </Link>
                        </div>
                    )}
                </div>
            )}

            {locationModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                    onClick={() => setLocationModalOpen(false)}
                >
                    <form
                        onSubmit={submitLocationForm}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-900">
                                Delivery Location
                            </h2>
                            <button
                                type="button"
                                onClick={() => setLocationModalOpen(false)}
                                className="rounded p-1 text-gray-500 hover:bg-gray-100"
                            >
                                ✕
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={detectBrowserLocation}
                            disabled={detectingLocation}
                            className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-50"
                        >
                            <LocateFixed className="h-4 w-4" />
                            {detectingLocation
                                ? 'Detecting location…'
                                : 'Use my current location'}
                        </button>
                        {locationError && (
                            <p className="text-xs text-red-600">
                                {locationError}
                            </p>
                        )}
                        <label className="block text-sm font-medium text-gray-700">
                            Or enter your city / area
                            <input
                                required
                                placeholder="e.g., Entebbe, Jinja, Mbarara..."
                                value={locationForm.data.shipping_city}
                                onChange={(e) =>
                                    locationForm.setData(
                                        'shipping_city',
                                        e.target.value,
                                    )
                                }
                                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                            />
                        </label>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setLocationModalOpen(false)}
                                className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={locationForm.processing}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                            >
                                Save Location
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </header>
    );
}
