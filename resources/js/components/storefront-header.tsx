import { Link } from '@inertiajs/react';
import { useState } from 'react';

type Props = {
    searchQuery?: string;
};

function SearchForm({
    searchQuery = '',
    mobile = false,
}: Props & { mobile?: boolean }) {
    return (
        <form
            action="/"
            method="get"
            role="search"
            className={`relative ${mobile ? 'pb-3 md:hidden' : 'hidden max-w-2xl flex-1 md:block'}`}
        >
            <input
                type="search"
                name="search"
                defaultValue={searchQuery}
                placeholder="Search products, suppliers or brokers"
                aria-label="Search products"
                className="w-full rounded-lg border border-gray-300 py-2 pr-4 pl-10 text-sm focus:border-black focus:ring-1 focus:ring-black focus:outline-none"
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

    return (
        <header className="sticky top-0 z-50 border-b border-gray-200 bg-white">
            <div className="bg-black py-2 text-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <nav
                        aria-label="Store navigation"
                        className="flex items-center gap-4 overflow-x-auto text-xs sm:gap-6 sm:text-sm"
                    >
                        <Link
                            href="/products"
                            className="whitespace-nowrap transition-colors hover:text-gray-300"
                        >
                            All Products
                        </Link>
                        <Link
                            href="/category"
                            className="whitespace-nowrap transition-colors hover:text-gray-300"
                        >
                            Categories
                        </Link>
                        <Link
                            href="/suppliers"
                            className="whitespace-nowrap transition-colors hover:text-gray-300"
                        >
                            Become a Broker
                        </Link>
                        <Link
                            href="/requests"
                            className="whitespace-nowrap transition-colors hover:text-gray-300"
                        >
                            Product Requests
                        </Link>
                    </nav>
                    <div className="ml-4 hidden shrink-0 items-center gap-4 text-sm md:flex">
                        <a
                            href="mailto:support@shopmate.ug"
                            className="transition-colors hover:text-gray-300"
                        >
                            Help Center
                        </a>
                        <Link
                            href="/seller/dashboard"
                            className="transition-colors hover:text-gray-300"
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
                        <button
                            type="button"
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
                            <span className="max-w-[100px] truncate">
                                Kampala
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
                            href="/login"
                            className="relative rounded-full p-2 transition-colors hover:bg-gray-100"
                            aria-label="Sign in to access your cart"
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
                        </Link>

                        <div className="mx-1 hidden h-6 w-px bg-gray-300 sm:block" />
                        <Link
                            href="/login"
                            className="hidden px-3 py-2 text-sm font-medium whitespace-nowrap text-gray-700 transition-colors hover:text-black sm:block"
                        >
                            Sign in
                        </Link>
                        <Link
                            href="/register"
                            className="hidden rounded-lg bg-black px-3 py-2 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-gray-800 sm:block lg:px-4"
                        >
                            Sign up
                        </Link>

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
                    <div className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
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
                            Delivering to <strong>Kampala, Uganda</strong>
                        </span>
                    </div>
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
                            href="/login"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            My Orders
                        </Link>
                        <Link
                            href="/login"
                            onClick={() => setMobileMenuOpen(false)}
                            className="rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            My Account
                        </Link>
                        <Link
                            href="/seller/dashboard"
                            onClick={() => setMobileMenuOpen(false)}
                            className="col-span-2 rounded-lg px-3 py-2 hover:bg-gray-100"
                        >
                            Seller Dashboard
                        </Link>
                    </nav>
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
                            className="flex-1 rounded-lg bg-black py-2.5 text-center text-sm font-semibold text-white hover:bg-gray-800"
                        >
                            Sign up
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
