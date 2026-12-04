import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    ClipboardList,
    Heart,
    LayoutDashboard,
    Package,
    Palette,
    Settings,
    Shield,
    ShoppingCart,
} from 'lucide-react';
import type { ReactNode } from 'react';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import { useAccount } from '@/components/navigation/account-links';
import SellerShell from '@/components/seller/seller-shell';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import SettingsTabs from '@/components/supplier/settings/settings-tabs';
import type { SettingsTab } from '@/components/supplier/settings/settings-tabs';
import type { WorkspaceContext } from '@/types/workspace';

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
        wishlistCount?: number;
        workspaceContext?: WorkspaceContext | null;
    }>();
    const { user, cartCount, brokerLink, canBroker } = useAccount();
    const currentPath = page.url.split('?')[0];
    const wishlistCount = page.props.wishlistCount ?? 0;
    const hasWorkspace =
        user?.role && user.role !== 'customer' && user.role !== 'broker';

    const myAccountItems: NavItem[] = [
        {
            label: 'My Orders',
            href: '/orders',
            icon: <Package className="h-4 w-4 shrink-0" />,
            badge: orderCount,
        },
        {
            label: 'Shopping Cart',
            href: '/cart',
            icon: <ShoppingCart className="h-4 w-4 shrink-0" />,
            badge: cartCount,
        },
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
        {
            label: brokerLink.label,
            href: brokerLink.href,
            icon: <brokerLink.icon className="h-4 w-4 shrink-0" />,
        },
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

    if (canBroker && page.component.startsWith('settings/')) {
        return (
            <BrokerCentreLayout section="settings" title={breadcrumbLabel}>
                <nav
                    className="mb-4 flex flex-wrap gap-2"
                    aria-label="Broker account settings"
                >
                    {[
                        { label: 'Profile', href: '/settings/profile' },
                        { label: 'Security', href: '/settings/security' },
                        { label: 'Appearance', href: '/settings/appearance' },
                    ].map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={
                                currentPath === item.href ? 'page' : undefined
                            }
                            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-sky-50 aria-[current=page]:border-sky-300 aria-[current=page]:bg-sky-50"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
                <div className="max-w-3xl">{children}</div>
            </BrokerCentreLayout>
        );
    }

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
    const canSell =
        page.props.workspaceContext?.canSell ??
        (user?.role === 'seller' || user?.can_sell === true);
    if (canSell && currentPath.startsWith('/settings/')) {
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
