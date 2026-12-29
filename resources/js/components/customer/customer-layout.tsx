import { Link, usePage } from '@inertiajs/react';
import {
    ClipboardList,
    Handshake,
    Heart,
    LayoutDashboard,
    CircleHelp,
    Megaphone,
    MessageSquare,
    Package,
    Settings,
    Store,
} from 'lucide-react';
import type { ReactNode } from 'react';
import ThemeSwitch from '@/components/customer/theme-switch';
import SupplierShell from '@/components/supplier/supplier-shell';
import type { SupplierNavGroup } from '@/components/supplier/supplier-shell';

type CustomerSection =
    | 'dashboard'
    | 'orders'
    | 'wishlist'
    | 'messages'
    | 'announcements'
    | 'support'
    | 'settings'
    | 'requests'
    | 'sell'
    | 'broker'
    | 'none';

type SharedProps = {
    workspace?: 'customer' | 'seller' | 'broker' | 'admin';
    auth?: { user?: { name: string; role?: string } | null };
    ordersCount?: number;
    wishlistCount?: number;
    announcements?: { unread: number };
};

/** Which part of the shopper's centre a page belongs to, and what its heading says. */
function locate(path: string): { section: CustomerSection; title: string } {
    const is = (prefix: string) =>
        path === prefix || path.startsWith(`${prefix}/`);

    if (is('/account')) return { section: 'dashboard', title: 'Dashboard' };
    if (is('/orders')) return { section: 'orders', title: 'My orders' };
    if (is('/wishlist')) return { section: 'wishlist', title: 'Wishlist' };
    if (is('/messages')) return { section: 'messages', title: 'Messages' };
    if (is('/announcements'))
        return { section: 'announcements', title: 'Announcements' };
    if (is('/support')) return { section: 'support', title: 'Support tickets' };
    if (is('/reports')) return { section: 'none', title: 'Reported issues' };
    if (is('/notifications'))
        return { section: 'none', title: 'Notifications' };
    if (is('/settings'))
        return { section: 'settings', title: 'Account settings' };

    return { section: 'none', title: 'My account' };
}

const settingsTabs = [
    ['Profile', '/settings/profile'],
    ['Addresses', '/settings/addresses'],
    ['Security and passkeys', '/settings/security'],
    ['Notifications', '/settings/notifications'],
] as const;

/**
 * The shopper's centre: the same frame as the supplier and broker centres. It is the layout of every customer page, so
 * it stays in place while the content changes, and moving between sections never redraws the menu or the top bar.
 * Other workspaces draw their own settings pages, so for them this does nothing.
 */
export default function CustomerLayout({ children }: { children: ReactNode }) {
    const page = usePage<SharedProps>();
    const { workspace, auth, ordersCount = 0, wishlistCount = 0 } = page.props;

    if (workspace !== undefined && workspace !== 'customer') {
        return <>{children}</>;
    }

    const path = page.url.split(/[?#]/)[0];
    const { section, title } = locate(path);
    const role = auth?.user?.role;
    const canStartSelling = !role || role === 'customer';

    const groups: SupplierNavGroup<CustomerSection>[] = [
        {
            title: 'My account',
            items: [
                {
                    id: 'dashboard',
                    label: 'Dashboard',
                    icon: LayoutDashboard,
                    href: '/account',
                },
                {
                    id: 'orders',
                    label: 'My orders',
                    icon: Package,
                    href: '/orders',
                    badge: ordersCount,
                },
                {
                    id: 'wishlist',
                    label: 'Wishlist',
                    icon: Heart,
                    href: '/wishlist',
                    badge: wishlistCount,
                },
            ],
        },
        {
            title: 'Messages and help',
            items: [
                {
                    id: 'messages',
                    label: 'Messages',
                    icon: MessageSquare,
                    href: '/messages',
                },
                {
                    id: 'announcements',
                    label: 'Announcements',
                    icon: Megaphone,
                    href: '/announcements',
                    badge: page.props.announcements?.unread ?? 0,
                },
                {
                    id: 'support',
                    label: 'Support tickets',
                    icon: CircleHelp,
                    href: '/support',
                },
            ],
        },
        {
            title: 'Settings',
            items: [
                {
                    id: 'settings',
                    label: 'Account settings',
                    icon: Settings,
                    href: '/settings/profile',
                },
            ],
        },
        {
            title: 'Trading and sourcing',
            items: [
                {
                    id: 'requests',
                    label: 'My sourcing requests',
                    icon: ClipboardList,
                    href: '/requests',
                },
                ...(canStartSelling
                    ? [
                          {
                              id: 'sell' as const,
                              label: 'Sell on Aire',
                              icon: Store,
                              href: '/sell',
                          },
                          {
                              id: 'broker' as const,
                              label: 'Become a broker',
                              icon: Handshake,
                              href: '/become-broker',
                          },
                      ]
                    : []),
            ],
        },
    ];

    return (
        <div className="customer-centre">
            <SupplierShell
                groups={groups}
                active={section}
                title={title}
                shop={{ name: auth?.user?.name ?? 'My account' }}
                messagesId="messages"
                notificationsHref="/notifications/history"
                workspaceName="My Account"
                workspaceRole="Customer"
                brandName="Aire"
                externalLink={{
                    label: 'Continue shopping',
                    href: '/',
                    icon: Store,
                }}
                mobileFooterAction={null}
                compactHeader
                collapsibleGroups
                appearanceLink={false}
                sidebarExtra={(rail) => <ThemeSwitch rail={rail} />}
            >
                {section === 'settings' && (
                    <nav
                        aria-label="Account settings"
                        className="-mx-3 mb-5 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-line px-3 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
                    >
                        {settingsTabs.map(([label, href]) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={
                                    path.startsWith(href) ? 'page' : undefined
                                }
                                className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${path.startsWith(href) ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                )}
                {children}
            </SupplierShell>
        </div>
    );
}
