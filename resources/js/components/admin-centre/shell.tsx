import AnnouncementCards from '@/components/announcement-cards';
import { Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Bell,
    ChevronDown,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    ClipboardCheck,
    ExternalLink,
    Home,
    Landmark,
    LayoutGrid,
    LogOut,
    Menu,
    Palette,
    Search,
    Shield,
    ShieldCheck,
    ShoppingBag,
    Store,
    UserCircle,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { BiSidebarNav } from '@/components/admin-centre/bi-nav';
import { Initials, useCentre } from '@/components/admin-centre/kit';
import {
    accountItem,
    foldedGroups,
    groupOf,
    itemOf,
    navGroups,
} from '@/components/admin-centre/nav';
import type { NavItem, SectionId } from '@/components/admin-centre/nav';
import AdminSearch from '@/components/admin-centre/search';
import type { SearchHit } from '@/components/admin-centre/search';
import Logo from '@/components/brand/logo';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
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

const RAIL_KEY = 'shopmate.admin.sidebar';
const GROUPS_KEY = 'shopmate.admin.groups.v2';

export type ShellAlert = {
    id: string;
    text: string;
    when: string;
    tone: 'warn' | 'bad' | 'info';
    section: SectionId;
    record?: string;
    sample?: boolean;
};

/**
 * The frame of the Super Admin Centre: a sidebar of collapsible groups (a
 * slide-out menu on phones), and a top bar with the breadcrumb, search,
 * approvals, alerts, notifications and the admin's own menu.
 */
export default function AdminShell({
    badges,
    recordLabel,
    approvals,
    alerts,
    notifications,
    searchEntries,
    liveSearch,
    children,
}: {
    badges: Partial<Record<SectionId, number>>;
    /** The open record, for the breadcrumb. */
    recordLabel?: string | null;
    approvals: number;
    alerts: ShellAlert[];
    notifications: ShellAlert[];
    searchEntries: SearchHit[];
    liveSearch: (query: string) => SearchHit[];
    children: ReactNode;
}) {
    const { go, section, record } = useCentre();
    const { auth } = usePage<{
        auth?: { user?: { name: string; email?: string | null } | null };
    }>().props;
    const user = auth?.user;
    const [rail, setRail] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    const [closed, setClosed] = useState<string[]>(foldedGroups);
    const current = itemOf(section);
    const currentGroup = groupOf(section);

    useEffect(() => {
        setRail(window.localStorage.getItem(RAIL_KEY) === 'rail');
        try {
            const saved = JSON.parse(
                window.localStorage.getItem(GROUPS_KEY) ??
                    JSON.stringify(foldedGroups),
            );
            if (Array.isArray(saved)) {
                setClosed(saved.filter((value) => typeof value === 'string'));
            }
        } catch {
            setClosed(foldedGroups);
        }
    }, []);

    const toggleRail = () => {
        const next = !rail;
        setRail(next);
        window.localStorage.setItem(RAIL_KEY, next ? 'rail' : 'full');
    };

    const toggleGroup = (title: string) => {
        const next = closed.includes(title)
            ? closed.filter((value) => value !== title)
            : [...closed, title];
        setClosed(next);
        window.localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
    };

    const open = (item: NavItem) => {
        setMenuOpen(false);
        go(item.id);
    };

    const navigation = (compact: boolean) => (
        <div className="flex h-full flex-col">
            <button
                type="button"
                onClick={() => go('overview')}
                className={`flex items-center gap-3 py-3 text-left ${compact ? 'justify-center px-0' : 'px-5'}`}
            >
                {compact ? (
                    <Logo variant="mark" tone="light" height={30} />
                ) : (
                    <Logo variant="wordmark" tone="light" height={30} />
                )}
                {!compact && (
                    <span>
                        <span className="flex items-center gap-1 text-xs text-sky-200">
                            <ShieldCheck
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                            />
                            Super Admin Centre
                        </span>
                    </span>
                )}
            </button>

            <nav
                aria-label="Super Admin Centre"
                className="flex-1 [scrollbar-width:thin] space-y-1 overflow-y-auto px-3 py-2"
            >
                {navGroups.map((group) => {
                    const hidden =
                        !compact &&
                        closed.includes(group.title) &&
                        group !== currentGroup;
                    const waiting = group.items.reduce(
                        (sum, item) => sum + (badges[item.id] ?? 0),
                        0,
                    );

                    return (
                        <div key={group.title}>
                            {compact ? (
                                <hr className="mx-3 my-2 border-white/10" />
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => toggleGroup(group.title)}
                                    aria-expanded={!hidden}
                                    className="flex min-h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-[11px] font-semibold tracking-wider text-sky-300/80 uppercase hover:text-sky-200"
                                >
                                    <span className="flex-1">
                                        {group.title}
                                    </span>
                                    {hidden && waiting > 0 && (
                                        <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-amber-950">
                                            {waiting}
                                        </span>
                                    )}
                                    {hidden ? (
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="h-3.5 w-3.5"
                                        />
                                    ) : (
                                        <ChevronDown
                                            aria-hidden="true"
                                            className="h-3.5 w-3.5"
                                        />
                                    )}
                                </button>
                            )}
                            {!hidden && (
                                <ul className="space-y-0.5 pb-1">
                                    {group.items.map((item) => (
                                        <li key={item.id}>
                                            {item.id === 'bi' ? (
                                                <BiSidebarNav
                                                    compact={compact}
                                                    onNavigate={() =>
                                                        setMenuOpen(false)
                                                    }
                                                />
                                            ) : (
                                                <NavButton
                                                    item={item}
                                                    current={
                                                        item.id === section
                                                    }
                                                    compact={compact}
                                                    badge={badges[item.id]}
                                                    onClick={() => open(item)}
                                                />
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    );
                })}
            </nav>

            <div className="space-y-0.5 border-t border-white/10 p-2">
                <NavButton
                    item={accountItem}
                    current={section === 'account'}
                    compact={compact}
                    onClick={() => open(accountItem)}
                />
                <Link
                    href="/"
                    className={`flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium text-blue-100/80 hover:bg-white/8 hover:text-white ${compact ? 'justify-center' : 'px-3'}`}
                >
                    <Store aria-hidden="true" className="h-5 w-5" />
                    <span className={compact ? 'sr-only' : undefined}>
                        View marketplace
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
                className={`sticky top-0 hidden h-svh shrink-0 bg-navy motion-safe:transition-[width] motion-safe:duration-200 lg:block ${rail ? 'w-[4.75rem]' : 'w-72'}`}
            >
                {navigation(rail)}
            </aside>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetContent
                    side="left"
                    className="w-80 max-w-[88vw] gap-0 border-0 bg-navy p-0 text-white [&>button]:text-white"
                >
                    <SheetTitle className="sr-only">Admin menu</SheetTitle>
                    <SheetDescription className="sr-only">
                        Pages in the Super Admin Centre
                    </SheetDescription>
                    <div className="min-h-0 flex-1">{navigation(false)}</div>
                </SheetContent>
            </Sheet>

            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
                    {searching && (
                        <div className="flex h-16 items-center gap-2 px-3 md:hidden">
                            <div className="flex-1">
                                <AdminSearch
                                    entries={searchEntries}
                                    live={liveSearch}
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
                    )}
                    <div
                        className={`h-14 items-center gap-1 px-2 sm:gap-2 sm:px-5 md:h-16 ${searching ? 'hidden md:flex' : 'flex'}`}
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
                            onClick={toggleRail}
                            aria-label={
                                rail ? 'Expand sidebar' : 'Collapse sidebar'
                            }
                            aria-expanded={!rail}
                            className={`${iconButton} hidden lg:flex`}
                        >
                            {rail ? (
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

                        <div className="min-w-0 flex-1 md:flex-none md:basis-64 xl:basis-80">
                            <nav
                                aria-label="Breadcrumb"
                                className="hidden truncate text-xs text-muted-ink md:block"
                            >
                                <ol className="flex items-center gap-1 truncate">
                                    <li className="truncate">
                                        {currentGroup?.title ?? 'My account'}
                                    </li>
                                    <li aria-hidden="true">›</li>
                                    <li className="truncate">
                                        {record ? (
                                            <button
                                                type="button"
                                                onClick={() => go(section)}
                                                className="hover:text-brand hover:underline"
                                            >
                                                {current.label}
                                            </button>
                                        ) : (
                                            current.label
                                        )}
                                    </li>
                                    {record && (
                                        <>
                                            <li aria-hidden="true">›</li>
                                            <li className="truncate">
                                                {recordLabel ?? record}
                                            </li>
                                        </>
                                    )}
                                </ol>
                            </nav>
                            <h1 className="truncate text-base font-bold md:text-lg">
                                {record
                                    ? (recordLabel ?? record)
                                    : current.label}
                            </h1>
                        </div>

                        <div className="hidden max-w-lg flex-1 md:block">
                            <AdminSearch
                                entries={searchEntries}
                                live={liveSearch}
                            />
                        </div>

                        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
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
                            <button
                                type="button"
                                onClick={() => go('approvals')}
                                aria-label={`Tasks and approvals, ${approvals} waiting`}
                                className="hidden h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-page sm:flex"
                            >
                                <ClipboardCheck
                                    aria-hidden="true"
                                    className="h-4 w-4 text-brand"
                                />
                                <span className="hidden xl:inline">Tasks</span>
                                {approvals > 0 && (
                                    <span className="rounded-full bg-amber-400 px-1.5 text-xs font-bold text-amber-950">
                                        {approvals}
                                    </span>
                                )}
                            </button>
                            <div className="hidden md:block">
                                <Bubble
                                    label="System alerts"
                                    icon={AlertTriangle}
                                    items={alerts}
                                    dot="bg-amber-500"
                                    empty="No system alerts."
                                    footer={{
                                        text: 'Open System Health',
                                        section: 'health',
                                    }}
                                />
                            </div>
                            <div className="hidden md:block">
                                <Bubble
                                    label="Notifications"
                                    icon={Bell}
                                    items={notifications}
                                    dot="bg-sky-brand"
                                    empty="You are all caught up."
                                    footer={{
                                        text: 'Open Activity Centre',
                                        section: 'activity',
                                    }}
                                />
                            </div>
                            {/* Phones get one bell for alerts and notifications. */}
                            <div className="md:hidden">
                                <Bubble
                                    label="Notifications"
                                    icon={Bell}
                                    items={[...notifications, ...alerts]}
                                    dot="bg-sky-brand"
                                    empty="You are all caught up."
                                    footer={{
                                        text: 'Open Activity Centre',
                                        section: 'activity',
                                    }}
                                />
                            </div>
                            <Link
                                href="/"
                                className="hidden h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brand hover:bg-brand-light xl:flex"
                            >
                                <ExternalLink
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                View marketplace
                            </Link>
                            {user && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            type="button"
                                            aria-label="Your account"
                                            className="ml-1 hidden items-center gap-1.5 rounded-full p-1 hover:bg-page md:flex"
                                        >
                                            <Initials
                                                name={user.name}
                                                size="sm"
                                            />
                                            <ChevronDown
                                                aria-hidden="true"
                                                className="hidden h-4 w-4 text-muted-ink sm:block"
                                            />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="end"
                                        className="w-60 bg-white"
                                    >
                                        <DropdownMenuLabel className="font-normal">
                                            <p className="truncate text-sm font-semibold">
                                                {user.name}
                                            </p>
                                            <p className="truncate text-xs text-muted-ink">
                                                {user.email}
                                            </p>
                                            <p className="mt-1 text-[11px] font-semibold text-brand">
                                                Super Administrator
                                            </p>
                                        </DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        {(
                                            [
                                                [
                                                    'profile',
                                                    'My profile',
                                                    UserCircle,
                                                ],
                                                [
                                                    'security',
                                                    'Password and security',
                                                    Shield,
                                                ],
                                                [
                                                    'preferences',
                                                    'Preferences',
                                                    Palette,
                                                ],
                                            ] as const
                                        ).map(([tab, text, Icon]) => (
                                            <DropdownMenuItem
                                                key={tab}
                                                onSelect={() =>
                                                    go('account', tab)
                                                }
                                                className="cursor-pointer gap-2"
                                            >
                                                <Icon
                                                    aria-hidden="true"
                                                    className="h-4 w-4"
                                                />
                                                {text}
                                            </DropdownMenuItem>
                                        ))}
                                        <DropdownMenuItem asChild>
                                            <Link
                                                href="/"
                                                className="flex w-full cursor-pointer items-center gap-2"
                                            >
                                                <Store
                                                    aria-hidden="true"
                                                    className="h-4 w-4"
                                                />
                                                View marketplace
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
                                                <LogOut
                                                    aria-hidden="true"
                                                    className="h-4 w-4"
                                                />
                                                Sign out
                                            </Link>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                        </div>
                    </div>
                </header>

                <AnnouncementCards />
                <main className="mx-auto max-w-[1500px] space-y-4 px-4 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] max-lg:has-[[data-sticky-actions]]:pb-[calc(9.5rem+env(safe-area-inset-bottom))] sm:px-5 sm:pt-5 lg:px-6 lg:pb-8">
                    {children}
                </main>
            </div>

            <BottomBar
                section={section}
                tasks={approvals}
                onMore={() => setMenuOpen(true)}
            />
        </div>
    );
}

/** Phones and tablets: the five places an admin goes most. */
function BottomBar({
    section,
    tasks,
    onMore,
}: {
    section: SectionId;
    tasks: number;
    onMore: () => void;
}) {
    const { go } = useCentre();
    const money: SectionId[] = [
        'finance',
        'transactions',
        'settlements',
        'payouts',
        'refunds',
        'fees',
        'reconciliation',
    ];
    const tabs: {
        label: string;
        icon: typeof Home;
        current: boolean;
        run: () => void;
        badge?: number;
    }[] = [
        {
            label: 'Home',
            icon: Home,
            current: section === 'overview' || section === 'activity',
            run: () => go('overview'),
        },
        {
            label: 'Tasks',
            icon: ClipboardCheck,
            current: section === 'approvals',
            run: () => go('approvals'),
            badge: tasks,
        },
        {
            label: 'Orders',
            icon: ShoppingBag,
            current: section === 'orders',
            run: () => go('orders'),
        },
        {
            label: 'Money',
            icon: Landmark,
            current: money.includes(section),
            run: () => go('finance'),
        },
        {
            label: 'More',
            icon: LayoutGrid,
            current: false,
            run: onMore,
        },
    ];

    return (
        <nav
            aria-label="Main sections"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
            <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
                {tabs.map((tab) => {
                    const Icon = tab.icon;

                    return (
                        <li key={tab.label}>
                            <button
                                type="button"
                                onClick={tab.run}
                                aria-current={tab.current ? 'page' : undefined}
                                className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset ${tab.current ? 'text-brand' : 'text-slate-600'}`}
                            >
                                {tab.current && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute top-0 h-0.5 w-10 rounded-b-full bg-brand"
                                    />
                                )}
                                <span className="relative">
                                    <Icon
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                    {tab.badge ? (
                                        <span className="absolute -top-1.5 -right-3 min-w-5 rounded-full bg-amber-400 px-1 text-center text-[11px] leading-5 font-bold text-amber-950">
                                            {tab.badge > 99 ? '99+' : tab.badge}
                                            <span className="sr-only">
                                                {' '}
                                                waiting
                                            </span>
                                        </span>
                                    ) : null}
                                </span>
                                {tab.label}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

function NavButton({
    item,
    current,
    compact,
    badge,
    onClick,
}: {
    item: NavItem;
    current: boolean;
    compact: boolean;
    badge?: number;
    onClick: () => void;
}) {
    const Icon = item.icon;
    const button = (
        <button
            type="button"
            aria-current={current ? 'page' : undefined}
            onClick={onClick}
            className={`relative flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-sm font-medium transition-colors lg:min-h-9 ${
                compact ? 'justify-center px-0' : 'px-3'
            } ${
                current
                    ? 'bg-white/12 text-white'
                    : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
            }`}
        >
            {current && (
                <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-sky-400"
                />
            )}
            <Icon
                aria-hidden="true"
                className={`h-[18px] w-[18px] shrink-0 ${current ? 'text-sky-300' : ''}`}
            />
            <span className={compact ? 'sr-only' : 'flex-1 truncate'}>
                {item.label}
            </span>
            {badge ? (
                <span
                    className={
                        compact
                            ? 'absolute top-1 right-3 h-2.5 w-2.5 rounded-full bg-amber-400'
                            : 'min-w-6 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-xs font-bold text-amber-950'
                    }
                >
                    {compact ? <span className="sr-only">{badge}</span> : badge}
                </span>
            ) : null}
        </button>
    );

    return compact ? (
        <Tooltip>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
    ) : (
        button
    );
}

function Bubble({
    label,
    icon: Icon,
    items,
    dot,
    empty,
    footer,
}: {
    label: string;
    icon: typeof Bell;
    items: ShellAlert[];
    dot: string;
    empty: string;
    footer: { text: string; section: SectionId };
}) {
    const { go } = useCentre();
    const tones = {
        warn: 'bg-amber-500',
        bad: 'bg-red-500',
        info: 'bg-sky-500',
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={`${label}, ${items.length}`}
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-page"
                >
                    <Icon aria-hidden="true" className="h-5 w-5" />
                    {items.length > 0 && (
                        <span
                            className={`absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${dot}`}
                        />
                    )}
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-80 max-w-[calc(100vw-1.5rem)] bg-white p-0"
            >
                <div className="border-b border-line px-4 py-3">
                    <p className="text-sm font-semibold">{label}</p>
                </div>
                {items.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-muted-ink">{empty}</p>
                ) : (
                    <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                        {items.map((item) => (
                            <li key={item.id}>
                                <DropdownMenuItem
                                    onSelect={() =>
                                        go(item.section, item.record)
                                    }
                                    className="cursor-pointer items-start gap-2.5 rounded-none px-4 py-3"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${tones[item.tone]}`}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm">
                                            {item.text}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {item.when}
                                            {item.sample ? ' · Sample' : ''}
                                        </span>
                                    </span>
                                </DropdownMenuItem>
                            </li>
                        ))}
                    </ul>
                )}
                <button
                    type="button"
                    onClick={() => go(footer.section)}
                    className="min-h-11 w-full border-t border-line text-sm font-semibold text-brand hover:bg-page"
                >
                    {footer.text}
                </button>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
