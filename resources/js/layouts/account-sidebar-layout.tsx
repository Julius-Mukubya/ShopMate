import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    ChevronRight,
    CircleHelp,
    Flag,
    Megaphone,
    ClipboardList,
    Handshake,
    Heart,
    LayoutDashboard,
    MapPin,
    MessageSquare,
    Package,
    Palette,
    Settings,
    Shield,
    ShoppingCart,
    Store,
} from 'lucide-react';
import type { ReactNode } from 'react';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import SellerShell from '@/components/seller/seller-shell';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import SettingsTabs from '@/components/supplier/settings/settings-tabs';
import type { SettingsTab } from '@/components/supplier/settings/settings-tabs';

type NavItem = {
    label: string;
    href: string;
    icon: ReactNode;
    badge?: number;
};

type Props = {
    breadcrumbLabel: string;
    orderCount?: number;
    children: ReactNode;
};

export default function AccountSidebarLayout({
    breadcrumbLabel,
    orderCount,
    children,
}: Props) {
    const page = usePage<{
        auth?: { user?: { role?: string } | null };
        workspace?: 'customer' | 'seller' | 'broker' | 'admin';
        cartCount?: number;
        canOrder?: boolean;
        ordersHref?: string | null;
        wishlistCount?: number;
        announcements?: { unread: number };
    }>();
    const currentPath = page.url.split('?')[0];
    const role = page.props.auth?.user?.role;
    const cartCount = page.props.cartCount ?? 0;
    const canOrder = page.props.canOrder ?? true;
    const ordersHref = page.props.ordersHref ?? '/orders';
    const wishlistCount = page.props.wishlistCount ?? 0;
    const hasWorkspace = role && role !== 'customer';

    const myAccountItems: NavItem[] = [
        ...(page.props.ordersHref === null
            ? []
            : [
                  {
                      label: 'My Orders',
                      href: ordersHref,
                      icon: <Package className="h-4 w-4 shrink-0" />,
                      badge: canOrder ? orderCount : undefined,
                  },
              ]),
        ...(canOrder
            ? [
                  {
                      label: 'Shopping Cart',
                      href: '/cart',
                      icon: <ShoppingCart className="h-4 w-4 shrink-0" />,
                      badge: cartCount,
                  },
              ]
            : []),
        {
            label: 'Wishlist',
            href: '/wishlist',
            icon: <Heart className="h-4 w-4 shrink-0" />,
            badge: wishlistCount,
        },
        {
            label: 'Account Settings',
            href: '/settings/profile',
            icon: <Settings className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Addresses',
            href: '/settings/addresses',
            icon: <MapPin className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Messages',
            href: '/messages',
            icon: <MessageSquare className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Notifications',
            href: '/notifications/history',
            icon: <Bell className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Notification settings',
            href: '/settings/notifications',
            icon: <Settings className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Announcements',
            href: '/announcements',
            icon: <Megaphone className="h-4 w-4 shrink-0" />,
            badge: page.props.announcements?.unread ?? 0,
        },
        {
            label: 'Support tickets',
            href: '/support',
            icon: <CircleHelp className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Report a problem',
            href: '/reports',
            icon: <Flag className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Security & Passkeys',
            href: '/settings/security',
            icon: <Shield className="h-4 w-4 shrink-0" />,
        },
        {
            label: 'Appearance',
            href: '/settings/appearance',
            icon: <Palette className="h-4 w-4 shrink-0" />,
        },
    ];

    const tradingItems: NavItem[] = [
        {
            label: 'My Sourcing Requests',
            href: '/requests',
            icon: <ClipboardList className="h-4 w-4 shrink-0" />,
        },
        ...(!hasWorkspace
            ? [
                  {
                      label: 'Sell on Aire',
                      href: '/sell',
                      icon: <Store className="h-4 w-4 shrink-0" />,
                  },
                  {
                      label: 'Become a Broker',
                      href: '/become-broker',
                      icon: <Handshake className="h-4 w-4 shrink-0" />,
                  },
              ]
            : []),
        ...(hasWorkspace
            ? [
                  {
                      label: 'Workspace',
                      href: '/dashboard',
                      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
                  },
              ]
            : []),
    ];

    const renderGroup = (heading: string, items: NavItem[]) => (
        <div>
            <p className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                {heading}
            </p>
            <nav className="space-y-1">
                {items.map((item) => {
                    const isActive =
                        currentPath === item.href ||
                        currentPath.startsWith(`${item.href}/`);

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`relative flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                                isActive
                                    ? 'bg-accent font-semibold text-primary'
                                    : 'font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                        >
                            {isActive && (
                                <span
                                    aria-hidden="true"
                                    className="absolute top-1.5 bottom-1.5 left-0 w-1 rounded-r-full bg-primary"
                                />
                            )}
                            <span className="flex items-center gap-3">
                                <span
                                    className={
                                        isActive
                                            ? 'text-primary'
                                            : 'text-gray-400'
                                    }
                                >
                                    {item.icon}
                                </span>
                                <span>{item.label}</span>
                            </span>
                            {typeof item.badge === 'number' &&
                                item.badge > 0 && (
                                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                                        {item.badge}
                                    </span>
                                )}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );

    const allNavItems = [...myAccountItems, ...tradingItems];

    // Sellers keep their own sidebar and top bar while they change settings.
    if (
        page.props.workspace === 'seller' &&
        currentPath.startsWith('/settings/')
    ) {
        const active: SettingsTab = currentPath.startsWith('/settings/security')
            ? 'security'
            : currentPath.startsWith('/settings/appearance')
              ? 'appearance'
              : 'profile';

        return (
            <SellerShell
                title="Settings"
                subtitle={breadcrumbLabel}
                active="account"
            >
                <SettingsTabs active={active} />
                <div className="mx-auto max-w-3xl space-y-6">{children}</div>
            </SellerShell>
        );
    }

    if (
        page.props.workspace === 'admin' &&
        currentPath.startsWith('/settings/')
    ) {
        const tabs = [
            ['Personal profile', '/settings/profile'],
            ['Notifications', '/settings/notifications'],
            ['Security and password', '/settings/security'],
            ['Appearance', '/settings/appearance'],
        ] as const;
        const home =
            role === 'operations'
                ? '/admin/operations'
                : role === 'support'
                  ? '/admin/support'
                  : role === 'finance'
                    ? '/admin/finance'
                    : '/admin/dashboard';

        return (
            <div className="min-h-screen bg-gray-50">
                <header className="border-b border-gray-200 bg-white">
                    <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
                        <Link
                            href={home}
                            className="text-sm font-semibold text-primary"
                        >
                            ← Back to Admin Centre
                        </Link>
                        <span className="text-sm font-medium text-gray-600">
                            Account settings
                        </span>
                    </div>
                </header>
                <main className="mx-auto max-w-3xl px-4 py-5">
                    <nav
                        aria-label="Settings"
                        className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-gray-200 px-4"
                    >
                        {tabs.map(([label, href]) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={
                                    currentPath.startsWith(href)
                                        ? 'page'
                                        : undefined
                                }
                                className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${currentPath.startsWith(href) ? 'border-primary text-primary' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <div className="space-y-6">{children}</div>
                </main>
            </div>
        );
    }

    if (
        page.props.workspace === 'broker' &&
        currentPath.startsWith('/settings/')
    ) {
        const tabs = [
            ['Personal profile', '/settings/profile'],
            ['Addresses', '/settings/addresses'],
            ['Notifications', '/settings/notifications'],
            ['Security and password', '/settings/security'],
            ['Appearance', '/settings/appearance'],
        ] as const;

        return (
            <BrokerCentreLayout section="settings" title="Settings">
                <nav
                    aria-label="Settings"
                    className="-mx-3 mb-5 flex gap-1 overflow-x-auto border-b border-line px-3 sm:mx-0 sm:px-0"
                >
                    {tabs.map(([label, href]) => (
                        <Link
                            key={href}
                            href={href}
                            aria-current={
                                currentPath.startsWith(href)
                                    ? 'page'
                                    : undefined
                            }
                            className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${currentPath.startsWith(href) ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'}`}
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <div className="mx-auto max-w-3xl space-y-6">{children}</div>
            </BrokerCentreLayout>
        );
    }

    return (
        <StorefrontPageLayout>
            <div className="min-h-[calc(100vh-12rem)] bg-gray-50 py-4 sm:py-8">
                <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:gap-6 sm:px-6 lg:flex-row lg:items-start lg:px-8">
                    <nav
                        aria-label="Account navigation"
                        className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 lg:hidden [&::-webkit-scrollbar]:hidden"
                    >
                        {allNavItems.map((item) => {
                            const isActive =
                                currentPath === item.href ||
                                currentPath.startsWith(`${item.href}/`);

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                                        isActive
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100'
                                    }`}
                                >
                                    {item.icon}
                                    <span>{item.label}</span>
                                    {typeof item.badge === 'number' &&
                                        item.badge > 0 && (
                                            <span
                                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                                    isActive
                                                        ? 'bg-white text-primary'
                                                        : 'bg-primary text-primary-foreground'
                                                }`}
                                            >
                                                {item.badge}
                                            </span>
                                        )}
                                </Link>
                            );
                        })}
                    </nav>

                    <aside className="hidden w-72 shrink-0 lg:sticky lg:top-6 lg:block">
                        <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
                            {renderGroup('MY ACCOUNT', myAccountItems)}
                            <div className="border-t border-gray-100" />
                            {renderGroup('TRADING & SOURCING', tradingItems)}
                        </div>
                    </aside>

                    <div className="min-w-0 flex-1 space-y-6">
                        <nav
                            aria-label="Breadcrumb"
                            className="flex items-center gap-2 border-b border-gray-200 pb-3 text-sm"
                        >
                            <Link
                                href="/"
                                className="text-gray-500 transition-colors hover:text-gray-900"
                            >
                                Home
                            </Link>
                            <ChevronRight className="h-4 w-4 text-gray-400" />
                            <span className="font-medium text-gray-900">
                                {breadcrumbLabel}
                            </span>
                        </nav>

                        {children}
                    </div>
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
