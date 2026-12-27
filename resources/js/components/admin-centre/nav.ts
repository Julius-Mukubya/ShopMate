import {
    Activity,
    AlertTriangle,
    BadgeCheck,
    BarChart3,
    Bell,
    BookOpen,
    Boxes,
    ClipboardList,
    FileClock,
    FolderTree,
    Handshake,
    HeartPulse,
    Home,
    Landmark,
    LineChart,
    LayoutDashboard,
    LifeBuoy,
    Megaphone,
    Package,
    Percent,
    Receipt,
    RotateCcw,
    Scale,
    Settings,
    ShieldAlert,
    ShoppingBag,
    Star,
    Store,
    Truck,
    UserCog,
    Users,
    Wallet,
    Warehouse,
    Flag,
    ArrowLeftRight,
    CircleDollarSign,
    KeyRound,
    UserCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Every page of the Super Admin Centre, as it appears in ?section=. */
export type SectionId =
    | 'guide'
    | 'overview'
    | 'activity'
    | 'approvals'
    | 'users'
    | 'suppliers'
    | 'brokers'
    | 'broker-listings'
    | 'shops'
    | 'verification'
    | 'products'
    | 'categories'
    | 'inventory'
    | 'orders'
    | 'deliveries'
    | 'requests'
    | 'disputes'
    | 'finance'
    | 'transactions'
    | 'settlements'
    | 'ledger'
    | 'payouts'
    | 'refunds'
    | 'fees'
    | 'commission'
    | 'commission-rules'
    | 'commission-collection'
    | 'reconciliation'
    | 'tax-rates'
    | 'currencies'
    | 'analytics'
    | 'bi'
    | 'campaigns'
    | 'coupons'
    | 'gift-cards'
    | 'homepage'
    | 'moderation'
    | 'reviews'
    | 'notifications'
    | 'announcements'
    | 'support'
    | 'reported'
    | 'admins'
    | 'roles'
    | 'audit'
    | 'health'
    | 'settings'
    | 'account';

export type NavItem = {
    id: SectionId;
    label: string;
    icon: LucideIcon;
    /** One line under the page title. */
    description: string;
    /** The page shows real records (all of it, or part of it). */
    live?: boolean;
};

export type NavGroup = { title: string; items: NavItem[] };

export const navGroups: NavGroup[] = [
    {
        title: 'Home',
        items: [
            {
                id: 'guide',
                label: 'System Guide',
                icon: BookOpen,
                description: 'How every page works, with examples.',
            },
            {
                id: 'overview',
                label: 'Overview',
                icon: LayoutDashboard,
                description: 'How the whole marketplace is doing today.',
                live: true,
            },
            {
                id: 'activity',
                label: 'Activity Centre',
                icon: Activity,
                description: 'Everything happening across the marketplace.',
            },
        ],
    },
    {
        title: 'Work',
        items: [
            {
                id: 'approvals',
                label: 'Tasks and approvals',
                icon: AlertTriangle,
                description:
                    'Everything waiting for your decision, most urgent first.',
                live: true,
            },
            {
                id: 'orders',
                label: 'Orders',
                icon: ShoppingBag,
                description: 'Every order from payment to settlement.',
                live: true,
            },
            {
                id: 'deliveries',
                label: 'Deliveries',
                icon: Truck,
                description: 'Deliveries arranged by suppliers.',
            },
            {
                id: 'requests',
                label: 'Buyer Requests',
                icon: ClipboardList,
                description: 'What buyers asked for and the offers they got.',
            },
            {
                id: 'disputes',
                label: 'Returns and Disputes',
                icon: Scale,
                description: 'Cases, returns and their resolution.',
            },
        ],
    },
    {
        title: 'People and Shops',
        items: [
            {
                id: 'users',
                label: 'Users',
                icon: Users,
                description: 'Every account, whatever it does on the platform.',
                live: true,
            },
            {
                id: 'suppliers',
                label: 'Suppliers',
                icon: Warehouse,
                description: 'Businesses that own products and stock.',
            },
            {
                id: 'brokers',
                label: 'Brokers',
                icon: Handshake,
                description:
                    'Brokers, their supplier partnerships and delegated access.',
            },
            {
                id: 'broker-listings',
                label: 'Broker Listings',
                icon: Handshake,
                description:
                    'Which brokers sell which product, on what terms, and which products are full.',
            },
            {
                id: 'shops',
                label: 'Shops',
                icon: Store,
                description: 'Every storefront on the marketplace.',
            },
            {
                id: 'verification',
                label: 'Verification',
                icon: BadgeCheck,
                description: 'Applications, documents and trust badges.',
                live: true,
            },
        ],
    },
    {
        title: 'Catalogue',
        items: [
            {
                id: 'products',
                label: 'Products',
                icon: Package,
                description:
                    'Every product, who owns it and who sells it, and moderation.',
                live: true,
            },
            {
                id: 'categories',
                label: 'Categories and Attributes',
                icon: FolderTree,
                description:
                    'The catalogue tree and what each category asks for.',
            },
            {
                id: 'inventory',
                label: 'Inventory Oversight',
                icon: Boxes,
                description: 'Stock across all suppliers, counted once.',
            },
        ],
    },
    {
        title: 'Money',
        items: [
            {
                id: 'finance',
                label: 'Financial Overview',
                icon: Landmark,
                description:
                    'Whose money is whose, and the reports finance needs.',
            },
            {
                id: 'transactions',
                label: 'Transactions',
                icon: ArrowLeftRight,
                description: 'Every payment and refund with the provider.',
            },
            {
                id: 'settlements',
                label: 'Settlements',
                icon: CircleDollarSign,
                description: 'What each supplier and broker is owed per order.',
            },
            {
                id: 'ledger',
                label: 'Earnings Ledger',
                icon: BookOpen,
                description: 'Every share earned and refunded, never edited.',
            },
            {
                id: 'payouts',
                label: 'Payouts',
                icon: Wallet,
                description: 'Requests to withdraw money.',
                live: true,
            },
            {
                id: 'refunds',
                label: 'Refunds',
                icon: RotateCcw,
                description: 'Money returned to customers.',
            },
            {
                id: 'commission',
                label: 'Commission',
                icon: CircleDollarSign,
                description:
                    'Commission charged, waived, collected and still owed.',
                live: true,
            },
            {
                id: 'commission-rules',
                label: 'Commission Rules',
                icon: Percent,
                description:
                    'Waivers and rates by supplier, district, category or product.',
                live: true,
            },
            {
                id: 'commission-collection',
                label: 'Commission Collection',
                icon: Wallet,
                description: 'What shops owe on cash orders.',
                live: true,
            },
            {
                id: 'fees',
                label: 'Fees and Commissions',
                icon: Percent,
                description: 'Charges and commercial policies.',
                live: true,
            },
            {
                id: 'reconciliation',
                label: 'Reconciliation',
                icon: Receipt,
                description: 'Where our records and the provider’s disagree.',
            },
            {
                id: 'tax-rates',
                label: 'Tax Rates',
                icon: Receipt,
                description: 'Admin-configured tax and VAT rules.',
            },
            {
                id: 'currencies',
                label: 'Currencies',
                icon: Receipt,
                description: 'Supported currencies and exchange rates.',
            },
        ],
    },
    {
        title: 'Marketing and Content',
        items: [
            {
                id: 'bi',
                label: 'Aire BI',
                icon: LineChart,
                description:
                    'Business intelligence and market analytics for the whole marketplace.',
            },
            {
                id: 'analytics',
                label: 'Analytics',
                icon: BarChart3,
                description:
                    'Growth, customers, sellers, products and operations.',
            },
            {
                id: 'campaigns',
                label: 'Campaigns and Promotions',
                icon: Megaphone,
                description: 'Campaigns, codes and who pays for discounts.',
            },
            {
                id: 'coupons',
                label: 'Coupons & Promo Codes',
                icon: Megaphone,
                description: 'Checkout discount codes (percentage or fixed).',
            },
            {
                id: 'gift-cards',
                label: 'Gift Cards',
                icon: Megaphone,
                description: 'Prepaid store-credit balances.',
            },
            {
                id: 'homepage',
                label: 'Homepage Management',
                icon: Home,
                description:
                    'Banners, featured products and shops, and featured campaigns.',
            },
            {
                id: 'moderation',
                label: 'Content Moderation',
                icon: ShieldAlert,
                description: 'Reported content and risk signals.',
            },
            {
                id: 'reviews',
                label: 'Reviews and Ratings',
                icon: Star,
                description: 'Product and shop reviews.',
            },
        ],
    },
    {
        title: 'Messages and Support',
        items: [
            {
                id: 'notifications',
                label: 'Notifications',
                icon: Bell,
                description: 'What people are told, and when.',
            },
            {
                id: 'announcements',
                label: 'Announcements',
                icon: Megaphone,
                description: 'Messages to groups of users.',
            },
            {
                id: 'support',
                label: 'Support Tickets',
                icon: LifeBuoy,
                description: 'Questions and problems from users.',
                live: true,
            },
            {
                id: 'reported',
                label: 'Reported Issues',
                icon: Flag,
                description: 'Everything reported by users, in one list.',
            },
        ],
    },
    {
        title: 'Platform',
        items: [
            {
                id: 'admins',
                label: 'Administrators',
                icon: UserCog,
                description: 'The people who run the platform.',
                live: true,
            },
            {
                id: 'roles',
                label: 'Roles and Permissions',
                icon: KeyRound,
                description: 'What each admin role may do.',
            },
            {
                id: 'audit',
                label: 'Audit Logs',
                icon: FileClock,
                description: 'Who did what, when and why.',
                live: true,
            },
            {
                id: 'health',
                label: 'System Health',
                icon: HeartPulse,
                description: 'Services, jobs and incidents.',
            },
            {
                id: 'settings',
                label: 'Platform Settings',
                icon: Settings,
                description: 'How the marketplace is set up.',
                live: true,
            },
        ],
    },
];

/** Groups folded away until someone opens them, to keep the sidebar short. */
export const foldedGroups = [
    'Marketing and Content',
    'Messages and Support',
    'Platform',
];

export const accountItem: NavItem = {
    id: 'account',
    label: 'My account',
    icon: UserCircle,
    description: 'Your profile, password and preferences.',
    live: true,
};

export const allItems: NavItem[] = [
    ...navGroups.flatMap((group) => group.items),
    accountItem,
];

export const itemOf = (id: SectionId) =>
    allItems.find((item) => item.id === id) ??
    allItems.find((item) => item.id === 'overview')!;

export const groupOf = (id: SectionId) =>
    navGroups.find((group) => group.items.some((item) => item.id === id));

/** Older ?section= values from the previous admin dashboard. */
export const legacySections: Record<string, SectionId> = {
    catalog: 'products',
};

export const isSection = (value: string | null): value is SectionId =>
    value !== null && allItems.some((item) => item.id === value);
