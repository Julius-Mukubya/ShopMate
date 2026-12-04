import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    ChevronRight,
    Circle,
    Handshake,
    Package,
    Plus,
    ReceiptText,
    Search,
    Share2,
    Store,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import type { BrokerSection } from '@/components/broker/centre-layout';
import {
    HomeEarningsChart,
    OrderCard,
    orderNeedsAttention,
} from '@/components/broker/orders';
import {
    brokerCard,
    Panel,
    PhotoThumb,
    SummaryCard,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import { earningsByCurrency, formatBrokerMoney as money } from '@/lib/broker';
import { EmptyState } from '@/lib/shop';
import type { User } from '@/types/auth';
import type { BrokerOrderItem } from '@/types/broker';

const quickActions = [
    { id: 'find-products', title: 'Find products to sell', icon: Search },
    { id: 'find-suppliers', title: 'Find suppliers', icon: Handshake },
    { id: 'shop', title: 'Share my shop', icon: Share2 },
    { id: 'orders', title: 'View orders', icon: ReceiptText },
    { id: 'earnings', title: 'Check my earnings', icon: Wallet },
] as const;

export default function BrokerHome({
    catalogue,
    orders,
    brokerName,
    user,
    canSell,
    sharedCount,
    onSection,
    onOrder,
}: {
    catalogue: BrokerCatalogue;
    orders: BrokerOrderItem[];
    brokerName: string;
    user?: User | null;
    canSell: boolean;
    sharedCount: number;
    onSection: (section: BrokerSection) => void;
    onOrder: (id: number) => void;
}) {
    const [checklist, setChecklist] = useState(true);
    const healthyListings = catalogue.listings.filter(
        (listing) => listing.status === 'active',
    );
    const suppliers = catalogue.applications.filter(
        (application) => application.status === 'approved',
    );
    const pending = catalogue.applications.filter(
        (application) => application.status === 'pending',
    );
    const earnings = earningsByCurrency(orders);
    const paid =
        earnings
            .map((total) => money(total.paid, total.currency))
            .join(' · ') || money(0);
    const steps: {
        title: string;
        completed: boolean;
        section: BrokerSection;
    }[] = [
        {
            title: 'Complete your profile',
            completed: Boolean(user?.name && user.email),
            section: 'settings',
        },
        { title: 'Set up your shop', completed: false, section: 'shop' },
        {
            title: 'Find a supplier',
            completed: suppliers.length > 0,
            section: 'find-suppliers',
        },
        {
            title: 'Choose products to sell',
            completed: catalogue.listings.length > 0,
            section: 'find-products',
        },
        {
            title: 'Set your selling price',
            completed: catalogue.listings.length > 0,
            section: 'products',
        },
        {
            title: 'Share a product this session',
            completed: sharedCount > 0,
            section: 'promote',
        },
        {
            title: 'Receive your first order',
            completed: orders.length > 0,
            section: 'orders',
        },
    ];
    const attention: {
        title: string;
        count: number;
        section: BrokerSection;
    }[] = [
        {
            title: 'Orders need attention',
            count: orders.filter(orderNeedsAttention).length,
            section: 'orders',
        },
        {
            title: 'Listings suspended',
            count: catalogue.listings.filter(
                (listing) => listing.status === 'suspended',
            ).length,
            section: 'products',
        },
        {
            title: 'Applications waiting for approval',
            count: pending.length,
            section: 'suppliers',
        },
        {
            title: 'Approved supplier partnerships',
            count: suppliers.length,
            section: 'suppliers',
        },
    ];

    return (
        <div className="space-y-5">
            <section className="relative isolate overflow-hidden rounded-3xl bg-[#102d59] p-5 text-white sm:p-7 lg:px-8">
                <img
                    aria-hidden="true"
                    src="/images/photos/banners/shops.jpg"
                    alt=""
                    loading="lazy"
                    className="absolute inset-y-0 right-0 -z-20 hidden h-full w-2/5 object-cover opacity-45 sm:block"
                />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102d59] via-[#102d59] to-[#123665]/35"
                />
                <div className="flex items-center gap-3">
                    {user?.avatar ? (
                        <PhotoThumb
                            src={user.avatar}
                            className="size-11 rounded-full"
                        />
                    ) : (
                        <span
                            className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-200 font-bold text-[#102d59]"
                            aria-hidden="true"
                        >
                            {brokerName.trim().charAt(0).toUpperCase() || 'A'}
                        </span>
                    )}
                    <div>
                        <p className="text-xs font-medium text-sky-200">
                            Your business on Aire
                        </p>
                        <p className="font-semibold break-words">
                            {brokerName}
                        </p>
                    </div>
                </div>
                <h2 className="mt-5 max-w-xl text-2xl leading-tight font-bold sm:text-4xl">
                    Welcome, {brokerName.trim().split(/\s+/)[0] || 'broker'}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-sky-100">
                    {healthyListings.length > 0
                        ? `You have ${healthyListings.length} ${healthyListings.length === 1 ? 'product' : 'products'} on sale. Check your orders or share an offer to reach more customers.`
                        : 'Start by choosing products from a supplier. Set your selling price, share your link and let the supplier handle delivery.'}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                    <Button
                        className="min-h-11 bg-sky-200 font-semibold text-slate-950 hover:bg-sky-100"
                        onClick={() => onSection('find-products')}
                    >
                        <Search className="size-4" /> Find products to sell
                    </Button>
                    <Button
                        className="min-h-11 border border-sky-200/60 bg-white/10 text-white hover:bg-white/20"
                        onClick={() => onSection('shop')}
                    >
                        <Store className="size-4" /> View my shop
                    </Button>
                </div>
            </section>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <SummaryCard
                    title="Money earned"
                    value={paid}
                    icon={Wallet}
                    hint="Gross earnings from paid orders"
                />
                <SummaryCard
                    title="Orders received"
                    value={String(orders.length)}
                    icon={ReceiptText}
                />
                <SummaryCard
                    title="Products on sale"
                    value={String(healthyListings.length)}
                    icon={Package}
                />
                <SummaryCard
                    title="Active suppliers"
                    value={String(suppliers.length)}
                    icon={Handshake}
                />
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                <Panel title="Quick actions">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {quickActions.map((action) => (
                            <button
                                className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-line px-3 py-2 text-left text-sm font-semibold hover:bg-sky-50"
                                type="button"
                                key={action.id}
                                onClick={() => onSection(action.id)}
                            >
                                <action.icon
                                    aria-hidden="true"
                                    className="size-5 text-sky-800"
                                />
                                {action.title}
                            </button>
                        ))}
                        {canSell && (
                            <Link
                                href="/seller/products/create"
                                className="flex min-h-20 flex-col items-start justify-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold hover:bg-sky-50"
                            >
                                <Plus
                                    aria-hidden="true"
                                    className="size-5 text-sky-800"
                                />
                                Add my own product
                            </Link>
                        )}
                    </div>
                </Panel>
                <Panel title="Needs your attention">
                    {attention.some((item) => item.count > 0) ? (
                        <ul className="divide-y divide-line">
                            {attention
                                .filter((item) => item.count)
                                .map((item) => (
                                    <li key={item.title}>
                                        <button
                                            type="button"
                                            className="flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm"
                                            onClick={() =>
                                                onSection(item.section)
                                            }
                                        >
                                            <span className="grid size-7 place-items-center rounded-full bg-sky-50 font-bold text-sky-900">
                                                {item.count}
                                            </span>
                                            <span className="flex-1">
                                                {item.title}
                                            </span>
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </button>
                                    </li>
                                ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-slate-600">
                            You’re all caught up. Find a supplier to start
                            building your shop.
                        </p>
                    )}
                </Panel>
            </div>

            <details
                open={checklist}
                onToggle={(event) => setChecklist(event.currentTarget.open)}
                className={brokerCard}
            >
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-bold [&::-webkit-details-marker]:hidden">
                    Getting started{' '}
                    <span className="text-sm font-medium text-sky-800">
                        {steps.filter((step) => step.completed).length} of{' '}
                        {steps.length} complete ·{' '}
                        {checklist ? 'Minimise' : 'Expand'}
                    </span>
                </summary>
                <ul className="grid gap-1 sm:grid-cols-2">
                    {steps.map((step) => (
                        <li key={step.title}>
                            <button
                                type="button"
                                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-50"
                                onClick={() => onSection(step.section)}
                            >
                                {step.completed ? (
                                    <Check
                                        aria-hidden="true"
                                        className="size-4 text-emerald-700"
                                    />
                                ) : (
                                    <Circle
                                        aria-hidden="true"
                                        className="size-4 text-slate-400"
                                    />
                                )}
                                <span className="sr-only">
                                    {step.completed
                                        ? 'Completed: '
                                        : 'Remaining: '}
                                </span>
                                {step.title}
                            </button>
                        </li>
                    ))}
                </ul>
            </details>

            <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">Recent orders</h2>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => onSection('orders')}
                    >
                        View all orders{' '}
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Button>
                </div>
                {orders.length ? (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {orders.slice(0, 3).map((order) => (
                            <OrderCard
                                key={order.id}
                                order={order}
                                catalogue={catalogue}
                                onOpen={() => onOrder(order.id)}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState title="Your first order will appear here">
                        Add an approved product and share its offer link to
                        start selling.
                    </EmptyState>
                )}
            </section>
            <HomeEarningsChart orders={orders} />
        </div>
    );
}
