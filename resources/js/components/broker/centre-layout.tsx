import { Link } from '@inertiajs/react';
import {
    Bell,
    ChartNoAxesCombined,
    ChevronDown,
    CircleHelp,
    Handshake,
    House,
    Menu,
    MessageSquare,
    Package,
    ReceiptText,
    Search,
    Settings,
    Share2,
    ShoppingBag,
    Star,
    Store,
    Wallet,
    Building2,
    ClipboardList,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';
import { cn } from '@/lib/utils';

const groups = [
    {
        name: 'My Business',
        items: [
            { id: 'home', label: 'Home', icon: House },
            { id: 'products', label: 'My Products', icon: Package },
            { id: 'orders', label: 'Orders', icon: ReceiptText },
            { id: 'shop', label: 'My Shop', icon: Store },
        ],
    },
    {
        name: 'Find and Sell',
        items: [
            { id: 'find-products', label: 'Find Products', icon: Search },
            {
                id: 'find-suppliers',
                label: 'Find Suppliers',
                icon: ShoppingBag,
            },
            { id: 'suppliers', label: 'My Suppliers', icon: Handshake },
            { id: 'requests', label: 'Buyer Requests', icon: ClipboardList },
        ],
    },
    {
        name: 'Grow My Business',
        items: [
            { id: 'promote', label: 'Share and Promote', icon: Share2 },
            {
                id: 'performance',
                label: 'Business Performance',
                icon: ChartNoAxesCombined,
            },
            { id: 'businesses', label: 'Managed Businesses', icon: Building2 },
        ],
    },
    {
        name: 'Money and Communication',
        items: [
            { id: 'earnings', label: 'My Earnings', icon: Wallet },
            { id: 'messages', label: 'Messages', icon: MessageSquare },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'reviews', label: 'Reviews', icon: Star },
        ],
    },
    {
        name: 'Account',
        items: [
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'help', label: 'Help and Support', icon: CircleHelp },
        ],
    },
] as const;

const items = groups.flatMap((group) => [...group.items]);
export type BrokerSection = (typeof items)[number]['id'];
const primary: readonly BrokerSection[] = [
    'home',
    'find-products',
    'products',
    'orders',
];

export function brokerSectionHref(section: BrokerSection): string {
    return section === 'home'
        ? '/broker/dashboard'
        : `/broker/dashboard?section=${section}`;
}

export function brokerSectionFromUrl(url: string): BrokerSection {
    const section = new URL(url, 'https://shopmate.local').searchParams.get(
        'section',
    );
    return items.find((item) => item.id === section)?.id ?? 'home';
}

