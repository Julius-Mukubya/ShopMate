import { Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    ArrowRight,
    Banknote,
    Boxes,
    Eye,
    FlaskConical,
    Handshake,
    MessageSquare,
    Package,
    PackageX,
    Plus,
    ShoppingBag,
    Truck,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { SellerView } from '@/components/seller/seller-shell';
import {
    AreaChart,
    Donut,
    Sparkline,
    SplitBar,
} from '@/components/supplier/charts';
import { Avatar, card, compactMoney, Table } from '@/components/workspace/ui';
import {
    demoAttention,
    demoOverview,
    demoRecentOrders,
    ranges,
} from '@/data/supplier/demo-overview';
import type { OrderStatusKey, RangeId } from '@/data/supplier/demo-overview';
import { buttonClass, money } from '@/lib/shop';

/** Real figures from the seller's own shop. */
export type LiveFigures = {
    earnings: number;
    grossSales: number;
    paidOrders: number;
    products: number;
    pendingProducts: number;
    rating: number | null;
    reviews: number;
};

const BLUE = '#2563eb';
const SKY = '#0ea5e9';

const statusStyle: Record<
    OrderStatusKey,
    { label: string; pill: string; dot: string }
> = {
    pending: {
        label: 'Pending',
        pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        dot: '#f59e0b',
    },
    processing: {
        label: 'Processing',
        pill: 'bg-sky-50 text-sky-800 ring-sky-600/20',
        dot: SKY,
    },
    shipped: {
        label: 'Shipped',
        pill: 'bg-brand-light text-brand ring-brand/20',
        dot: BLUE,
    },
    delivered: {
        label: 'Delivered',
        pill: 'bg-green-50 text-green-700 ring-green-600/20',
        dot: '#16a34a',
    },
    cancelled: {
        label: 'Cancelled',
        pill: 'bg-gray-100 text-gray-700 ring-gray-500/20',
        dot: '#94a3b8',
    },
};

function StatusPill({ status }: { status: OrderStatusKey }) {
    const style = statusStyle[status];

    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${style.pill}`}
        >
            {style.label}
        </span>
    );
}

/** Marks a section as example data. */
function Sample() {
    return (
        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-800 uppercase">
            Sample
        </span>
    );
}

function Panel({
    title,
    action,
    className = '',
    sample = true,
    flush = false,
    children,
}: {
    title: string;
    action?: ReactNode;
    className?: string;
    sample?: boolean;
    /** No padding around the content, for lists and tables. */
    flush?: boolean;
    children: ReactNode;
}) {
    return (
        <section className={`${card} min-w-0 ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 pt-3 pb-2 sm:px-5 sm:pt-5 sm:pb-3">
                <h2 className="flex items-center gap-2 font-bold">
                    {title}
                    {sample && <Sample />}
                </h2>
                {action}
            </div>
            <div className={flush ? '' : 'px-3 pb-3 sm:px-5 sm:pb-5'}>
                {children}
            </div>
        </section>
    );
}

const linkButton =
    'flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-hover';

function Segmented({
    value,
    onChange,
    label,
    long = false,
}: {
    value: RangeId;
    onChange: (value: RangeId) => void;
    label: string;
    long?: boolean;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line"
        >
            {ranges.map((range) => (
                <button
                    key={range.id}
                    type="button"
                    role="radio"
                    aria-checked={range.id === value}
                    aria-label={range.long}
                    onClick={() => onChange(range.id)}
                    className={`min-h-9 rounded-lg px-2.5 text-sm font-semibold transition-colors sm:px-3 ${
                        range.id === value
                            ? 'bg-brand text-white shadow-sm'
                            : 'text-slate-600 hover:bg-page'
                    }`}
                >
                    {long ? range.long.replace('Last ', '') : range.label}
                </button>
            ))}
        </div>
    );
}

