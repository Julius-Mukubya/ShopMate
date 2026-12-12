import {
    Check,
    Circle,
    Clock,
    CreditCard,
    ReceiptText,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { productPhoto } from '@/components/broker/catalogue';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import {
    brokerCard,
    fieldClass,
    Panel,
    PhotoThumb,
    SearchField,
    SummaryCard,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Badge,
    formatDate,
    orderTone,
    paymentTone,
    SalesChart,
} from '@/components/workspace/ui';
import { support } from '@/data/footer-content';
import {
    earningsByCurrency,
    formatBrokerMoney as money,
    parseDecimal,
} from '@/lib/broker';
import { EmptyState } from '@/lib/shop';
import type { BrokerOrderItem } from '@/types/broker';

export const orderLabels: Record<BrokerOrderItem['status'], string> = {
    pending_payment: 'Waiting for payment',
    processing: 'Being prepared',
    shipped: 'On the way',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    disputed: 'Disputed',
    needs_attention: 'Needs attention',
};

const paymentLabel = (order: BrokerOrderItem) =>
    order.paymentStatus === 'successful'
        ? 'Paid'
        : order.paymentStatus === 'failed'
          ? 'Payment failed'
          : 'Payment pending';
export const orderNeedsAttention = (order: BrokerOrderItem) =>
    order.status === 'needs_attention' ||
    order.status === 'disputed' ||
    order.paymentStatus === 'failed';

function orderImage(order: BrokerOrderItem, catalogue: BrokerCatalogue) {
    const matching = catalogue.listings.filter(
        (listing) =>
            listing.sellerName === order.sellerName &&
            listing.productName === order.productName,
    );
    const listing = matching.length === 1 ? matching[0] : undefined;
    const id = order.productId ?? listing?.productId;
    return (
        order.image ??
        listing?.image ??
        (id === undefined ? null : productPhoto(id, catalogue.discoverShops))
    );
}

export function OrderCard({
    order,
    catalogue,
    onOpen,
}: {
    order: BrokerOrderItem;
    catalogue: BrokerCatalogue;
    onOpen: () => void;
}) {
    return (
        <article className={`${brokerCard} space-y-3`}>
            <div className="flex items-start gap-3">
                <PhotoThumb
                    src={orderImage(order, catalogue)}
                    className="size-14"
                />
                <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-600">
                        {order.orderNumber} · {formatDate(order.createdAt)}
                    </p>
                    <h3 className="mt-1 font-bold break-words">
                        {order.productName}
                    </h3>
                    <p className="text-sm text-slate-600">
                        {order.quantity}{' '}
                        {order.quantity === 1 ? 'item' : 'items'} ·{' '}
                        {order.sellerName}
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                <Badge tone={orderTone(order.status)}>
                    {orderLabels[order.status]}
                </Badge>
                <Badge tone={paymentTone(order.paymentStatus)}>
                    {paymentLabel(order)}
                </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-sm">
                <div>
                    <dt className="text-slate-600">Order total</dt>
                    <dd className="font-semibold">
                        {money(order.grossAmount, order.currency)}
                    </dd>
                </div>
                <div>
                    <dt className="text-slate-600">
                        {order.paymentStatus === 'successful'
                            ? 'Gross earnings'
                            : 'Estimated gross earnings'}
                    </dt>
                    <dd className="font-semibold text-sky-900">
                        {money(order.brokerEarningAmount, order.currency)}
                    </dd>
                </div>
            </dl>
            <Button variant="outline" className="min-h-11" onClick={onOpen}>
                View order
            </Button>
        </article>
    );
}

function OrderAmounts({ order }: { order: BrokerOrderItem }) {
    return (
        <dl className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-950">
            <div className="flex justify-between gap-3">
                <dt>
                    {order.paymentStatus === 'successful'
                        ? 'Customer paid'
                        : 'Customer order total'}
                </dt>
                <dd className="font-semibold">
                    {money(order.grossAmount, order.currency)}
                </dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>
                    Your{' '}
                    {order.paymentStatus === 'successful' ? '' : 'estimated '}
                    gross earnings
                </dt>
                <dd className="font-semibold">
                    {money(order.brokerEarningAmount, order.currency)}
                </dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>Supplier entitlement</dt>
                <dd>Not available</dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>Deductions and net earnings</dt>
                <dd>Not available</dd>
            </div>
            <p className="text-xs">
                These amounts do not show what can be withdrawn.
            </p>
        </dl>
    );
}

export function OrderDetails({
    order,
    catalogue,
    onClose,
}: {
    order: BrokerOrderItem;
    catalogue: BrokerCatalogue;
    onClose: () => void;
}) {
    const paid = order.paymentStatus === 'successful';
    const preparing = ['processing', 'shipped', 'delivered'].includes(
        order.status,
    );
    const timeline = [
        {
            label: 'Order received',
            done: true,
            detail: formatDate(order.createdAt),
        },
        { label: 'Customer paid', done: paid, detail: paymentLabel(order) },
        { label: 'Supplier preparing order', done: preparing },
        {
            label: 'Order on the way',
            done: ['shipped', 'delivered'].includes(order.status),
        },
        { label: 'Order delivered', done: order.status === 'delivered' },
        {
            label: 'Earnings available for withdrawal',
            done: false,
            detail: 'Withdrawals are paused',
        },
    ];

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Order {order.orderNumber}</DialogTitle>
                    <DialogDescription>
                        {formatDate(order.createdAt)} ·{' '}
                        {orderLabels[order.status]}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex items-start gap-3">
                    <PhotoThumb
                        src={orderImage(order, catalogue)}
                        className="size-16"
                    />
                    <div>
                        <h3 className="font-bold">{order.productName}</h3>
                        <p className="text-sm text-slate-600">
                            Quantity {order.quantity} · Customer{' '}
                            {order.buyerName}
                        </p>
                        <p className="mt-1 text-sm">
                            Fulfilled by <strong>{order.sellerName}</strong>
                        </p>
                    </div>
                </div>
                <ol
                    className="space-y-3 rounded-xl border border-line p-3"
                    aria-label="Order timeline"
                >
                    {timeline.map((step) => (
                        <li key={step.label} className="flex gap-2 text-sm">
                            {step.done ? (
                                <Check
                                    aria-hidden="true"
                                    className="size-5 text-green-700"
                                />
                            ) : (
                                <Circle
                                    aria-hidden="true"
                                    className="size-5 text-slate-400"
                                />
                            )}
                            <div>
                                <span
                                    className={
                                        step.done
                                            ? 'font-semibold'
                                            : 'text-slate-600'
                                    }
                                >
                                    {step.label}
                                </span>
                                {step.detail && (
                                    <p className="text-xs text-slate-600">
                                        {step.detail}
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
                <OrderAmounts order={order} />
                <p className="text-sm text-slate-600">
                    The supplier manages delivery. For help with a delay,
                    cancellation, return or refund, contact support with this
                    order number.
                </p>
                <Button asChild variant="outline" className="min-h-11">
                    <a href={support(`Help with order ${order.orderNumber}`)}>
                        Contact support about this order
                    </a>
                </Button>
            </DialogContent>
        </Dialog>
    );
}

const orderFilters: {
    value: BrokerOrderItem['status'] | 'all';
    label: string;
}[] = [
    { value: 'all', label: 'All' },
    { value: 'pending_payment', label: orderLabels.pending_payment },
    { value: 'processing', label: orderLabels.processing },
    { value: 'shipped', label: orderLabels.shipped },
    { value: 'delivered', label: orderLabels.delivered },
    { value: 'needs_attention', label: orderLabels.needs_attention },
];

/** Orders placed through this broker's listings, from the database. */
export function OrdersView({
    orders,
    catalogue,
    onOpen,
}: {
    orders: BrokerOrderItem[];
    catalogue: BrokerCatalogue;
    onOpen: (id: number) => void;
}) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<BrokerOrderItem['status'] | 'all'>(
        'all',
    );
    const needle = query.trim().toLocaleLowerCase();
    const shown = orders
        .filter((order) => status === 'all' || order.status === status)
        .filter(
            (order) =>
                !needle ||
                [order.orderNumber, order.productName, order.sellerName].some(
                    (value) => value.toLocaleLowerCase().includes(needle),
                ),
        );

    if (orders.length === 0) {
        return (
            <EmptyState title="No orders yet">
                Orders made through your listings appear here once a customer
                buys.
            </EmptyState>
        );
    }

    return (
        <div className="space-y-4">
            <SearchField
                label="Search orders"
                value={query}
                onChange={setQuery}
            />
            <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Filter by status"
            >
                {orderFilters.map((filter) => (
                    <button
                        key={filter.value}
                        type="button"
                        aria-pressed={status === filter.value}
                        onClick={() => setStatus(filter.value)}
                        className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                            status === filter.value
                                ? 'border-brand bg-brand-light text-brand'
                                : 'border-line bg-white'
                        }`}
                    >
                        {filter.label}
                    </button>
                ))}
            </div>
            {shown.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-600">
                    No orders match.
                </p>
            ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {shown.map((order) => (
                        <OrderCard
                            key={order.id}
                            order={order}
                            catalogue={catalogue}
                            onOpen={() => onOpen(order.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

const periods = ['Today', 'This Week', 'This Month', 'Last Month'] as const;
type Period = (typeof periods)[number];
const utcDay = (date: Date) => date.toISOString().slice(0, 10);

const kampalaDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

function dateRange(period: Period) {
    const parts = Object.fromEntries(
        kampalaDate
            .formatToParts(new Date())
            .map(({ type, value }) => [type, value]),
    );
    const today = new Date(
        `${parts.year}-${parts.month}-${parts.day}T00:00:00Z`,
    );
    const start = new Date(today);
    const end = new Date(today);
    if (period === 'This Week')
        start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    if (period === 'This Month' || period === 'Last Month') start.setUTCDate(1);
    if (period === 'Last Month') {
        start.setUTCMonth(start.getUTCMonth() - 1);
        end.setUTCDate(0);
    }
    return { start, end };
}

function periodOrders(orders: BrokerOrderItem[], period: Period) {
    const { start, end } = dateRange(period);
    const first = utcDay(start);
    const last = utcDay(end);
    return orders.filter(
        (order) =>
            order.createdAt !== null &&
            order.createdAt.slice(0, 10) >= first &&
            order.createdAt.slice(0, 10) <= last,
    );
}

export function EarningsTrend({
    orders,
    period,
    action,
}: {
    orders: BrokerOrderItem[];
    period: Period;
    action?: ReactNode;
}) {
    const { start, end } = dateRange(period);
    const totals = new Map<string, number>();
    for (const order of orders) {
        if (
            order.currency === 'UGX' &&
            order.paymentStatus === 'successful' &&
            order.createdAt
        ) {
            const day = order.createdAt.slice(0, 10);
            totals.set(
                day,
                (totals.get(day) ?? 0) +
                    (parseDecimal(order.brokerEarningAmount) ?? 0),
            );
        }
    }
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    const step = days > 14 ? 7 : 1;
    const trend = [];
    for (let offset = 0; offset < days; offset += step) {
        const first = new Date(start);
        first.setUTCDate(start.getUTCDate() + offset);
        let amount = 0;
        for (let day = offset; day < Math.min(offset + step, days); day++) {
            const current = new Date(start);
            current.setUTCDate(start.getUTCDate() + day);
            amount += totals.get(utcDay(current)) ?? 0;
        }
        trend.push({ date: utcDay(first), amount });
    }
    return (
        <SalesChart
            trend={trend}
            title="Gross earnings from paid orders"
            compact={Boolean(action)}
            action={action}
            note={
                step > 1
                    ? 'By week, using the date each order was placed'
                    : 'By day, using the date each order was placed'
            }
        />
    );
}

export function PeriodSelect({
    value,
    onChange,
    compact = false,
}: {
    value: Period;
    onChange: (value: Period) => void;
    compact?: boolean;
}) {
    return (
        <select
            aria-label="Earnings reporting period"
            className={`${fieldClass} min-h-10 ${compact ? 'w-32 shrink-0 text-xs sm:w-36 sm:text-sm' : 'sm:w-44'}`}
            value={value}
            onChange={(event) => onChange(event.target.value as Period)}
        >
            {periods.map((period) => (
                <option key={period}>{period}</option>
            ))}
        </select>
    );
}

function sumLabel(orders: BrokerOrderItem[], kind: 'paid' | 'pending') {
    return (
        earningsByCurrency(orders)
            .map((total) => money(total[kind], total.currency))
            .join(' · ') || money(0)
    );
}

export function EarningsView({
    orders,
    onOpen,
}: {
    orders: BrokerOrderItem[];
    onOpen: (id: number) => void;
}) {
    const [period, setPeriod] = useState<Period>('This Month');
    const [all, setAll] = useState(true);
    const scoped = all ? orders : periodOrders(orders, period);
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600">
                    See what you earned from sales and what is still waiting for
                    payment.
                </p>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <Button
                        className="min-h-11"
                        aria-pressed={all}
                        variant={all ? 'default' : 'outline'}
                        onClick={() => setAll(true)}
                    >
                        All time
                    </Button>
                    <PeriodSelect
                        value={period}
                        onChange={(value) => {
                            setPeriod(value);
                            setAll(false);
                        }}
                    />
                    {all && (
                        <Button
                            variant="outline"
                            className="min-h-11"
                            onClick={() => setAll(false)}
                        >
                            Use period
                        </Button>
                    )}
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <SummaryCard
                    icon={Wallet}
                    title="Money available"
                    value="Unavailable"
                    hint="A withdrawal balance is not available yet."
                />
                <SummaryCard
                    icon={Clock}
                    title="Money pending"
                    value={sumLabel(scoped, 'pending')}
                    hint="Estimated gross earnings from orders awaiting payment."
                />
                <SummaryCard
                    icon={CreditCard}
                    title="Gross earnings from paid orders"
                    value={sumLabel(scoped, 'paid')}
                    hint="Before any applicable deductions."
                />
                <SummaryCard
                    icon={ReceiptText}
                    title="Money withdrawn"
                    value="Unavailable"
                    hint="No withdrawal history is available here."
                />
            </div>
            <Panel
                title="Withdrawals"
                action={<Badge tone="amber">Coming soon</Badge>}
            >
                <p className="text-sm text-slate-600">
                    Withdrawals are paused. Delivery and payment do not by
                    themselves make an order’s earnings available to withdraw.
                    Payment destinations and payout history will appear when
                    withdrawals are supported.
                </p>
                <Button className="mt-3 min-h-11" disabled>
                    Request withdrawal
                </Button>
            </Panel>
            <Panel title="Earnings history">
                {!scoped.length ? (
                    <EmptyState title="No order earnings for this period" />
                ) : (
                    <div className="space-y-2">
                        {scoped.map((order) => (
                            <details
                                className="rounded-xl border border-line p-3"
                                key={order.id}
                            >
                                <summary className="min-h-11 cursor-pointer">
                                    <strong>{order.productName}</strong>
                                    <span className="ml-2 text-sm text-slate-600">
                                        {order.orderNumber} ·{' '}
                                        {formatDate(order.createdAt)} ·{' '}
                                        {paymentLabel(order)}
                                    </span>
                                </summary>
                                <div className="space-y-3 pt-2">
                                    <OrderAmounts order={order} />
                                    <Button
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={() => onOpen(order.id)}
                                    >
                                        View order
                                    </Button>
                                </div>
                            </details>
                        ))}
                    </div>
                )}
            </Panel>
        </div>
    );
}

export function Performance({
    orders,
    onShare,
    onSuppliers,
}: {
    orders: BrokerOrderItem[];
    onShare: () => void;
    onSuppliers: () => void;
}) {
    const [period, setPeriod] = useState<Period>('This Month');
    const scoped = periodOrders(orders, period);
    const topBy = (field: 'productName' | 'sellerName') => {
        const counts = new Map<string, BrokerOrderItem[]>();
        for (const order of scoped) {
            const bucket = counts.get(order[field]) ?? [];
            bucket.push(order);
            counts.set(order[field], bucket);
        }
        return [...counts]
            .sort((a, b) => b[1].length - a[1].length)
            .slice(0, 4);
    };
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                    Find the products and suppliers that brought you the most
                    orders.
                </p>
                <PeriodSelect value={period} onChange={setPeriod} />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <SummaryCard
                    title="Orders received"
                    icon={ReceiptText}
                    value={String(scoped.length)}
                />
                <SummaryCard
                    icon={Wallet}
                    title="Gross earnings from paid orders"
                    value={sumLabel(scoped, 'paid')}
                />
            </div>
            <EarningsTrend orders={scoped} period={period} />
            <div className="grid gap-3 xl:grid-cols-2">
                {(['productName', 'sellerName'] as const).map((field) => (
                    <Panel
                        key={field}
                        title={
                            field === 'productName'
                                ? 'Products with the most orders'
                                : 'Suppliers with the most orders'
                        }
                    >
                        {topBy(field).length ? (
                            <ul className="divide-y divide-line">
                                {topBy(field).map(([name, sales]) => (
                                    <li
                                        key={name}
                                        className="flex flex-wrap justify-between gap-2 py-2 text-sm"
                                    >
                                        <strong>{name}</strong>
                                        <span>
                                            {sales.length}{' '}
                                            {sales.length === 1
                                                ? 'order'
                                                : 'orders'}{' '}
                                            · {sumLabel(sales, 'paid')}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-slate-600">
                                No orders in this period.
                            </p>
                        )}
                        <Button
                            variant="outline"
                            className="mt-3 min-h-11"
                            onClick={
                                field === 'productName' ? onShare : onSuppliers
                            }
                        >
                            {field === 'productName'
                                ? 'Share another product'
                                : 'See my suppliers'}
                        </Button>
                    </Panel>
                ))}
            </div>
            <Panel title="Shop and link activity">
                <p className="text-sm text-slate-600">
                    Product views, shop visitors, repeat customers and sales
                    from specific links require tracking. Those figures are not
                    available yet.
                </p>
            </Panel>
        </div>
    );
}

export function HomeEarningsChart({ orders }: { orders: BrokerOrderItem[] }) {
    const [period, setPeriod] = useState<Period>('This Week');
    return (
        <EarningsTrend
            orders={periodOrders(orders, period)}
            period={period}
            action={
                <PeriodSelect value={period} onChange={setPeriod} compact />
            }
        />
    );
}
