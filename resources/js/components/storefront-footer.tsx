import { Link, usePage } from '@inertiajs/react';

export default function StorefrontFooter() {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const isAuthenticated = Boolean(page.props.auth?.user);
    const pathname = page.url.split(/[?#]/)[0];
    const isActive = (path: string) =>
        path === '/' ? pathname === '/' : pathname.startsWith(path);

    return (
        <>
            <footer
                id="footer"
                className="hidden border-t border-gray-200 bg-gray-100 py-12 text-gray-900 md:block"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="mb-8 grid gap-8 sm:grid-cols-2 md:grid-cols-4">
                        <div>
                            <div className="mb-4 flex items-center gap-2">
                                <img
                                    src="/images/logo.svg"
                                    alt=""
                                    className="h-8 w-8"
                                />
                                <h3 className="text-lg font-bold">ShopMate</h3>
                            </div>
                            <p className="mb-4 text-sm text-slate-600">
                                Uganda&apos;s trusted multi-vendor marketplace
                                connecting customers, suppliers and brokers.
                            </p>
                        </div>

                        <div>
                            <h3 className="mb-4 font-bold">For Customers</h3>
                            <ul className="space-y-2 text-sm text-slate-600">
                                <li>
                                    <Link
                                        href="/#why-shopmate"
                                        className="transition-colors hover:text-primary"
                                    >
                                        How it works
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/requests"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Post a request
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/requests"
                                        className="transition-colors hover:text-primary"
                                    >
                                        My requests
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href={
                                            isAuthenticated
                                                ? '/orders'
                                                : '/login'
                                        }
                                        className="transition-colors hover:text-primary"
                                    >
                                        Track order
                                    </Link>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Returns%20and%20refunds"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Returns &amp; refunds
                                    </a>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <h3 className="mb-4 font-bold">For Sellers</h3>
                            <ul className="space-y-2 text-sm text-slate-600">
                                <li>
                                    <Link
                                        href="/suppliers"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Become a broker
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        href="/seller/dashboard"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Become a supplier
                                    </Link>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Seller%20agreements"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Seller agreements
                                    </a>
                                </li>
                                <li>
                                    <Link
                                        href="/help"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Help centre
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <h3 className="mb-4 font-bold">Legal</h3>
                            <ul className="space-y-2 text-sm text-slate-600">
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Terms%20of%20Service"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Terms of Service
                                    </a>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Privacy%20Policy"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Privacy Policy
                                    </a>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Ranking"
                                        className="transition-colors hover:text-primary"
                                    >
                                        How ranking works
                                    </a>
                                </li>
                                <li>
                                    <a
                                        href="mailto:support@shopmate.ug?subject=Sponsored%20policy"
                                        className="transition-colors hover:text-primary"
                                    >
                                        Sponsored policy
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="border-t border-gray-200 pt-8 text-center text-sm text-gray-500">
                        <p>
                            &copy; {new Date().getFullYear()} ShopMate. All
                            rights reserved.
                        </p>
                    </div>
                </div>
            </footer>

            <nav
                aria-label="Mobile navigation"
                className="fixed right-0 bottom-0 left-0 z-50 border-t border-gray-200 bg-white md:hidden"
            >
                <div className="grid grid-cols-5">
                    <Link
                        href="/"
                        className={`flex flex-col items-center py-2.5 ${isActive('/') ? 'font-medium text-primary' : 'text-gray-600'}`}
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
                                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                            />
                        </svg>
                        <span className="mt-1 text-[11px]">Home</span>
                    </Link>
                    <Link
                        href="/category"
                        className={`flex flex-col items-center py-2.5 ${isActive('/category') ? 'font-medium text-primary' : 'text-gray-600'}`}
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
                                d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2v-2z"
                            />
                        </svg>
                        <span className="mt-1 text-[11px]">Categories</span>
                    </Link>
                    <Link
                        href="/requests"
                        className={`flex flex-col items-center py-2.5 ${isActive('/requests') ? 'font-medium text-primary' : 'text-gray-600'}`}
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
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                            />
                        </svg>
                        <span className="mt-1 text-[11px]">Requests</span>
                    </Link>
                    <Link
                        href={isAuthenticated ? '/orders' : '/login'}
                        className={`flex flex-col items-center py-2.5 ${isActive('/orders') ? 'font-medium text-primary' : 'text-gray-600'}`}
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
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        <span className="mt-1 text-[11px]">Orders</span>
                    </Link>
                    <Link
                        href={isAuthenticated ? '/settings/profile' : '/login'}
                        className={`flex flex-col items-center py-2.5 ${isActive('/settings') ? 'font-medium text-primary' : 'text-gray-600'}`}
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
                                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                            />
                        </svg>
                        <span className="mt-1 text-[11px]">Account</span>
                    </Link>
                </div>
            </nav>
        </>
    );
}
