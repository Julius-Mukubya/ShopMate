import {
    Bell,
    Building2,
    ChartNoAxesCombined,
    CircleHelp,
    ClipboardList,
    Handshake,
    House,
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
} from 'lucide-react';
import type { ReactNode } from 'react';
import SupplierShell from '@/components/supplier/supplier-shell';
import type { SupplierNavGroup } from '@/components/supplier/supplier-shell';

const groups = [
    {
        title: 'My Business',
        items: [
            { id: 'home', label: 'Home', icon: House },
            { id: 'products', label: 'My Products', icon: Package },
            { id: 'orders', label: 'Orders', icon: ReceiptText },
            { id: 'shop', label: 'My Shop', icon: Store },
        ],
    },
    {
        title: 'Find and Sell',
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
        title: 'Grow My Business',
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
        title: 'Money and Communication',
        items: [
            { id: 'earnings', label: 'My Earnings', icon: Wallet },
            { id: 'messages', label: 'Messages', icon: MessageSquare },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'reviews', label: 'Reviews', icon: Star },
        ],
    },
    {
        title: 'Account',
        items: [
            { id: 'settings', label: 'Settings', icon: Settings },
            { id: 'help', label: 'Help and Support', icon: CircleHelp },
        ],
    },
] as const;

const items = groups.flatMap((group) => [...group.items]);
export type BrokerSection = (typeof items)[number]['id'];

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
    title,
    children,
}: {
    section: BrokerSection;
    onSection?: (section: BrokerSection) => void;
    title?: string;
    children: ReactNode;
}) {
    const navigation: SupplierNavGroup<BrokerSection>[] = groups.map(
        (group) => ({
            title: group.title,
            items: group.items.map((item) => ({
                ...item,
                href: brokerSectionHref(item.id),
            })),
        }),
    );
    const label =
        title ?? items.find((item) => item.id === section)?.label ?? 'Home';

    return (
        <SupplierShell
            groups={navigation}
            active={section}
            title={label}
            subtitle={
                section === 'orders'
                    ? 'Track orders made through your broker offers.'
                    : undefined
            }
            shop={{ name: 'Broker Workspace' }}
            messagesId="messages"
            notificationsId="notifications"
            workspaceName="Broker Centre"
            workspaceRole="Broker"
            brandName="Aire"
            externalLink={{
                label: 'Public marketplace',
                href: '/',
                icon: Store,
            }}
            mobileFooterAction={null}
            compactHeader
            headerSearchHref={brokerSectionHref('find-products')}
            notificationsHref={brokerSectionHref('notifications')}
            collapsibleGroups
        >
            {children}
        </SupplierShell>
    );
}
