import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    LayoutDashboard,
    Menu,
    Package,
    ShoppingBag,
    Store,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';
import type { WorkspaceContext } from '@/types/workspace';

type Area = 'overview' | 'shop' | 'products' | 'orders' | 'brokering';
type NavigationItem = {
    key: Area;
    label: string;
    icon: LucideIcon;
    href?: string;
};

export default function WorkspaceShell({
    title,
    active,
    children,
}: {
    title: string;
    active: Area;
    children: ReactNode;
}) {
    const { workspaceContext } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>().props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const shop = workspaceContext?.shop;
    const links: NavigationItem[] = [
        {
            key: 'overview',
            label: 'Overview',
            icon: LayoutDashboard,
            href: '/workspace',
        },
        {
            key: 'products',
            label: 'Products',
            icon: Package,
            href:
                shop || workspaceContext?.canSell
                    ? '/seller/products'
                    : '/sell',
        },
        { key: 'orders', label: 'Orders', icon: ShoppingBag },
        {
            key: 'shop',
            label: 'Shop settings',
            icon: Store,
            href: shop ? '/workspace/shop' : '/sell',
        },
    ];
    const itemClass =
        'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
    function navigation() {
        return (
            <div className="min-w-0">
                <div className="mb-6 rounded-xl border border-line bg-white p-4">
                    <p className="text-xs text-muted-ink">Your shop</p>
                    <p
                        className="mt-1 truncate font-semibold text-ink"
                        title={shop?.name}
                    >
                        {shop?.name ?? 'No shop yet'}
                    </p>
                </div>
                <nav aria-label="Workspace navigation" className="space-y-1">
                    {links.map((item) =>
                        item.href ? (
                            <Link
                                key={item.key}
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                aria-current={
                                    active === item.key ? 'page' : undefined
                                }
                                className={`${itemClass} ${active === item.key ? 'bg-brand-light text-brand-hover' : 'text-muted-ink hover:bg-white hover:text-ink'}`}
                            >
                                <item.icon
                                    className="size-5 shrink-0"
                                    aria-hidden="true"
                                />
                                {item.label}
                            </Link>
                        ) : (
                            <button
                                key={item.key}
                                type="button"
                                disabled
                                className={`${itemClass} cursor-not-allowed text-gray-400`}
                            >
                                <item.icon
                                    className="size-5 shrink-0"
                                    aria-hidden="true"
                                />
                                {item.label}
                                <span className="ml-auto rounded-md bg-gray-100 px-2 py-1 text-[11px] font-normal text-gray-500">
                                    Coming soon
                                </span>
                            </button>
                        ),
                    )}
                </nav>
            </div>
        );
    }
    return (
        <div className="min-h-screen bg-page text-ink">
            <Head title={`${title} — ShopMate`} />
            <header className="sticky top-0 z-30 border-b border-line bg-white">
                <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                            <SheetTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-11 shrink-0 lg:hidden"
                                    aria-label="Open workspace navigation"
                                >
                                    <Menu className="size-5" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent
                                side="left"
                                className="w-[min(20rem,100vw)] overflow-y-auto p-5"
                            >
                                <SheetHeader className="mb-5 p-0 pr-8">
                                    <SheetTitle>My Workspace</SheetTitle>
                                    <SheetDescription>
                                        Manage your shop and products.
                                    </SheetDescription>
                                </SheetHeader>
                                {navigation()}
                                <Link
                                    href="/"
                                    className="mt-6 flex min-h-12 items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                                >
                                    Shop as customer
                                    <ArrowUpRight
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </SheetContent>
                        </Sheet>
                        <Link
                            href="/workspace"
                            aria-label="ShopMate workspace"
                            className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                        >
                            <span
                                className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground"
                                aria-hidden="true"
                            >
                                S
                            </span>
                            <span className="hidden md:inline">
                                My Workspace
                            </span>
                        </Link>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                        <Link
                            href="/"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-brand-light focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:text-sm"
                        >
                            Shop as customer
                            <ArrowUpRight
                                className="size-4"
                                aria-hidden="true"
                            />
                        </Link>
                        <WorkspaceProfileMenu />
                    </div>
                </div>
            </header>
            <div className="mx-auto flex max-w-7xl">
                <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-line p-5 lg:block">
                    {navigation()}
                </aside>
                <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
                    {children}
                </main>
            </div>
        </div>
    );
}
