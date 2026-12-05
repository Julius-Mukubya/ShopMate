import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    ChevronRight,
    Circle,
    CircleCheck,
    Handshake,
    Package,
    Plus,
    ReceiptText,
    Search,
    Share2,
    Store,
    Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import type { BrokerSection } from '@/components/broker/centre-layout';
import {
    HomeEarningsChart,
    orderLabels,
    orderNeedsAttention,
} from '@/components/broker/orders';
import {
    brokerCard,
    Panel,
    PhotoThumb,
    SummaryCard,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import { Badge, formatDate, orderTone } from '@/components/workspace/ui';
import { earningsByCurrency, formatBrokerMoney as money } from '@/lib/broker';
import type { User } from '@/types/auth';
import type { BrokerOrderItem } from '@/types/broker';

const quickActions = [
    { id: 'find-products', title: 'Find products to sell', icon: Search },
    { id: 'find-suppliers', title: 'Find suppliers', icon: Handshake },
    { id: 'shop', title: 'Share my shop', icon: Share2 },
    { id: 'orders', title: 'View orders', icon: ReceiptText },
    { id: 'earnings', title: 'Check my earnings', icon: Wallet },
] as const;

const checklistStorageKey = 'shopmate.broker.home.checklist';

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
    useEffect(() => {
        setChecklist(
            window.sessionStorage.getItem(checklistStorageKey) !== 'minimized',
        );
    }, []);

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
    const completedSteps = steps.filter((step) => step.completed).length;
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
    const needsAttention = attention.some((item) => item.count > 0);

    return (
        <div className="space-y-4 md:space-y-6">
            <section className="relative isolate overflow-hidden rounded-2xl bg-[#102d59] px-5 py-5 text-white md:px-7 md:py-7">
                <img
                    aria-hidden="true"
                    src="/images/photos/banners/shops.jpg"
                    alt=""
                    loading="lazy"
                    className="absolute inset-y-0 right-0 -z-20 h-full w-2/5 object-cover opacity-15"
                />
                <div
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102d59] via-[#102d59]/95 to-[#102d59]/65"
                />
                <div className="flex items-center gap-3">
                    {user?.avatar ? (
                        <PhotoThumb
                            src={user.avatar}
                            className="size-10 rounded-full"
                        />
                    ) : (
                        <span
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-200 font-bold text-[#102d59]"
                            aria-hidden="true"
                        >
                            {brokerName.trim().charAt(0).toUpperCase() || 'A'}
                        </span>
                    )}
                    <div className="min-w-0">
                        <p className="text-xs font-medium text-sky-200">
                            Your business on Aire
                        </p>
                        <p className="text-sm font-semibold break-words">
                            {brokerName}
                        </p>
                    </div>
                </div>
                <h2 className="mt-4 max-w-xl text-[clamp(1.5rem,4vw,2rem)] leading-tight font-bold">
                    Welcome, {brokerName.trim().split(/\s+/)[0] || 'broker'}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-sky-100">
                    {healthyListings.length > 0
                        ? `You have ${healthyListings.length} ${healthyListings.length === 1 ? 'product' : 'products'} on sale. Check your orders or share an offer to reach more customers.`
                        : 'Start by choosing products from a supplier. Set your selling price, share your link and let the supplier handle delivery.'}
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button
                        className="min-h-11 w-full bg-sky-200 font-semibold text-slate-950 hover:bg-sky-100 sm:w-auto"
                        onClick={() => onSection('find-products')}
                    >
                        <Search aria-hidden="true" className="size-4" /> Find
                        products to sell
                    </Button>
                    <Button
                        className="min-h-11 w-full border border-sky-200/60 bg-white/10 text-white hover:bg-white/20 sm:w-auto"
                        onClick={() => onSection('shop')}
                    >
                        <Store aria-hidden="true" className="size-4" /> View my
                        shop
                    </Button>
                </div>
            </section>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <SummaryCard
                    title="Money earned"
                    value={paid}
                    icon={Wallet}
                    hint="Gross earnings from paid orders"
                    compact
                />
                <SummaryCard
                    title="Orders received"
                    value={String(orders.length)}
                    icon={ReceiptText}
                    compact
                />
                <SummaryCard
                    title="Products on sale"
                    value={String(healthyListings.length)}
                    icon={Package}
                    compact
                />
                <SummaryCard
                    title="Active suppliers"
                    value={String(suppliers.length)}
                    icon={Handshake}
                    compact
                />
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                <section className="order-1 lg:order-2">
                    {needsAttention ? (
                        <Panel title="Needs your attention">
                            <ul className="divide-y divide-line">
                                {attention
                                    .filter((item) => item.count)
                                    .map((item) => (
                                        <li key={item.title}>
                                            <button
                                                type="button"
                                                className="flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                                                onClick={() =>
                                                    onSection(item.section)
                                                }
                                            >
                                                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sky-50 font-bold text-sky-900">
                                                    {item.count}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    {item.title}
                                                </span>
                                                <ChevronRight
                                                    aria-hidden="true"
                                                    className="size-4 shrink-0"
                                                />
                                            </button>
                                        </li>
                                    ))}
                            </ul>
                        </Panel>
                    ) : (
                        <div className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm text-slate-600">
                            <CircleCheck
                                aria-hidden="true"
                                className="size-4 shrink-0 text-emerald-700"
                            />
                            <p>
                                You’re all caught up. Find a supplier to start
                                building your shop.
                            </p>
                        </div>
                    )}
                </section>
                <div className="order-2 lg:order-1">
                    <Panel title="Quick actions">
                        <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
                            {quickActions.map((action) => (
                                <button
                                    className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-line px-1.5 py-2 text-center text-[10px] leading-tight font-semibold hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 min-[640px]:text-xs"
                                    type="button"
                                    key={action.id}
                                    onClick={() => onSection(action.id)}
                                >
                                    <action.icon
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-sky-800"
                                    />
                                    <span className="whitespace-nowrap">
                                        {action.title}
                                    </span>
                                </button>
                            ))}
                            {canSell && (
                                <Link
                                    href="/seller/products/create"
                                    className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-line px-1.5 py-2 text-center text-[10px] leading-tight font-semibold hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 min-[640px]:text-xs"
                                >
                                    <Plus
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-sky-800"
                                    />
                                    <span className="whitespace-nowrap">
                                        Add my own product
                                    </span>
                                </Link>
                            )}
                        </div>
                    </Panel>
                </div>
            </div>

            <section className={`${brokerCard} p-4 sm:p-5`}>
                <div className="flex min-h-11 items-center justify-between gap-2">
                    <span className="min-w-0 truncate">Getting started</span>
                    <button
                        type="button"
                        aria-expanded={checklist}
                        onClick={() => {
                            const next = !checklist;
                            setChecklist(next);
                            window.sessionStorage.setItem(
                                checklistStorageKey,
                                next ? 'expanded' : 'minimized',
                            );
                        }}
                        className="shrink-0 text-xs font-medium whitespace-nowrap text-sky-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:text-sm"
                    >
                        {completedSteps} of {steps.length} ·{' '}
                        {checklist ? 'Minimise' : 'Expand'}
                    </button>
                </div>
                <div
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label="Getting started progress"
                    aria-valuemin={0}
                    aria-valuemax={steps.length}
                    aria-valuenow={completedSteps}
                >
                    <div
                        className="h-full rounded-full bg-sky-700 motion-safe:transition-[width] motion-safe:duration-300 motion-reduce:transition-none"
                        style={{
                            width: `${(completedSteps / steps.length) * 100}%`,
                        }}
                    />
                </div>
                <div
                    aria-hidden={!checklist}
                    className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 motion-reduce:transition-none ${checklist ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                >
                    <ul className="mt-2 grid min-h-0 gap-1 overflow-hidden md:grid-cols-2">
                        {steps.map((step) => (
                            <li key={step.title}>
                                <button
                                    type="button"
                                    tabIndex={checklist ? 0 : -1}
                                    className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                                    onClick={() => onSection(step.section)}
                                >
                                    {step.completed ? (
                                        <Check
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-emerald-700"
                                        />
                                    ) : (
                                        <Circle
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-slate-400"
                                        />
                                    )}
                                    <span className="sr-only">
                                        {step.completed
                                            ? 'Completed: '
                                            : 'Remaining: '}
                                    </span>
                                    <span
                                        className={
                                            step.completed
                                                ? 'text-slate-500 line-through'
                                                : ''
                                        }
                                    >
                                        {step.title}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="space-y-3">
                <div className="flex flex-nowrap items-center justify-between gap-2">
                    <h2 className="min-w-0 text-lg font-bold">Recent orders</h2>
                    <Button
                        variant="outline"
                        className="min-h-9 shrink-0 px-2.5 text-xs sm:min-h-11 sm:px-4 sm:text-sm"
                        onClick={() => onSection('orders')}
                    >
                        View all orders{' '}
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Button>
                </div>
                {orders.length ? (
                    <>
                        <div className="hidden overflow-hidden rounded-2xl border border-line bg-white md:block">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-xs text-slate-600">
                                    <tr>
                                        <th scope="col" className="px-4 py-3">
                                            Order
                                        </th>
                                        <th scope="col" className="px-4 py-3">
                                            Customer / product
                                        </th>
                                        <th scope="col" className="px-4 py-3">
                                            Amount
                                        </th>
                                        <th scope="col" className="px-4 py-3">
                                            Date
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {orders.slice(0, 5).map((order) => (
                                        <tr key={order.id}>
                                            <td className="px-4 py-3">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onOrder(order.id)
                                                    }
                                                    className="font-semibold text-sky-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                                                >
                                                    {order.orderNumber}
                                                </button>
                                                <div className="mt-1">
                                                    <Badge
                                                        tone={orderTone(
                                                            order.status,
                                                        )}
                                                    >
                                                        {
                                                            orderLabels[
                                                                order.status
                                                            ]
                                                        }
                                                    </Badge>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold">
                                                    {order.buyerName}
                                                </p>
                                                <p className="text-xs text-slate-600">
                                                    {order.productName}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 font-semibold tabular-nums">
                                                {money(
                                                    order.grossAmount,
                                                    order.currency,
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {formatDate(order.createdAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <ul className="space-y-2 md:hidden">
                            {orders.slice(0, 3).map((order) => (
                                <li key={order.id}>
                                    <button
                                        type="button"
                                        onClick={() => onOrder(order.id)}
                                        className="w-full rounded-xl border border-line bg-white p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                                    >
                                        <span className="flex items-center justify-between gap-2">
                                            <span className="font-semibold">
                                                {order.orderNumber}
                                            </span>
                                            <Badge
                                                tone={orderTone(order.status)}
                                            >
                                                {orderLabels[order.status]}
                                            </Badge>
                                        </span>
                                        <span className="mt-2 block truncate text-sm">
                                            {order.buyerName} ·{' '}
                                            {order.productName}
                                        </span>
                                        <span className="mt-2 flex justify-between gap-2 text-xs text-slate-600">
                                            <span className="font-semibold text-slate-900 tabular-nums">
                                                {money(
                                                    order.grossAmount,
                                                    order.currency,
                                                )}
                                            </span>
                                            <span>
                                                {formatDate(order.createdAt)}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center">
                        <ReceiptText
                            aria-hidden="true"
                            className="size-5 text-slate-500"
                        />
                        <p className="text-sm text-slate-600">
                            Your first order will appear here...
                        </p>
                    </div>
                )}
            </section>
            <HomeEarningsChart orders={orders} />
        </div>
    );
}
