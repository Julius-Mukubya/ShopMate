import { Head, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Bell,
    Boxes,
    ClipboardList,
    Handshake,
    LayoutDashboard,
    LifeBuoy,
    Megaphone,
    MessageSquare,
    Package,
    Settings,
    ShoppingBag,
    Star,
    Store,
    Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { ClientOnly } from '@/components/supplier/kit';
import SupplierShell from '@/components/supplier/supplier-shell';
import type { SupplierNavGroup } from '@/components/supplier/supplier-shell';

/** Parts of the "My Shop" page, switched without leaving it. */
export type SellerView =
    | 'Overview'
    | 'Orders'
    | 'Brokers'
    | 'Messages'
    | 'Reviews'
    | 'Settings'
    | 'Inventory'
    | 'Finances'
    | 'Analytics'
    | 'Requests'
    | 'Notifications'
    | 'Help'
    | 'Preferences';

export type SellerSection =
    | 'overview'
    | 'orders'
    | 'products'
    | 'inventory'
    | 'campaigns'
    | 'brokers'
    | 'requests'
    | 'analytics'
    | 'finances'
    | 'settings'
    | 'reviews'
    | 'messages'
    | 'notifications'
    | 'account'
    | 'help';

const shopViews: Record<string, SellerView> = {
    overview: 'Overview',
    orders: 'Orders',
    brokers: 'Brokers',
    messages: 'Messages',
    reviews: 'Reviews',
    settings: 'Settings',
    inventory: 'Inventory',
    finances: 'Finances',
    analytics: 'Analytics',
    requests: 'Requests',
    notifications: 'Notifications',
    help: 'Help',
    preferences: 'Preferences',
};

/**
 * Items with a `page` open another page; the rest are views of the seller
 * dashboard. "settings" is the shop settings view, shown as "My Shop".
 */
const menu: {
    title: string;
    items: {
        id: SellerSection;
        label: string;
        icon: typeof Package;
        page?: string;
    }[];
}[] = [
    {
        title: 'Business',
        items: [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            {
                id: 'products',
                label: 'Products',
                icon: Package,
                page: '/seller/products',
            },
            { id: 'orders', label: 'Orders', icon: ShoppingBag },
            { id: 'inventory', label: 'Inventory', icon: Boxes },
        ],
    },
    {
        title: 'Business growth',
        items: [
            { id: 'brokers', label: 'Brokers', icon: Handshake },
            { id: 'requests', label: 'Buyer Requests', icon: ClipboardList },
            {
                id: 'campaigns',
                label: 'Campaigns & Promotions',
                icon: Megaphone,
                page: '/seller/campaigns',
            },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        ],
    },
    {
        title: 'Shop and finances',
        items: [
            { id: 'settings', label: 'My Shop', icon: Store },
            { id: 'finances', label: 'Finances', icon: Wallet },
            { id: 'reviews', label: 'Reviews', icon: Star },
        ],
    },
    {
        title: 'Communication',
        items: [
            { id: 'messages', label: 'Messages', icon: MessageSquare },
            { id: 'notifications', label: 'Notifications', icon: Bell },
        ],
    },
    {
        title: 'Account and support',
        items: [
            {
                id: 'account',
                label: 'Settings',
                icon: Settings,
                page: '/settings/profile',
            },
            { id: 'help', label: 'Help and Support', icon: LifeBuoy },
        ],
    },
];

/**
 * Every seller page: the Seller Centre sidebar and top bar. On the
 * dashboard page (onSelect given) its views switch in place; from other pages
 * they link back to it.
 */
export default function SellerShell({
    title,
    active,
    subtitle,
    badges = {},
    shop,
    unreadMessages,
    onSelect,
    children,
}: {
    title: string;
    active: SellerSection;
    subtitle?: string;
    badges?: Partial<Record<SellerSection, number>>;
    /** The shop's name and logo, when the page knows them. */
    shop?: { name: string; logo?: string | null };
    unreadMessages?: number;
    onSelect?: (view: SellerView) => void;
    children: ReactNode;
}) {
    const { auth } = usePage<{ auth?: { user?: { name: string } | null } }>()
        .props;

    const groups: SupplierNavGroup<SellerSection>[] = menu.map((group) => ({
        title: group.title,
        items: group.items.map((item) => ({
            id: item.id,
            label: item.label,
            icon: item.icon,
            badge: badges[item.id],
            href:
                item.page ??
                (onSelect
                    ? undefined
                    : item.id === 'overview'
                      ? '/seller/dashboard'
                      : `/seller/dashboard?view=${item.id}`),
        })),
    }));

    return (
        <SupplierShell
            groups={groups}
            active={active}
            onSelect={(id) => {
                const view = shopViews[id];

                if (view) {
                    onSelect?.(view);
                }
            }}
            title={title}
            subtitle={subtitle}
            shop={shop ?? { name: auth?.user?.name ?? 'My shop' }}
            unreadMessages={unreadMessages}
            messagesId="messages"
            notificationsId="notifications"
            workspaceName="Seller Centre"
            workspaceRole="Seller"
        >
            <Head title={`${title} — Aire`} />
            <ClientOnly>{children}</ClientOnly>
        </SupplierShell>
    );
}

export const sellerSectionOf = (view: SellerView): SellerSection =>
    view === 'Preferences' ? 'account' : (view.toLowerCase() as SellerSection);