export default function BrokerCentreLayout({
    section,
    onSection,
    title,
    children,
}: {
    section: BrokerSection;
    onSection?: (section: BrokerSection) => void;
    title?: string;
    children: ReactNode;
}) {
    const [more, setMore] = useState(false);
    const label = title ?? items.find((item) => item.id === section)?.label;

    function navItem(item: (typeof items)[number], bottom = false) {
        const current = item.id === section;
        const className = bottom
            ? 'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-center text-[10px] leading-tight sm:text-xs'
            : 'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium';
        return (
            <Link
                key={item.id}
                href={brokerSectionHref(item.id)}
                aria-current={current ? 'page' : undefined}
                className={cn(
                    className,
                    current
                        ? 'bg-sky-50 font-semibold text-sky-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600',
                )}
                onClick={(event) => {
                    if (
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                    )
                        return;
                    setMore(false);
                    if (onSection) {
                        event.preventDefault();
                        onSection(item.id);
                    }
                }}
            >
                <item.icon aria-hidden="true" className="size-5 shrink-0" />
                <span>{item.label}</span>
            </Link>
        );
    }

    return (
        <div className="theme-light min-h-dvh bg-page text-ink lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
            <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white lg:flex">
                <Link
                    href="/broker/dashboard"
                    className="flex min-h-20 items-center gap-3 border-b border-line px-5"
                >
                    <img src="/images/logo.svg" alt="" className="size-9" />
                    <span className="leading-tight">
                        <span className="block font-bold text-slate-950">
                            Aire
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                            Broker Centre
                        </span>
                    </span>
                </Link>
                <nav
                    aria-label="Broker Centre navigation"
                    className="flex-1 space-y-3 overflow-y-auto px-3 py-4"
                >
                    {groups.map((group) => (
                        <details key={group.name} open>
                            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-1 px-3 text-xs font-semibold text-slate-600 [&::-webkit-details-marker]:hidden">
                                {group.name}
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-3"
                                />
                            </summary>
                            <div className="space-y-0.5">
                                {group.items.map((item) => navItem(item))}
                            </div>
                        </details>
                    ))}
                </nav>
                <Link
                    href="/"
                    className="flex min-h-12 items-center gap-2 border-t border-line px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                    <Store aria-hidden="true" className="size-4" /> Public
                    marketplace
                </Link>
            </aside>

            <div className="min-w-0">
                <header className="sticky top-0 z-30 border-b border-line bg-white/95">
                    <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-500 lg:hidden">
                                Aire · Broker Centre
                            </p>
                            <h1 className="truncate text-base font-bold text-slate-950 sm:text-lg">
                                {label}
                            </h1>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                            <Button
                                asChild
                                variant="ghost"
                                className="min-h-11 px-2 sm:px-3"
                            >
                                <Link
                                    href={brokerSectionHref('find-products')}
                                    aria-label="Search products"
                                >
                                    <Search
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                    <span className="hidden sm:inline">
                                        Find products
                                    </span>
                                </Link>
                            </Button>
                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="size-11"
                            >
                                <Link
                                    href={brokerSectionHref('notifications')}
                                    aria-label="Notifications"
                                >
                                    <Bell
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                </Link>
                            </Button>
                            <WorkspaceProfileMenu />
                        </div>
                    </div>
                </header>
                <main className="mx-auto max-w-7xl px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pb-12">
                    {children}
                </main>
            </div>

            <nav
                aria-label="Broker primary navigation"
                className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-0.5 border-t border-line bg-white px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-3px_14px_#0f172a0a] lg:hidden"
            >
                {primary.map((id) =>
                    navItem(
                        items.find((item) => item.id === id)!,
                        true,
                    ),
                )}
                <button
                    type="button"
                    aria-expanded={more}
                    aria-haspopup="dialog"
                    onClick={() => setMore(true)}
                    className={cn(
                        'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] sm:text-xs',
                        primary.includes(section)
                            ? 'text-slate-600'
                            : 'bg-sky-50 font-semibold text-sky-800',
                    )}
                >
                    <Menu aria-hidden="true" className="size-5" /> More
                </button>
            </nav>
            <Sheet open={more} onOpenChange={setMore}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85dvh] overflow-y-auto rounded-t-2xl px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
                >
                    <div>
                        <SheetTitle>More from Broker Centre</SheetTitle>
                        <SheetDescription>
                            Manage your shop, money and account.
                        </SheetDescription>
                    </div>
                    {groups.map((group) => (
                        <section key={group.name} className="space-y-1">
                            <h2 className="px-3 text-xs font-semibold text-slate-600">
                                {group.name}
                            </h2>
                            <div className="grid grid-cols-2 gap-1">
                                {group.items
                                    .filter(
                                        (item) => !primary.includes(item.id),
                                    )
                                    .map((item) => navItem(item))}
                            </div>
                        </section>
                    ))}
                    <Link
                        href="/"
                        className="flex min-h-11 items-center gap-2 px-3 text-sm font-medium"
                    >
                        <Store aria-hidden="true" className="size-4" /> Public
                        marketplace
                    </Link>
                </SheetContent>
            </Sheet>
        </div>
    );
}
