import AnnouncementCards from '@/components/announcement-cards';
import { Link, router, usePage } from '@inertiajs/react';
import Logo from '@/components/brand/logo';
import {
    Bell,
    ChevronDown,
    ChevronsLeft,
    ChevronsRight,
    Eye,
    MessageSquare,
    Menu,
    Plus,
    Search,
    Store,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import SupplierSearch from '@/components/supplier/supplier-search';
import type { SearchEntry } from '@/components/supplier/supplier-search';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

export type SupplierNavItem<T extends string> = {
    id: T;
    label: string;
    icon: LucideIcon;
    /** A count worth acting on. */
    badge?: number;
    /** Another page. Without it the item switches the view on this page. */
    href?: string;
    /** Not built yet: shown with a "Soon" tag. */
    soon?: boolean;
};

export type SupplierNavGroup<T extends string> = {
    title: string;
    items: SupplierNavItem<T>[];
};

const STORAGE_KEY = 'shopmate.supplier.sidebar';

/**
 * The frame of the Supplier Centre: a collapsible sidebar (a slide-out menu
 * on phones) and a top bar. Every supplier page sits inside it.
 */
export default function SupplierShell<T extends string>({
    groups,
    active,
    onSelect,
    title,
    subtitle,
    shop,
    unreadMessages = 0,
    messagesId,
    notificationsId,
    workspaceName = 'Supplier Centre',
    workspaceRole = 'Supplier',
    brandName,
    externalLink,
    mobileFooterAction,
    compactHeader = false,
    headerSearchHref,
    notificationsHref,
    collapsibleGroups = false,
    sidebarExtra,
    appearanceLink = true,
    children,
}: {
    groups: SupplierNavGroup<T>[];
    active: T;
    onSelect?: (id: T) => void;
    title: string;
    subtitle?: string;
    shop: { name: string; logo?: string | null };
    unreadMessages?: number;
    /** The navigation item the messages icon opens. */
    messagesId: T;
    notificationsId?: T;
    /** Another workspace (such as the Broker Centre) reuses this frame. */
    workspaceName?: string;
    workspaceRole?: string;
    /** The name shown beside the logo, when it is not Aire. */
    brandName?: string;
    /** Replaces the "View my shop" links, for workspaces that have no shop. */
    externalLink?: { label: string; href: string; icon: LucideIcon };
    /** `null` removes the slide-out menu's bottom action. */
    mobileFooterAction?: null;
    compactHeader?: boolean;
    /** The search button opens this page instead of a search box. */
    headerSearchHref?: string;
    notificationsHref?: string;
    /** Each group of the menu can be folded away. */
    collapsibleGroups?: boolean;
    /** Something shown at the foot of the menu, above the way out (the shopper's dark-mode switch). */
    sidebarExtra?: (rail: boolean) => ReactNode;
    /** Whether the account menu offers the Appearance page. */
    appearanceLink?: boolean;
    children: ReactNode;
}) {
    const { auth, unreadNotifications = 0 } = usePage<{
        auth?: { user?: { id: number } | null };
        unreadNotifications?: number;
    }>().props;
    const shopHref = auth?.user ? `/suppliers/${auth.user.id}` : '/suppliers';
    const [collapsed, setCollapsed] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const [folded, setFolded] = useState<string[]>([]);
    const isSupplier = workspaceRole === 'Supplier';
    const External = externalLink?.icon;
    const items = groups.flatMap((group) => group.items);

    // The bell count is kept fresh while the tab is open: one light refresh of that single value every minute.
    useEffect(() => {
        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                router.reload({ only: ['unreadNotifications'] });
            }
        }, 60000);

        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        setCollapsed(window.localStorage.getItem(STORAGE_KEY) === 'collapsed');
    }, []);

    const toggleCollapsed = () => {
        const next = !collapsed;
        setCollapsed(next);
        window.localStorage.setItem(
            STORAGE_KEY,
            next ? 'collapsed' : 'expanded',
        );
    };

    const go = (item: SupplierNavItem<T>) => {
        setMenuOpen(false);

        if (item.href) {
            router.visit(item.href);
        } else {
            onSelect?.(item.id);
        }
    };

    const messages = items.find((item) => item.id === messagesId);
    const notifications = items.find((item) => item.id === notificationsId);
    const entries: SearchEntry[] = [
        ...items.map((item) => ({
            id: `go-${item.id}`,
            label: item.label,
            hint: item.soon ? 'Coming soon' : 'Go to page',
            icon: item.icon,
            run: () => go(item),
        })),
        ...(isSupplier
            ? [
                  {
                      id: 'add-product',
                      label: 'Add a product',
                      hint: 'Action',
                      icon: Plus,
                      run: () => router.visit('/seller/products/create'),
                  },
                  {
                      id: 'view-shop',
                      label: 'View my shop',
                      hint: 'Opens your public shop',
                      icon: Eye,
                      run: () => router.visit(shopHref),
                  },
              ]
            : []),
    ];

    const identity = (
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.07] p-2.5">
            {shop.logo ? (
                <img
                    src={shop.logo}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 shrink-0 rounded-lg bg-white object-cover"
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-brand text-lg font-bold text-white"
                >
                    {shop.name.charAt(0).toUpperCase()}
                </span>
            )}
            <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-white">
                    {shop.name}
                </span>
                <span className="text-xs text-sky-200">{workspaceRole}</span>
            </span>
        </div>
    );

    const navigation = (rail: boolean) => (
        <div className="flex h-full flex-col">
            <Link
                href="/"
                className={`flex items-center gap-3 px-5 py-3 ${rail ? 'justify-center px-0' : ''}`}
            >
                {rail ? (
                    <Logo variant="mark" tone="light" height={30} />
                ) : (
                    <Logo variant="wordmark" tone="light" height={30} />
                )}
                {!rail && (
                    <span>
                        {brandName && brandName !== 'Aire' && (
                            <span className="block text-sm font-bold text-white">
                                {brandName}
                            </span>
                        )}
                        <span className="text-xs text-sky-200">
                            {workspaceName}
                        </span>
                    </span>
                )}
            </Link>

            {!rail && <div className="px-3 pb-1">{identity}</div>}

            <nav
                aria-label={workspaceName}
                className="flex-1 [scrollbar-width:thin] space-y-2.5 overflow-y-auto px-3 py-2"
            >
                {groups.map((group) => (
                    <div key={group.title}>
                        {rail ? (
                            <hr className="mx-3 mb-2 border-white/10" />
                        ) : collapsibleGroups ? (
                            <button
                                type="button"
                                aria-expanded={!folded.includes(group.title)}
                                onClick={() =>
                                    setFolded((now) =>
                                        now.includes(group.title)
                                            ? now.filter(
                                                  (name) =>
                                                      name !== group.title,
                                              )
                                            : [...now, group.title],
                                    )
                                }
                                className="flex min-h-9 w-full items-center justify-between px-3 pb-1 text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase"
                            >
                                {group.title}
                                <ChevronDown
                                    aria-hidden="true"
                                    className={`h-3.5 w-3.5 transition-transform ${folded.includes(group.title) ? '-rotate-90' : ''}`}
                                />
                            </button>
                        ) : (
                            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase">
                                {group.title}
                            </p>
                        )}
                        <ul
                            className={`space-y-0.5 ${!rail && folded.includes(group.title) ? 'hidden' : ''}`}
                        >
                            {group.items.map((item) => {
                                const current = item.id === active;
                                const Icon = item.icon;
                                const className = `relative flex min-h-11 w-full items-center gap-3 rounded-lg lg:min-h-9 text-left text-sm font-medium transition-colors ${
                                    rail ? 'justify-center px-0' : 'px-3'
                                } ${
                                    current
                                        ? 'bg-white/12 text-white'
                                        : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
                                }`;
                                const body = (
                                    <>
                                        {current && (
                                            <span
                                                aria-hidden="true"
                                                className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-sky-400"
                                            />
                                        )}
                                        <Icon
                                            aria-hidden="true"
                                            className={`h-5 w-5 shrink-0 ${current ? 'text-sky-300' : ''}`}
                                        />
                                        <span
                                            className={
                                                rail ? 'sr-only' : 'flex-1'
                                            }
                                        >
                                            {item.label}
                                        </span>
                                        {!rail && item.soon && (
                                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                                                Soon
                                            </span>
                                        )}
                                        {item.badge ? (
                                            <span
                                                className={
                                                    rail
                                                        ? 'absolute top-1 right-3 h-2.5 w-2.5 rounded-full bg-amber-400'
                                                        : 'min-w-6 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-xs font-bold text-amber-950'
                                                }
                                            >
                                                {rail ? (
                                                    <span className="sr-only">
                                                        {item.badge}
                                                    </span>
                                                ) : (
                                                    item.badge
                                                )}
                                            </span>
                                        ) : null}
                                    </>
                                );
                                const element = item.href ? (
                                    <Link
                                        href={item.href}
                                        aria-current={
                                            current ? 'page' : undefined
                                        }
                                        onClick={() => setMenuOpen(false)}
                                        className={className}
                                    >
                                        {body}
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        aria-current={
                                            current ? 'page' : undefined
                                        }
                                        onClick={() => go(item)}
                                        className={className}
                                    >
                                        {body}
                                    </button>
                                );

                                return (
                                    <li key={item.id}>
                                        {rail ? (
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    {element}
                                                </TooltipTrigger>
                                                <TooltipContent side="right">
                                                    {item.label}
                                                    {item.soon ? ' (soon)' : ''}
                                                </TooltipContent>
                                            </Tooltip>
                                        ) : (
                                            element
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            {sidebarExtra && (
                <div className="border-t border-white/10 p-2">
                    {sidebarExtra(rail)}
                </div>
            )}
            <div className="border-t border-white/10 p-2">
                <Link
                    href={externalLink?.href ?? '/'}
                    className={`flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium text-blue-100/80 hover:bg-white/8 hover:text-white ${rail ? 'justify-center' : 'px-3'}`}
                >
                    {External ? (
                        <External aria-hidden="true" className="h-5 w-5" />
                    ) : (
                        <Store aria-hidden="true" className="h-5 w-5" />
                    )}
                    <span className={rail ? 'sr-only' : undefined}>
                        {externalLink?.label ?? 'Go to storefront'}
                    </span>
                </Link>
            </div>
        </div>
    );

    const iconButton =
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-page active:bg-page';

    return (
        <div className="min-h-svh bg-page text-ink lg:flex">
            <aside
                className={`sticky top-0 hidden h-svh shrink-0 bg-navy motion-safe:transition-[width] motion-safe:duration-200 lg:block ${collapsed ? 'w-[4.75rem]' : 'w-64'}`}
            >
                {navigation(collapsed)}
            </aside>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetContent
                    side="left"
                    className="w-72 max-w-[85vw] gap-0 border-0 bg-navy p-0 text-white [&>button]:text-white"
                >
                    <SheetTitle className="sr-only">
                        {workspaceName} menu
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        Pages in your {workspaceName}
                    </SheetDescription>
                    <div className="min-h-0 flex-1">{navigation(false)}</div>
                    {mobileFooterAction !== null && isSupplier && (
                        <div className="shrink-0 border-t border-white/10 p-3">
                            <Link
                                href={shopHref}
                                className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-sky-brand text-sm font-semibold text-white"
                            >
                                <Eye aria-hidden="true" className="h-4 w-4" />
                                View my shop
                            </Link>
                        </div>
                    )}
                </SheetContent>
            </Sheet>

            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
                    {searching ? (
                        <div className="flex h-16 items-center gap-2 px-3 md:hidden">
                            <div className="flex-1">
                                <SupplierSearch
                                    entries={entries}
                                    autoFocus
                                    onDone={() => setSearching(false)}
                                />
                            </div>
                            <button
                                type="button"
                                aria-label="Close search"
                                onClick={() => setSearching(false)}
                                className={iconButton}
                            >
                                <X aria-hidden="true" className="h-5 w-5" />
                            </button>
                        </div>
                    ) : null}
                    <div
                        className={`${compactHeader ? 'h-14' : 'h-16'} items-center gap-2 px-3 sm:px-5 ${searching ? 'hidden md:flex' : 'flex'}`}
                    >
                        <button
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            aria-label="Open menu"
                            className={`${iconButton} lg:hidden`}
                        >
                            <Menu aria-hidden="true" className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={toggleCollapsed}
                            aria-label={
                                collapsed
                                    ? 'Expand sidebar'
                                    : 'Collapse sidebar'
                            }
                            aria-expanded={!collapsed}
                            className={`${iconButton} hidden lg:flex`}
                        >
                            {collapsed ? (
                                <ChevronsRight
                                    aria-hidden="true"
                                    className="h-5 w-5"
                                />
                            ) : (
                                <ChevronsLeft
                                    aria-hidden="true"
                                    className="h-5 w-5"
                                />
                            )}
                        </button>

                        <div className="min-w-0 flex-1 md:flex-none md:basis-56 lg:basis-64">
                            <h1 className="truncate text-base font-bold sm:text-lg">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="hidden truncate text-xs text-muted-ink sm:block">
                                    {subtitle}
                                </p>
                            )}
                        </div>

                        <div className="hidden max-w-md flex-1 md:block">
                            <SupplierSearch entries={entries} />
                        </div>
                        <span className="hidden flex-1 md:block lg:hidden" />

                        <div className="flex items-center gap-0.5 sm:gap-1">
                            {headerSearchHref ? (
                                <Link
                                    href={headerSearchHref}
                                    aria-label="Search"
                                    className={`${iconButton} md:hidden`}
                                >
                                    <Search
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                </Link>
                            ) : (
                                <button
                                    type="button"
                                    aria-label="Search"
                                    onClick={() => setSearching(true)}
                                    className={`${iconButton} md:hidden`}
                                >
                                    <Search
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                </button>
                            )}
                            {isSupplier && (
                                <Link
                                    href={shopHref}
                                    className="hidden h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-page md:flex"
                                >
                                    <Eye
                                        aria-hidden="true"
                                        className="h-4 w-4 text-brand"
                                    />
                                    <span className="hidden xl:inline">
                                        View my shop
                                    </span>
                                    <span className="xl:hidden">Shop</span>
                                </Link>
                            )}
                            {messages && (
                                <button
                                    type="button"
                                    onClick={() => go(messages)}
                                    aria-label={
                                        unreadMessages > 0
                                            ? `Messages, ${unreadMessages} unread`
                                            : 'Messages'
                                    }
                                    className={`${iconButton} hidden sm:flex`}
                                >
                                    <MessageSquare
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                    {unreadMessages > 0 && (
                                        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                                            {unreadMessages}
                                        </span>
                                    )}
                                </button>
                            )}
                            {(notifications || notificationsHref) && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        notificationsHref
                                            ? router.visit(notificationsHref)
                                            : notifications && go(notifications)
                                    }
                                    aria-label={
                                        unreadNotifications > 0
                                            ? `Notifications, ${unreadNotifications} new`
                                            : 'Notifications'
                                    }
                                    className={iconButton}
                                >
                                    <Bell
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                    {unreadNotifications > 0 && (
                                        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                                            {unreadNotifications > 9
                                                ? '9+'
                                                : unreadNotifications}
                                        </span>
                                    )}
                                </button>
                            )}
                            <div className="ml-1 flex items-center gap-2 border-l border-line pl-2">
                                <WorkspaceProfileMenu
                                    appearance={appearanceLink}
                                />
                                <span className="hidden max-w-36 truncate text-sm font-semibold xl:block">
                                    {shop.name}
                                </span>
                            </div>
                        </div>
                    </div>
                </header>

                <AnnouncementCards />
                <main className="mx-auto max-w-[1400px] px-3 py-3 sm:px-6 sm:py-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