function Growth({
    value,
    suffix,
    since,
}: {
    value: number;
    suffix: string;
    since: string;
}) {
    const up = value >= 0;
    const Arrow = up ? ArrowUpRight : ArrowDownRight;

    return (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs">
            <span
                className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${up ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
            >
                <Arrow aria-hidden="true" className="h-3.5 w-3.5" />
                {up ? '+' : ''}
                {value}
                {suffix}
            </span>
            <span className="hidden text-muted-ink sm:inline">vs {since}</span>
        </p>
    );
}

function Kpi({
    icon: Icon,
    tone,
    label,
    value,
    spark,
    children,
}: {
    icon: LucideIcon;
    tone: string;
    label: string;
    value: ReactNode;
    spark?: { values: number[]; color: string };
    children: ReactNode;
}) {
    return (
        <div className={`${card} flex flex-col gap-1.5 p-3 sm:gap-2 sm:p-5`}>
            <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-xs text-muted-ink sm:text-sm">
                    <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl ${tone}`}
                    >
                        <Icon
                            aria-hidden="true"
                            className="h-4 w-4 sm:h-5 sm:w-5"
                        />
                    </span>
                    {label}
                </span>
                {spark && (
                    <span className="hidden sm:block">
                        <Sparkline values={spark.values} color={spark.color} />
                    </span>
                )}
            </div>
            <p className="text-lg leading-tight font-bold tracking-tight sm:text-2xl">
                {value}
            </p>
            {children}
        </div>
    );
}

/** "750K" or "1.5M", for a chart's side scale. */
const shortAmount = (value: number) =>
    value >= 1_000_000
        ? `${(value / 1_000_000).toFixed(1).replace('.0', '')}M`
        : value >= 1_000
          ? `${Math.round(value / 1_000)}K`
          : String(Math.round(value));

const moneyValue = (amount: number) => (
    <>
        <span className="sm:hidden">{compactMoney(amount)}</span>
        <span className="hidden sm:inline">{money(amount)}</span>
    </>
);

export default function SupplierOverview({
    shopName,
    live,
    open,
}: {
    shopName: string;
    live: LiveFigures;
    open: (view: SellerView) => void;
}) {
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const shopHref = auth?.user ? `/suppliers/${auth.user.id}` : '/suppliers';
    const [range, setRange] = useState<RangeId>('30d');
    const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
    const data = useMemo(() => demoOverview(range), [range]);
    const current = ranges.find((item) => item.id === range) ?? ranges[1];
    const hour = new Date().getHours();
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 17
              ? 'Good afternoon'
              : 'Good evening';
    const statuses = (Object.keys(statusStyle) as OrderStatusKey[]).map(
        (key) => ({
            key,
            label: statusStyle[key].label,
            value: data.orderStatus[key],
            color: statusStyle[key].dot,
        }),
    );
    const brokerShare = Math.round((data.channels.broker / data.revenue) * 100);
    const bestBroker = Math.max(
        ...data.brokers.top.map((entry) => entry.revenue),
        1,
    );
    const attention: {
        label: string;
        count: number;
        icon: LucideIcon;
        tone: string;
        view?: SellerView;
        href?: string;
    }[] = [
        {
            label: 'Orders waiting to be packed',
            count: demoAttention.pendingOrders,
            icon: Truck,
            tone: 'bg-amber-100 text-amber-700',
            view: 'Orders',
        },
        {
            label: 'Products running low',
            count: demoAttention.lowStock,
            icon: AlertTriangle,
            tone: 'bg-amber-100 text-amber-700',
            href: '/seller/products',
        },
        {
            label: 'Products out of stock',
            count: demoAttention.outOfStock,
            icon: PackageX,
            tone: 'bg-red-100 text-red-700',
            href: '/seller/products',
        },
        {
            label: 'Broker requests to answer',
            count: demoAttention.brokerRequests,
            icon: Handshake,
            tone: 'bg-sky-100 text-sky-700',
            view: 'Brokers',
        },
        {
            label: 'Unread messages',
            count: demoAttention.unreadMessages,
            icon: MessageSquare,
            tone: 'bg-sky-100 text-sky-700',
            view: 'Messages',
        },
    ];
    const actions: {
        label: string;
        icon: LucideIcon;
        href?: string;
        view?: SellerView;
    }[] = [
        { label: 'Add a product', icon: Plus, href: '/seller/products/create' },
        { label: 'Manage orders', icon: ShoppingBag, view: 'Orders' },
        { label: 'Update inventory', icon: Boxes, href: '/seller/products' },
        { label: 'Manage brokers', icon: Handshake, view: 'Brokers' },
        { label: 'View my shop', icon: Eye, href: shopHref },
    ];
    const tile =
        'flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold whitespace-nowrap hover:border-brand hover:bg-brand-light active:bg-brand-light sm:min-h-16 sm:flex-col sm:gap-1.5 sm:whitespace-normal sm:p-3 sm:text-center';

    return (
        <div className="space-y-4 sm:space-y-5">
            {/* Welcome */}
            <section className="relative overflow-hidden rounded-2xl border border-sky-100 bg-linear-to-br from-brand-light via-white to-sky-50 p-4 sm:p-6">
                <div className="relative z-10 max-w-xl">
                    <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                        Supplier Centre
                    </p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-[28px]">
                        {greeting}, {shopName}
                    </h2>
                    <p className="mt-1 hidden max-w-md text-sm text-slate-600 sm:block">
                        Sales, orders and brokers for your business, all in one
                        place.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5 sm:mt-4">
                        <label className="sm:hidden">
                            <span className="sr-only">Date range</span>
                            <select
                                value={range}
                                onChange={(event) =>
                                    setRange(event.target.value as RangeId)
                                }
                                className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold"
                            >
                                {ranges.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.long}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="hidden sm:block">
                            <Segmented
                                value={range}
                                onChange={setRange}
                                label="Date range"
                                long
                            />
                        </div>
                        <Link
                            href="/seller/products/create"
                            className={buttonClass}
                        >
                            <Plus aria-hidden="true" className="h-4 w-4" />
                            Add product
                        </Link>
                    </div>
                </div>
                <img
                    src="/images/illustrations/shops/tech.svg"
                    alt=""
                    width={300}
                    height={120}
                    className="pointer-events-none absolute right-0 bottom-0 hidden h-full w-auto [mask-image:linear-gradient(to_right,transparent,black_35%)] lg:block"
                />
            </section>

            {/* Real figures, kept apart from the sample data below. */}
            <section
                aria-label="Live shop figures"
                className="rounded-2xl border border-green-200 bg-green-50/60 p-3 sm:p-4"
            >
                <p className="flex items-center gap-2 text-sm font-semibold">
                    <span
                        className="h-2 w-2 rounded-full bg-green-500"
                        aria-hidden="true"
                    />
                    Live from your shop
                    <span className="text-xs font-normal text-slate-600">
                        Your real figures
                    </span>
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                    {[
                        [
                            'Earnings',
                            money(live.earnings),
                            'After fees, paid orders',
                        ],
                        [
                            'Paid orders',
                            String(live.paidOrders),
                            money(live.grossSales) + ' sales',
                        ],
                        [
                            'Products',
                            String(live.products),
                            live.pendingProducts > 0
                                ? `${live.pendingProducts} waiting for review`
                                : 'All live',
                        ],
                        [
                            'Rating',
                            live.rating === null ? '—' : live.rating.toFixed(1),
                            live.reviews === 0
                                ? 'No reviews yet'
                                : `${live.reviews} ${live.reviews === 1 ? 'review' : 'reviews'}`,
                        ],
                    ].map(([name, value, note]) => (
                        <div key={name} className="min-w-0">
                            <dt className="text-xs text-slate-600">{name}</dt>
                            <dd className="truncate text-lg font-bold tracking-tight">
                                {value}
                            </dd>
                            <dd className="truncate text-xs text-slate-600">
                                {note}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <p
                role="note"
                className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 sm:px-4 sm:py-3 sm:text-sm"
            >
                <FlaskConical
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>
                    <strong>Sample data.</strong> Sections marked “Sample” are
                    examples, not your shop’s real activity.
                </span>
            </p>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
                <Kpi
                    icon={Banknote}
                    tone="bg-brand-light text-brand"
                    label="Total revenue"
                    value={moneyValue(data.revenue)}
                    spark={{ values: data.sparks.revenue, color: BLUE }}
                >
                    <Growth
                        value={data.growth.revenue}
                        suffix="%"
                        since={current.previous}
                    />
                </Kpi>
                <Kpi
                    icon={ShoppingBag}
                    tone="bg-sky-100 text-sky-700"
                    label="Total orders"
                    value={data.orders.toLocaleString('en-UG')}
                    spark={{ values: data.sparks.orders, color: SKY }}
                >
                    <Growth
                        value={data.growth.orders}
                        suffix="%"
                        since={current.previous}
                    />
                </Kpi>
                <Kpi
                    icon={Package}
                    tone="bg-indigo-100 text-indigo-700"
                    label="Active products"
                    value={String(data.activeProducts)}
                >
                    <Growth
                        value={data.growth.products}
                        suffix=" new"
                        since={current.previous}
                    />
                </Kpi>
                <Kpi
                    icon={Users}
                    tone="bg-emerald-100 text-emerald-700"
                    label="Active brokers"
                    value={String(data.activeBrokers)}
                >
                    <Growth
                        value={data.growth.brokers}
                        suffix=" new"
                        since={current.previous}
                    />
                </Kpi>
            </div>

            <div className="grid gap-4 sm:gap-5 xl:grid-cols-3">
                {/* Quick actions */}
                <Panel
                    title="Quick actions"
                    sample={false}
                    className="max-xl:order-2 xl:col-span-3"
                >
                    <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-2.5 sm:overflow-visible sm:px-0 sm:pb-0">
                        {actions.map((action, index) => {
                            const Icon = action.icon;
                            const body = (
                                <>
                                    <Icon
                                        aria-hidden="true"
                                        className="h-5 w-5 text-brand"
                                    />
                                    {action.label}
                                </>
                            );
                            const className = `${tile} ${index === actions.length - 1 ? 'max-sm:col-span-2' : ''}`;

                            return action.href ? (
                                <Link
                                    key={action.label}
                                    href={action.href}
                                    className={className}
                                >
                                    {body}
                                </Link>
                            ) : (
                                <button
                                    key={action.label}
                                    type="button"
                                    onClick={() =>
                                        action.view && open(action.view)
                                    }
                                    className={className}
                                >
                                    {body}
                                </button>
                            );
                        })}
                    </div>
                </Panel>

                {/* Sales performance */}
                <Panel
                    title="Sales performance"
                    className="max-xl:order-3 xl:col-span-2"
                    action={
                        <Segmented
                            value={range}
                            onChange={setRange}
                            label="Chart period"
                        />
                    }
                >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <p className="text-2xl font-bold tracking-tight">
                                {metric === 'revenue'
                                    ? money(data.revenue)
                                    : `${data.orders.toLocaleString('en-UG')} orders`}
                            </p>
                            <Growth
                                value={
                                    metric === 'revenue'
                                        ? data.growth.revenue
                                        : data.growth.orders
                                }
                                suffix="%"
                                since={current.previous}
                            />
                        </div>
                        <div
                            role="radiogroup"
                            aria-label="Chart shows"
                            className="inline-flex rounded-xl bg-page p-1"
                        >
                            {(['revenue', 'orders'] as const).map((key) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="radio"
                                    aria-checked={metric === key}
                                    onClick={() => setMetric(key)}
                                    className={`min-h-9 rounded-lg px-3 text-sm font-semibold capitalize ${
                                        metric === key
                                            ? 'bg-white text-brand shadow-sm'
                                            : 'text-slate-600'
                                    }`}
                                >
                                    {key}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="mt-4">
                        <AreaChart
                            key={`${range}-${metric}`}
                            title={`${metric === 'revenue' ? 'Revenue' : 'Orders'}, ${current.long.toLowerCase()}`}
                            data={data.series.map((point) => ({
                                label: point.label,
                                value: point[metric],
                            }))}
                            color={metric === 'revenue' ? BLUE : SKY}
                            format={(value) =>
                                metric === 'revenue'
                                    ? money(value)
                                    : `${value} orders`
                            }
                            axisFormat={(value) =>
                                metric === 'revenue'
                                    ? shortAmount(value)
                                    : String(Math.round(value))
                            }
                        />
                    </div>
                </Panel>
                {/* Order overview */}
                <Panel
                    title="Order overview"
                    className="max-xl:order-4"
                    action={
                        <button
                            type="button"
                            onClick={() => open('Orders')}
                            className={linkButton}
                        >
                            Orders{' '}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                    }
                >
                    <p className="text-2xl font-bold tracking-tight">
                        {data.orders.toLocaleString('en-UG')}
                        <span className="ml-1.5 text-sm font-medium text-muted-ink">
                            orders · {current.long.toLowerCase()}
                        </span>
                    </p>
                    <div className="mt-3">
                        <SplitBar segments={statuses} />
                    </div>
                    <ul className="mt-4 space-y-2.5">
                        {statuses.map((status) => (
                            <li
                                key={status.key}
                                className="flex items-center gap-3 text-sm"
                            >
                                <span
                                    aria-hidden="true"
                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: status.color }}
                                />
                                <span className="flex-1">{status.label}</span>
                                <span className="font-semibold">
                                    {status.value}
                                </span>
                                <span className="w-10 text-right text-xs text-muted-ink">
                                    {Math.round(
                                        (status.value / data.orders) * 100,
                                    )}
                                    %
                                </span>
                            </li>
                        ))}
                    </ul>
                    <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
                        <div className="rounded-xl bg-page p-3">
                            <dt className="text-xs text-slate-600">
                                Average order
                            </dt>
                            <dd className="mt-0.5 font-bold">
                                {money(
                                    Math.round(
                                        data.revenue / data.orders / 1000,
                                    ) * 1000,
                                )}
                            </dd>
                        </div>
                        <div className="rounded-xl bg-page p-3">
                            <dt className="text-xs text-slate-600">
                                Delivered
                            </dt>
                            <dd className="mt-0.5 font-bold">
                                {Math.round(
                                    (data.orderStatus.delivered / data.orders) *
                                        100,
                                )}
                                %
                            </dd>
                        </div>
                    </dl>
                </Panel>
                {/* Recent orders */}
                <Panel
                    title="Recent orders"
                    flush
                    className="max-xl:order-5 xl:col-span-3"
                    action={
                        <button
                            type="button"
                            onClick={() => open('Orders')}
                            className={`${linkButton} pr-1`}
                        >
                            View all{' '}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                    }
                >
                    <div className="[&>div]:rounded-none [&>div]:border-0 [&>div]:border-t">
                        <Table
                            head={[
                                'Order',
                                'Customer',
                                'Product',
                                'Amount',
                                'Channel',
                                'Date',
                                'Status',
                            ]}
                            rows={demoRecentOrders.map((order) => [
                                <span key="r" className="font-mono text-xs">
                                    {order.reference}
                                </span>,
                                order.customer,
                                <span
                                    key="p"
                                    className="block max-w-44 truncate"
                                    title={order.product}
                                >
                                    {order.product}
                                </span>,
                                <span
                                    key="a"
                                    className="font-semibold whitespace-nowrap"
                                >
                                    {money(order.amount)}
                                </span>,
                                <span key="c" className="whitespace-nowrap">
                                    {order.channel === 'Broker'
                                        ? `Broker · ${order.broker}`
                                        : 'Direct'}
                                </span>,
                                <span
                                    key="d"
                                    className="whitespace-nowrap text-muted-ink"
                                >
                                    {order.date}
                                </span>,
                                <StatusPill key="s" status={order.status} />,
                            ])}
                            phone={demoRecentOrders.map((order) => (
                                <div
                                    key={order.reference}
                                    className="space-y-1.5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="min-w-0 font-semibold">
                                            {order.product}
                                        </p>
                                        <p className="shrink-0 font-bold">
                                            {money(order.amount)}
                                        </p>
                                    </div>
                                    <p className="text-xs text-muted-ink">
                                        {order.customer} · {order.reference}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <StatusPill status={order.status} />
                                        <span className="text-xs text-muted-ink">
                                            {order.channel === 'Broker'
                                                ? `Via ${order.broker}`
                                                : 'Direct sale'}{' '}
                                            · {order.date}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        />
                    </div>
                </Panel>
                {/* Top products */}
                <Panel
                    title="Top-performing products"
                    className="max-xl:order-6 xl:col-span-2"
                    action={
                        <Link href="/seller/products" className={linkButton}>
                            Products{' '}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </Link>
                    }
                >
                    <ol className="divide-y divide-line">
                        {data.topProducts.map((product, index) => (
                            <li
                                key={product.name}
                                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                            >
                                <span className="w-4 shrink-0 text-center text-sm font-bold text-muted-ink">
                                    {index + 1}
                                </span>
                                <img
                                    src={product.image}
                                    alt=""
                                    width={48}
                                    height={48}
                                    loading="lazy"
                                    className="h-12 w-12 shrink-0 rounded-xl bg-page object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">
                                        {product.name}
                                    </p>
                                    <p className="text-xs text-muted-ink">
                                        {product.units} sold ·{' '}
                                        {compactMoney(product.revenue)} revenue
                                    </p>
                                </div>
                                <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                                        product.stock === 0
                                            ? 'bg-red-50 text-red-700 ring-red-600/20'
                                            : product.stock <= 5
                                              ? 'bg-amber-50 text-amber-800 ring-amber-600/20'
                                              : 'bg-green-50 text-green-700 ring-green-600/20'
                                    }`}
                                >
                                    {product.stock === 0
                                        ? 'Out of stock'
                                        : `${product.stock} in stock`}
                                </span>
                            </li>
                        ))}
                    </ol>
                </Panel>
                {/* Needs attention */}
                <Panel title="Needs attention" className="max-xl:order-1">
                    <ul className="-my-1 divide-y divide-line">
                        {attention.map((item) => {
                            const Icon = item.icon;
                            const body = (
                                <>
                                    <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    </span>
                                    <span className="flex-1 text-sm">
                                        {item.label}
                                    </span>
                                    <span className="min-w-7 rounded-full bg-page px-2 py-0.5 text-center text-sm font-bold">
                                        {item.count}
                                    </span>
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="h-4 w-4 text-muted-ink"
                                    />
                                </>
                            );
                            const className =
                                'flex min-h-12 w-full items-center gap-3 py-2 text-left active:bg-page';

                            return (
                                <li key={item.label}>
                                    {item.href ? (
                                        <Link
                                            href={item.href}
                                            className={className}
                                        >
                                            {body}
                                        </Link>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                item.view && open(item.view)
                                            }
                                            className={className}
                                        >
                                            {body}
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </Panel>
                {/* Broker activity */}
                <Panel
                    title="Broker activity"
                    className="max-xl:order-8 xl:col-span-2"
                    action={
                        <button
                            type="button"
                            onClick={() => open('Brokers')}
                            className={linkButton}
                        >
                            Manage{' '}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                    }
                >
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                            [
                                'Active brokers',
                                String(data.brokers.active),
                                false,
                            ],
                            [
                                'Pending requests',
                                String(data.brokers.pending),
                                true,
                            ],
                            [
                                'Broker orders',
                                String(data.brokers.orders),
                                false,
                            ],
                            [
                                'Broker sales',
                                compactMoney(data.brokers.revenue),
                                false,
                            ],
                        ].map(([name, value, highlight]) => (
                            <div
                                key={String(name)}
                                className={`rounded-xl p-3 ${highlight ? 'bg-amber-50' : 'bg-page'}`}
                            >
                                <dt className="text-xs text-slate-600">
                                    {name}
                                </dt>
                                <dd className="mt-0.5 text-lg font-bold">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <h3 className="mt-5 text-sm font-semibold">
                        Top-performing brokers
                    </h3>
                    <ul className="mt-2 space-y-3">
                        {data.brokers.top.map((entry) => (
                            <li
                                key={entry.name}
                                className="flex items-center gap-3"
                            >
                                <Avatar name={entry.name} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-baseline justify-between gap-2 text-sm">
                                        <span className="truncate font-semibold">
                                            {entry.name}
                                        </span>
                                        <span className="shrink-0 text-xs text-muted-ink">
                                            {entry.orders} orders ·{' '}
                                            {compactMoney(entry.revenue)}
                                        </span>
                                    </div>
                                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                                        <div
                                            className="h-full rounded-full bg-sky-brand"
                                            style={{
                                                width: `${(entry.revenue / bestBroker) * 100}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </Panel>
                {/* Sales channels */}
                <Panel title="Sales channels" className="max-xl:order-7">
                    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center xl:flex-col">
                        <Donut
                            segments={[
                                {
                                    label: 'Direct sales',
                                    value: data.channels.direct,
                                    color: BLUE,
                                },
                                {
                                    label: 'Broker sales',
                                    value: data.channels.broker,
                                    color: SKY,
                                },
                            ]}
                        >
                            <span className="text-2xl font-bold tracking-tight">
                                {brokerShare}%
                            </span>
                            <span className="text-xs text-muted-ink">
                                via brokers
                            </span>
                        </Donut>
                        <ul className="w-full max-w-xs space-y-3 text-sm">
                            {[
                                ['Direct sales', data.channels.direct, BLUE],
                                ['Broker sales', data.channels.broker, SKY],
                            ].map(([name, amount, color]) => (
                                <li
                                    key={String(name)}
                                    className="flex items-center gap-3"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="h-3 w-3 shrink-0 rounded-full"
                                        style={{
                                            backgroundColor: String(color),
                                        }}
                                    />
                                    <span className="flex-1">{name}</span>
                                    <span className="text-right">
                                        <span className="block font-semibold">
                                            {money(Number(amount))}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {Math.round(
                                                (Number(amount) /
                                                    data.revenue) *
                                                    100,
                                            )}
                                            %
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <p className="mt-4 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
                        Brokers promote your products and bring in sales you
                        might not reach on your own.
                    </p>
                </Panel>
            </div>
        </div>
    );
}
