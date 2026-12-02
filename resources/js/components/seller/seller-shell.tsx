import { Head } from '@inertiajs/react';
import {
    Handshake,
    LayoutDashboard,
    Megaphone,
    MessageSquare,
    Package,
    Settings,
    ShoppingBag,
    Star,
} from 'lucide-react';
import type { ReactNode } from 'react';
import WorkspaceShell from '@/components/workspace/workspace-shell';
import type { WorkspaceNavItem } from '@/components/workspace/workspace-shell';

/** Parts of the "My Shop" page, switched without leaving it. */
export type SellerView =
    | 'Overview'
    | 'Orders'
    | 'Brokers'
    | 'Messages'
    | 'Reviews'
    | 'Settings';

export type SellerSection =
    | 'overview'
    | 'orders'
    | 'products'
    | 'campaigns'
    | 'brokers'
    | 'messages'
    | 'reviews'
    | 'settings';

const shopViews: Record<string, SellerView> = {
    overview: 'Overview',
    orders: 'Orders',
    brokers: 'Brokers',
    messages: 'Messages',
    reviews: 'Reviews',
    settings: 'Settings',
};

const menu: {
    id: SellerSection;
    label: string;
    icon: WorkspaceNavItem<SellerSection>['icon'];
    page?: string;
}[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    {
        id: 'products',
        label: 'Products',
        icon: Package,
        page: '/seller/products',
    },
    {
        id: 'campaigns',
        label: 'Campaigns',
        icon: Megaphone,
        page: '/seller/campaigns',
    },
    { id: 'brokers', label: 'Brokers', icon: Handshake },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'settings', label: 'Shop settings', icon: Settings },
];

/**
 * Every seller page: the shared dashboard sidebar with the shop's parts.
 * On the "My Shop" page (onSelect given) its parts switch in place; from
 * other pages they link back to it.
 */
export default function SellerShell({
    title,
    active,
    subtitle,
    badges = {},
    onSelect,
    children,
}: {
    title: string;
    active: SellerSection;
    subtitle?: string;
    badges?: Partial<Record<SellerSection, number>>;
    onSelect?: (view: SellerView) => void;
    children: ReactNode;
}) {
    const items: WorkspaceNavItem<SellerSection>[] = menu.map((item) => ({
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
    }));

    return (
        <WorkspaceShell
            workspace="Seller"
            items={items}
            active={active}
            onSelect={
                onSelect
                    ? (id) => {
                          const view = shopViews[id];
                          if (view) {
                              onSelect(view);
                          }
                      }
                    : undefined
            }
            title={title}
            subtitle={subtitle}
        >
            <Head title={`${title} — ShopMate`} />
            {children}
        </WorkspaceShell>
    );
}

export const sellerSectionOf = (view: SellerView): SellerSection =>
    view.toLowerCase() as SellerSection;
