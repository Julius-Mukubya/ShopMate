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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { demoNotifications } from '@/data/supplier/demo-overview';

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

type ShellLink = { label: string; href: string; icon: LucideIcon };

const STORAGE_KEY = 'shopmate.supplier.sidebar';

/**
 * The frame of the Seller Centre: a collapsible sidebar (a slide-out menu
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
    workspaceName = 'Seller Centre',
    workspaceRole = 'Seller',
    brandName = 'Aire',
    externalLink = { label: 'Go to storefront', href: '/', icon: Store },
    mobileFooterAction,
    compactHeader = false,
    headerSearchHref,
    notificationsHref,
    collapsibleGroups = false,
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
    workspaceName?: string;
    workspaceRole?: string;
    brandName?: string;
    externalLink?: ShellLink;
    mobileFooterAction?: ShellLink | null;
    compactHeader?: boolean;
    headerSearchHref?: string;
    notificationsHref?: string;
    collapsibleGroups?: boolean;
    children: ReactNode;
}) {
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const shopHref = auth?.user ? `/suppliers/${auth.user.id}` : '/suppliers';
    const [collapsed, setCollapsed] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState<
        Record<string, boolean>
    >({});
    const items = groups.flatMap((group) => group.items);
    const mobileAction =
        mobileFooterAction === undefined
            ? { label: 'View my shop', href: shopHref, icon: Eye }
            : mobileFooterAction;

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
                <Logo variant="mark" tone="light" height={30} />
                {!rail && (
                    <span>
                        <span className="block text-base leading-tight font-bold text-white">
                            {brandName}
                        </span>
                        <span className="text-xs text-sky-200">
                            {workspaceName}
                        </span>
                    </span>
                )}
            </Link>

            {!rail && <div className="px-3 pb-1">{identity}</div>}

            <nav
                aria-label={workspaceName}
                className="flex-1 [scrollbar-width:thin] space-y-2.5 overflow-y-auto px-3 py-2 pb-16"
            >
                {groups.map((group) => {
                    const groupItems = (
                        <ul className="space-y-0.5">
                            {group.items.map((item) => {
                                const current = item.id === active;
                                const Icon = item.icon;
                                const className = `relative flex min-h-11 w-full items-center gap-3 rounded-lg lg:min-h-9 text-left text-sm font-medium transition-colors ${
                                    rail ? 'justify-center px-0' : 'px-3'
                                } ${
                                    current
                                        ? 'bg-white/10 text-white'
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
                    );

                    if (collapsibleGroups && !rail) {
                        const expanded = expandedGroups[group.title] ?? true;

                        return (
                            <details
                                key={group.title}
                                open={expanded}
                                onToggle={(event) => {
                                    const isOpen = event.currentTarget.open;
                                    setExpandedGroups((current) => ({
                                        ...current,
                                        [group.title]: isOpen,
                                    }));
                                }}
                            >
                                <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-1 px-3 text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase [&::-webkit-details-marker]:hidden">
                                    {group.title}
                                    <ChevronDown
                                        aria-hidden="true"
                                        className="size-3 transition-transform open:rotate-180 motion-reduce:transition-none"
                                    />
                                </summary>
                                {groupItems}
                            </details>
                        );
                    }

                    return (
                        <div key={group.title}>
                            {rail ? (
                                <hr className="mx-3 mb-2 border-white/10" />
                            ) : (
                                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase">
                                    {group.title}
                                </p>
                            )}
                            {groupItems}
                        </div>
                    );
                })}
            </nav>

            <div className="border-t border-white/10 p-2">
                <Link
                    href={externalLink.href}
                    className={`flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium text-blue-100/80 hover:bg-white/8 hover:text-white ${rail ? 'justify-center' : 'px-3'}`}
                >
                    <externalLink.icon aria-hidden="true" className="h-5 w-5" />
                    <span className={rail ? 'sr-only' : undefined}>
                        {externalLink.label}
                    </span>
                </Link>
            </div>
        </div>
    );

    const iconButton =
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-page active:bg-page';

    return (
        <div className="min-h-dvh bg-page text-ink lg:flex">
            <aside
                className={`sticky top-0 hidden h-svh shrink-0 bg-navy motion-safe:transition-[width] motion-safe:duration-200 lg:block ${collapsed ? 'w-[4.75rem]' : 'w-60'}`}
            >
                {navigation(collapsed)}
            </aside>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetContent
                    side="left"
                    className="w-[75vw] max-w-[24rem] gap-0 border-0 bg-navy p-0 text-white [&>button]:text-white"
                >
                    <SheetTitle className="sr-only">
                        {workspaceName} menu
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        Pages in your {workspaceName}
                    </SheetDescription>
                    <div className="min-h-0 flex-1">{navigation(false)}</div>
                    {mobileAction && (
                        <div className="shrink-0 border-t border-white/10 p-3">
                            <Link
                                href={mobileAction.href}
                                className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-sky-brand text-sm font-semibold text-white"
                            >
                                <mobileAction.icon
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                {mobileAction.label}
                            </Link>
                        </div>
                    )}
                </SheetContent>
            </Sheet>

            <div className="flex min-h-dvh min-w-0 flex-1 flex-col bg-page">
                <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
                    {compactHeader ? (
                        <div className="flex min-h-16 items-center gap-2 px-3 py-2 sm:px-5">
                            <button
                                type="button"
                                onClick={() => setMenuOpen(true)}
                                aria-label={`Open ${workspaceName} navigation`}
                                aria-expanded={menuOpen}
                                className={`${iconButton} lg:hidden`}
                            >
                                <Menu aria-hidden="true" className="h-5 w-5" />
                            </button>
                            <div className="min-w-0 flex-1">
                                <h1 className="truncate text-base leading-tight font-bold sm:text-lg">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="truncate text-[11px] leading-tight text-muted-ink sm:text-xs">
                                        {subtitle}
                                    </p>
                                )}
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                                {headerSearchHref && (
                                    <Link
                                        href={headerSearchHref}
                                        aria-label="Find products"
                                        className={`${iconButton} sm:w-auto sm:gap-2 sm:px-3`}
                                    >
                                        <Search
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                        <span className="hidden text-sm font-semibold sm:inline">
                                            Find products
                                        </span>
                                    </Link>
                                )}
                                {notificationsHref ? (
                                    <Link
                                        href={notificationsHref}
                                        aria-label="Notifications"
                                        className={iconButton}
                                    >
                                        <Bell
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                    </Link>
                                ) : null}
                                <WorkspaceProfileMenu />
                            </div>
                        </div>
                    ) : (
                        <>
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
                                        <X
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                    </button>
                                </div>
                            ) : null}
                            <div
                                className={`h-16 items-center gap-2 px-3 sm:px-5 ${searching ? 'hidden md:flex' : 'flex'}`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setMenuOpen(true)}
                                    aria-label="Open menu"
                                    className={`${iconButton} lg:hidden`}
                                >
                                    <Menu
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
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
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button
                                                type="button"
                                                aria-label="Notifications"
                                                className={iconButton}
                                            >
                                                <Bell
                                                    aria-hidden="true"
                                                    className="h-5 w-5"
                                                />
                                                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-sky-brand ring-2 ring-white" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="end"
                                            className="w-80 max-w-[calc(100vw-1.5rem)] bg-white p-0"
                                        >
                                            <div className="border-b border-line px-4 py-3">
                                                <p className="text-sm font-semibold">
                                                    Notifications
                                                </p>
                                                <p className="text-xs text-muted-ink">
                                                    Sample notifications for
                                                    design review
                                                </p>
                                            </div>
                                            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                                                {demoNotifications.map(
                                                    (note) => (
                                                        <li
                                                            key={note.id}
                                                            className="px-4 py-3 text-sm"
                                                        >
                                                            <p>{note.text}</p>
                                                            <p className="mt-0.5 text-xs text-muted-ink">
                                                                {note.when}
                                                            </p>
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                            {notifications && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        go(notifications)
                                                    }
                                                    className="min-h-11 w-full border-t border-line text-sm font-semibold text-brand hover:bg-page"
                                                >
                                                    See all notifications
                                                </button>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                    <div className="ml-1 flex items-center gap-2 border-l border-line pl-2">
                                        <WorkspaceProfileMenu />
                                        <span className="hidden max-w-36 truncate text-sm font-semibold xl:block">
                                            {shop.name}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </header>

                <main className="mx-auto w-full max-w-[1400px] flex-1 bg-page px-4 py-4 sm:px-6 sm:py-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
