import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Menu, Store, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

export type WorkspaceNavItem<T extends string> = {
    id: T;
    label: string;
    icon: LucideIcon;
    /** A count worth acting on, such as products waiting for review. */
    badge?: number;
    /** Another page; without it the item calls onSelect on this page. */
    href?: string;
};

/**
 * The frame every dashboard shares: a sidebar on desktop, a slide-in menu
 * on phones, and a header with the page title, a storefront link and the
 * account menu.
 */
export default function WorkspaceShell<T extends string>({
    workspace,
    items,
    active,
    onSelect,
    title,
    subtitle,
    children,
}: {
    /** "Admin", "Seller", … shown under the logo. */
    workspace: string;
    items: WorkspaceNavItem<T>[];
    active: T;
    onSelect?: (id: T) => void;
    title: string;
    subtitle?: string;
    children: ReactNode;
}) {
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        if (!menuOpen) {
            return;
        }
        const close = (event: KeyboardEvent) =>
            event.key === 'Escape' && setMenuOpen(false);
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [menuOpen]);

    const nav = (
        <div className="flex h-full flex-col">
            <Link
                href="/"
                className="flex items-center gap-3 border-b border-line px-5 py-4"
            >
                <img src="/images/logo.svg" alt="" width={34} height={34} />
                <span>
                    <span className="block text-base leading-tight font-bold text-ink">
                        ShopMate
                    </span>
                    <span className="text-xs text-muted-ink">
                        {workspace} workspace
                    </span>
                </span>
            </Link>

            <nav
                aria-label={`${workspace} navigation`}
                className="flex-1 space-y-1 overflow-y-auto p-3"
            >
                {items.map((item) => {
                    const current = item.id === active;
                    const Icon = item.icon;
                    const className = `flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                        current
                            ? 'bg-brand-light text-brand'
                            : 'text-muted-ink hover:bg-page hover:text-ink'
                    }`;
                    const body = (
                        <>
                            <Icon
                                aria-hidden="true"
                                className="h-5 w-5 shrink-0"
                            />
                            <span className="flex-1">{item.label}</span>
                            {item.badge ? (
                                <span className="min-w-6 rounded-full bg-amber-100 px-1.5 py-0.5 text-center text-xs font-bold text-amber-800">
                                    {item.badge}
                                </span>
                            ) : null}
                        </>
                    );

                    return item.href || !onSelect ? (
                        <Link
                            key={item.id}
                            href={item.href ?? '#'}
                            aria-current={current ? 'page' : undefined}
                            onClick={() => setMenuOpen(false)}
                            className={className}
                        >
                            {body}
                        </Link>
                    ) : (
                        <button
                            key={item.id}
                            type="button"
                            aria-current={current ? 'page' : undefined}
                            onClick={() => {
                                onSelect(item.id);
                                setMenuOpen(false);
                            }}
                            className={className}
                        >
                            {body}
                        </button>
                    );
                })}
            </nav>

            <div className="border-t border-line p-3">
                <Link
                    href="/"
                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-ink hover:bg-page hover:text-ink"
                >
                    <Store aria-hidden="true" className="h-5 w-5" />
                    Go to storefront
                </Link>
            </div>
        </div>
    );

    return (
        <div className="min-h-svh bg-page text-ink lg:flex">
            {/* Desktop sidebar. */}
            <aside className="sticky top-0 hidden h-svh w-64 shrink-0 border-r border-line bg-white lg:block">
                {nav}
            </aside>

            {/* Phones and tablets: the same menu, sliding in. */}
            {menuOpen && (
                <div className="fixed inset-0 z-[60] lg:hidden">
                    <button
                        type="button"
                        aria-label="Close menu"
                        onClick={() => setMenuOpen(false)}
                        className="absolute inset-0 bg-black/40"
                    />
                    <aside className="relative h-full w-72 max-w-[85vw] bg-white shadow-xl">
                        <button
                            type="button"
                            aria-label="Close menu"
                            onClick={() => setMenuOpen(false)}
                            className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-lg text-muted-ink hover:bg-page"
                        >
                            <X aria-hidden="true" className="h-5 w-5" />
                        </button>
                        {nav}
                    </aside>
                </div>
            )}

            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
                    <button
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        aria-label="Open menu"
                        className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-page lg:hidden"
                    >
                        <Menu aria-hidden="true" className="h-5 w-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                        <h1 className="truncate text-base font-bold sm:text-lg">
                            {title}
                        </h1>
                        {subtitle && (
                            <p className="hidden truncate text-xs text-muted-ink sm:block">
                                {subtitle}
                            </p>
                        )}
                    </div>
                    <WorkspaceProfileMenu />
                </header>

                <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
