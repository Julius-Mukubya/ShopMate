import { Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

/** The header every "My Shop" page shares. */
export default function SellerShell({
    title,
    active,
    children,
}: {
    title: string;
    active: 'shop' | 'products' | 'campaigns';
    children: ReactNode;
}) {
    const links = [
        ['shop', '/seller/dashboard', 'My Shop'],
        ['products', '/seller/products', 'My Products'],
        ['campaigns', '/seller/campaigns', 'Campaigns'],
    ] as const;

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900">
            <Head title={`${title} — ShopMate`} />
            <header className="border-b border-gray-200 bg-white">
                <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
                    <Link href="/" className="font-bold text-primary">
                        ShopMate
                    </Link>
                    <WorkspaceProfileMenu />
                </div>
                <nav className="mx-auto flex max-w-5xl gap-2 px-4 pb-2">
                    {links.map(([key, href, text]) => (
                        <Link
                            key={key}
                            href={href}
                            aria-current={active === key ? 'page' : undefined}
                            className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${active === key ? 'bg-primary text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                        >
                            {text}
                        </Link>
                    ))}
                </nav>
            </header>
            <main className="mx-auto max-w-5xl px-4 py-5">{children}</main>
        </div>
    );
}
