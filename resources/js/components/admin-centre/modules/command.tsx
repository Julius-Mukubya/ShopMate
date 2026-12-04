import {
    AlertTriangle,
    ArrowRight,
    BadgeCheck,
    Banknote,
    CheckCircle2,
    ClipboardCheck,
    Flag,
    FolderTree,
    LifeBuoy,
    Megaphone,
    Package,
    Scale,
    ShieldAlert,
    ShoppingBag,
    Store,
    Truck,
    UserX,
    Users,
    Wallet,
    XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    axisMoney,
    count,
    DataTable,
    Figure,
    Grid,
    LiveTag,
    money,
    PageIntro,
    Panel,
    RangePicker,
    Ref,
    SampleNotice,
    SampleTag,
    short,
    Status,
    Tabs,
    Trend,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import type { SectionId } from '@/components/admin-centre/nav';
import {
    AreaChart,
    Donut,
    RankBars,
    StackedBars,
} from '@/components/supplier/charts';
import { card, SalesChart } from '@/components/workspace/ui';
import { sampleProducts } from '@/data/admin/base';
import {
    disputes,
    payouts,
    sampleOrders,
    settlements,
    transactions,
    deliveries,
    financeTotals,
} from '@/data/admin/commerce';
import {
    activityFeed,
    incidents,
    moderationCases,
    riskSignals,
    tickets,
    verificationApplications,
} from '@/data/admin/platform';
import type { ActivityEvent } from '@/data/admin/platform';
import {
    change,
    compare,
    daysOf,
    geography,
    growth,
    headcount,
    ranges,
    series,
} from '@/data/admin/stats';
import type { Range } from '@/data/admin/stats';

/* ------------------------------------------------------------ overview */

type ChartKey = 'gmv' | 'orders' | 'revenue' | 'signups';

export function Overview({ live }: ModuleProps) {
    const { go } = useCentre();
    const [range, setRange] = useState<Range>('30d');
    const [chart, setChart] = useState<ChartKey>('gmv');
    const stats = live.liveStats;
    const { now, before } = useMemo(() => compare(range), [range]);
    const points = useMemo(() => series(range), [range]);
    const people = headcount();
    const since = `the ${daysOf(range)} days before`;
    const first = live.actorName.split(' ')[0];
    const hour = new Date().getHours();
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 17
              ? 'Good afternoon'
              : 'Good evening';
    const counts = live.orderStatusCounts;
    const liveTrouble = (counts.needs_attention ?? 0) + (counts.disputed ?? 0);
    const livePayouts = live.dbPayouts.filter(
        (row) => row.status === 'Pending',
    ).length;
    const liveCases = live.dbSupportCases.filter(
        (row) => row.status !== 'Resolved',
    ).length;
    const published = sampleProducts.filter(
        (row) => row.moderation === 'approved' && row.visibility === 'visible',
    ).length;
    const openDisputes = disputes.filter((row) => row.status !== 'resolved');
    const chartData = points.map((point) => ({
        label: point.label,
        value: point[chart],
    }));
    const statusMix = [
        {
            label: 'Delivered',
            value: now.delivered,
            color: '#16a34a',
        },
        {
            label: 'In progress',
            value: Math.max(
                now.orders - now.delivered - now.cancelled - now.disputed,
                0,
            ),
            color: '#2563eb',
        },
        { label: 'Cancelled', value: now.cancelled, color: '#94a3b8' },
        { label: 'Disputed', value: now.disputed, color: '#dc2626' },
    ];

    return (
        <div className="space-y-5">
            <PageIntro
                title={`${greeting}, ${first}`}
                description={new Intl.DateTimeFormat('en-UG', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                }).format(new Date())}
                actions={
                    <RangePicker
                        value={range}
                        onChange={setRange}
                        options={ranges}
                    />
                }
            />

            <section
                aria-labelledby="live-today"
                className={`${card} p-4 sm:p-5`}
            >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h2 id="live-today" className="font-bold">
                        From the database
                    </h2>
                    <LiveTag />
                    <span className="text-xs text-muted-ink">
                        Real accounts, orders and payments. All time.
                    </span>
                </div>
                <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                    <Figure
                        icon={Users}
                        label="Registered users"
                        value={count(stats.totalUsers)}
                        onClick={() => go('users')}
                    />
                    <Figure
                        icon={Store}
                        label="Sellers"
                        value={count(stats.totalSellers)}
                        onClick={() => go('users')}
                    />
                    <Figure
                        icon={Users}
                        label="Brokers"
                        value={count(stats.totalBrokers)}
                        onClick={() => go('users')}
                    />
                    <Figure
                        icon={ShoppingBag}
                        label="Orders"
                        value={count(stats.totalOrders)}
                        note={`${counts.pending_payment ?? 0} waiting for payment`}
                        onClick={() => go('orders')}
                    />
                    <Figure
                        icon={Banknote}
                        label="Paid sales"
                        value={short(stats.paidOrderVolume)}
                        note="Successful payments"
                    />
                    <Figure
                        icon={Package}
                        label="Products to review"
                        value={count(stats.pendingModerationCount)}
                        tone={
                            stats.pendingModerationCount > 0
                                ? 'warn'
                                : 'default'
                        }
                        onClick={() => go('products')}
                    />
                </Grid>
            </section>

            <SampleNotice>
                Everything below is a worked example of the full command centre,
                built from linked sample records. Real figures will replace it
                as each part gets its backend.
            </SampleNotice>

            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <Figure
                    label="Total users"
                    value={count(people.users)}
                    note={`${count(people.activeCustomers)} bought in 30 days`}
                    onClick={() => go('users')}
                />
                <Figure
                    label="Active suppliers"
                    value={count(people.activeSuppliers)}
                    onClick={() => go('suppliers')}
                />
                <Figure
                    label="Active brokers"
                    value={count(people.activeBrokers)}
                    onClick={() => go('brokers')}
                />
                <Figure
                    label="Active shops"
                    value={count(people.activeShops)}
                    onClick={() => go('shops')}
                />
                <Figure
                    label="Published products"
                    value={count(published)}
                    onClick={() => go('products')}
                />
                <Figure
                    label="Orders"
                    value={count(now.orders)}
                    note={
                        <Trend
                            value={change(now.orders, before.orders)}
                            since={since}
                        />
                    }
                    onClick={() => go('orders')}
                />
                <Figure
                    label="Gross merchandise value"
                    value={short(now.gmv)}
                    note={
                        <Trend
                            value={change(now.gmv, before.gmv)}
                            since={since}
                        />
                    }
                    onClick={() => go('finance')}
                />
                <Figure
                    label="Platform revenue"
                    value={short(now.revenue)}
                    note="Platform charges only, not GMV"
                    onClick={() => go('finance')}
                />
                <Figure
                    label="Pending settlements"
                    value={short(financeTotals.pendingSettlements)}
                    note="Owed to sellers, not yet due"
                    onClick={() => go('settlements')}
                />
                <Figure
                    label="Open disputes"
                    value={count(openDisputes.length)}
                    tone={openDisputes.length > 0 ? 'warn' : 'default'}
                    onClick={() => go('disputes')}
                />
                <Figure
                    label="Average order"
                    value={short(now.aov)}
                    note={
                        <Trend
                            value={change(now.aov, before.aov)}
                            since={since}
                        />
                    }
                />
                <Figure
                    label="Buying customers"
                    value={count(now.customers)}
                    note={
                        <Trend
                            value={change(now.customers, before.customers)}
                            since={since}
                        />
                    }
                />
            </Grid>

            <div className="grid gap-5 xl:grid-cols-3">
                <Panel
                    title="Marketplace performance"
                    sample
                    className="xl:col-span-2"
                >
                    <Tabs
                        label="Chart"
                        value={chart}
                        onChange={setChart}
                        tabs={[
                            { id: 'gmv', label: 'Sales (GMV)' },
                            { id: 'orders', label: 'Orders' },
                            { id: 'revenue', label: 'Platform revenue' },
                            { id: 'signups', label: 'Registrations' },
                        ]}
                    />
                    <div className="mt-4">
                        <AreaChart
                            data={chartData}
                            title={
                                {
                                    gmv: 'Gross merchandise value',
                                    orders: 'Orders',
                                    revenue: 'Platform revenue',
                                    signups: 'New accounts',
                                }[chart]
                            }
                            format={
                                chart === 'gmv' || chart === 'revenue'
                                    ? money
                                    : (value) => count(value)
                            }
                            axisFormat={
                                chart === 'gmv' || chart === 'revenue'
                                    ? axisMoney
                                    : (value) => String(value)
                            }
                            color={chart === 'revenue' ? '#0b1f4d' : '#2563eb'}
                        />
                    </div>
                </Panel>

                <AttentionCentre
                    items={[
                        {
                            label: 'Products waiting for review',
                            count: stats.pendingModerationCount,
                            section: 'products',
                            icon: Package,
                            live: true,
                        },
                        {
                            label: 'Payout requests waiting',
                            count: livePayouts,
                            section: 'payouts',
                            icon: Wallet,
                            live: true,
                        },
                        {
                            label: 'Support cases open',
                            count: liveCases,
                            section: 'support',
                            icon: LifeBuoy,
                            live: true,
                        },
                        {
                            label: 'Orders disputed or needing attention',
                            count: liveTrouble,
                            section: 'orders',
                            icon: AlertTriangle,
                            live: true,
                        },
                        {
                            label: 'Supplier verifications pending',
                            count: verificationApplications.filter(
                                (row) =>
                                    row.applicant.kind === 'supplier' &&
                                    ['pending', 'under_review'].includes(
                                        row.status,
                                    ),
                            ).length,
                            section: 'verification',
                            icon: BadgeCheck,
                        },
                        {
                            label: 'Broker verifications pending',
                            count: verificationApplications.filter(
                                (row) =>
                                    row.applicant.kind === 'broker' &&
                                    ['pending', 'under_review'].includes(
                                        row.status,
                                    ),
                            ).length,
                            section: 'verification',
                            icon: BadgeCheck,
                        },
                        {
                            label: 'Reported products',
                            count: moderationCases.filter(
                                (row) =>
                                    ['Product', 'Product photo'].includes(
                                        row.kind,
                                    ) &&
                                    ['new', 'reviewing'].includes(row.status),
                            ).length,
                            section: 'moderation',
                            icon: Flag,
                        },
                        {
                            label: 'Suspicious accounts',
                            count: riskSignals.filter((row) =>
                                ['new', 'investigating'].includes(row.status),
                            ).length,
                            section: 'moderation',
                            icon: UserX,
                        },
                        {
                            label: 'Unresolved disputes',
                            count: openDisputes.length,
                            section: 'disputes',
                            icon: Scale,
                        },
                        {
                            label: 'Failed payments today',
                            count: transactions.filter(
                                (row) =>
                                    row.status === 'failed' &&
                                    row.at.slice(0, 10) ===
                                        new Date().toISOString().slice(0, 10),
                            ).length,
                            section: 'transactions',
                            icon: XCircle,
                        },
                        {
                            label: 'Payouts to approve',
                            count: payouts.filter(
                                (row) => row.status === 'awaiting_review',
                            ).length,
                            section: 'payouts',
                            icon: Wallet,
                        },
                        {
                            label: 'Overdue deliveries',
                            count: sampleOrders.filter((row) => row.overdue)
                                .length,
                            section: 'deliveries',
                            icon: Truck,
                        },
                        {
                            label: 'Failed settlements',
                            count: settlements.filter(
                                (row) => row.status === 'failed',
                            ).length,
                            section: 'settlements',
                            icon: Banknote,
                        },
                        {
                            label: 'Unanswered tickets',
                            count: tickets.filter((row) => row.status === 'new')
                                .length,
                            section: 'support',
                            icon: LifeBuoy,
                        },
                        {
                            label: 'System alerts',
                            count: incidents.filter(
                                (row) => row.status !== 'resolved',
                            ).length,
                            section: 'health',
                            icon: ShieldAlert,
                        },
                    ]}
                />
            </div>

            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
                <SalesChart
                    trend={live.salesTrend}
                    title="Paid sales, last 14 days (live)"
                />
                <Panel title="Direct and broker sales" sample>
                    <StackedBars
                        data={points.map((point) => ({
                            label: point.label,
                            a: point.direct,
                            b: point.broker,
                        }))}
                        title="Direct and broker sales"
                        aLabel="Direct from suppliers"
                        bLabel="Through brokers"
                        format={money}
                        axisFormat={axisMoney}
                    />
                </Panel>
                <Panel title="Order completion" sample>
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                        <Donut segments={statusMix}>
                            <span className="text-2xl font-bold">
                                {now.orders > 0
                                    ? Math.round(
                                          (now.delivered / now.orders) * 100,
                                      )
                                    : 0}
                                %
                            </span>
                            <span className="text-xs text-muted-ink">
                                delivered
                            </span>
                        </Donut>
                        <ul className="w-full space-y-2 text-sm">
                            {statusMix.map((row) => (
                                <li
                                    key={row.label}
                                    className="flex items-center justify-between gap-2"
                                >
                                    <span className="flex items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="h-2.5 w-2.5 rounded-full"
                                            style={{
                                                backgroundColor: row.color,
                                            }}
                                        />
                                        {row.label}
                                    </span>
                                    <span className="font-semibold">
                                        {count(row.value)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </Panel>
                <Panel title="Supplier and broker growth" sample>
                    <StackedBars
                        data={growth()}
                        title="Supplier and broker growth"
                        aLabel="Suppliers"
                        bLabel="Brokers"
                        aColor="#0b1f4d"
                        bColor="#0ea5e9"
                        format={(value) => count(value)}
                        axisFormat={(value) => String(value)}
                    />
                </Panel>
                <Panel
                    title="Recent platform activity"
                    sample
                    className="xl:col-span-2"
                >
                    <Feed events={activityFeed.slice(0, 9)} />
                    <button
                        type="button"
                        onClick={() => go('activity')}
                        className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand hover:underline"
                    >
                        Open the Activity Centre
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                </Panel>
            </div>

            <Geography />

            <Panel title="Quick actions">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {(
                        [
                            [
                                'Review verifications',
                                'verification',
                                BadgeCheck,
                            ],
                            ['Reported content', 'moderation', Flag],
                            ['Review payouts', 'payouts', Wallet],
                            ['Resolve disputes', 'disputes', Scale],
                            ['New announcement', 'announcements', Megaphone],
                            ['Manage categories', 'categories', FolderTree],
                        ] as [string, SectionId, LucideIcon][]
                    ).map(([text, section, Icon]) => (
                        <button
                            key={text}
                            type="button"
                            onClick={() => go(section)}
                            className="flex min-h-12 items-center gap-2.5 rounded-xl border border-line bg-white px-3 text-left text-sm font-semibold hover:border-brand hover:bg-brand-light"
                        >
                            <Icon
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0 text-brand"
                            />
                            {text}
                        </button>
                    ))}
                </div>
            </Panel>
        </div>
    );
}

function AttentionCentre({
    items,
}: {
    items: {
        label: string;
        count: number;
        section: SectionId;
        icon: LucideIcon;
        live?: boolean;
    }[];
}) {
    const { go } = useCentre();
    const waiting = items.filter((item) => item.count > 0);

    return (
        <section className={`${card} min-w-0 border-amber-200`}>
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2 sm:px-5">
                <h2 className="font-bold">Needs attention</h2>
                <span className="text-xs text-muted-ink">
                    {waiting.length} areas
                </span>
            </div>
            {waiting.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-8 text-center">
                    <CheckCircle2
                        aria-hidden="true"
                        className="h-10 w-10 text-green-600"
                    />
                    <p className="mt-2 font-semibold">All clear</p>
                </div>
            ) : (
                <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto">
                    {waiting.map((item) => {
                        const Icon = item.icon;

                        return (
                            <li key={item.label}>
                                <button
                                    type="button"
                                    onClick={() => go(item.section)}
                                    className="group flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-page sm:px-5"
                                >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    </span>
                                    <span className="min-w-0 flex-1 text-sm">
                                        <span className="font-bold">
                                            {item.count}
                                        </span>{' '}
                                        {item.label.toLowerCase()}
                                    </span>
                                    {item.live ? <LiveTag /> : <SampleTag />}
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="h-4 w-4 shrink-0 text-muted-ink transition-transform group-hover:translate-x-0.5"
                                    />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

const eventColours: Record<ActivityEvent['type'], string> = {
    Registration: 'bg-sky-500',
    'New shop': 'bg-indigo-500',
    'Product published': 'bg-blue-500',
    'Order placed': 'bg-navy',
    'Payment received': 'bg-green-600',
    Partnership: 'bg-teal-500',
    Verification: 'bg-amber-500',
    'Payout request': 'bg-amber-600',
    'Dispute opened': 'bg-red-600',
    'Admin action': 'bg-slate-500',
};

function Feed({ events }: { events: ActivityEvent[] }) {
    return (
        <ul className="divide-y divide-line">
            {events.map((event) => (
                <li
                    key={event.id}
                    className="flex items-start gap-3 py-2.5 text-sm"
                >
                    <span
                        aria-hidden="true"
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${eventColours[event.type]}`}
                    />
                    <div className="min-w-0 flex-1">
                        <p className="break-words">{event.text}</p>
                        <p className="text-xs text-muted-ink">
                            {event.type} · {event.by} · {when(event.at)} ·{' '}
                            <Ref
                                to={event.ref.section as SectionId}
                                id={
                                    event.ref.section === 'transactions'
                                        ? (transactions.find(
                                              (row) =>
                                                  row.orderId ===
                                                      event.ref.id &&
                                                  row.kind === 'payment',
                                          )?.id ?? null)
                                        : event.ref.id
                                }
                            >
                                {event.ref.id}
                            </Ref>
                        </p>
                    </div>
                </li>
            ))}
        </ul>
    );
}

function Geography() {
    const geo = useMemo(() => geography(), []);
    const width = 320;
    const height = 340;
    // Uganda lies roughly between 29.5–35°E and 1.5°S–4.2°N.
    const x = (lng: number) => ((lng - 29.5) / 5.5) * (width - 40) + 20;
    const y = (lat: number) => ((4.2 - lat) / 5.7) * (height - 40) + 20;
    const peak = Math.max(...geo.byTown.map((row) => row.orders), 1);

    return (
        <Panel title="Activity across Uganda" sample>
            <p className="-mt-1 mb-4 text-sm text-muted-ink">
                Counted by town and region over 30 days. No one’s address is
                shown here.
            </p>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)_minmax(0,1fr)]">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label="Orders by town, as circles sized by orders"
                    className="mx-auto w-full max-w-xs rounded-xl bg-sky-50"
                >
                    <rect
                        x={x(32.6)}
                        y={y(-0.2)}
                        width={x(33.7) - x(32.6)}
                        height={y(-1.5) - y(-0.2)}
                        fill="#bae6fd"
                        rx="6"
                    />
                    <text x={x(32.75)} y={y(-0.95)} fontSize="9" fill="#0369a1">
                        Lake Victoria
                    </text>
                    {geo.byTown.map((row) => (
                        <g key={row.town.name}>
                            <circle
                                cx={x(row.town.lng)}
                                cy={y(row.town.lat)}
                                r={4 + (row.orders / peak) * 16}
                                fill="#2563eb"
                                fillOpacity="0.35"
                                stroke="#1d4ed8"
                            >
                                <title>
                                    {row.town.name}: {row.orders} orders
                                </title>
                            </circle>
                            {row.orders >= peak * 0.35 && (
                                <text
                                    x={x(row.town.lng) + 6}
                                    y={y(row.town.lat) - 6}
                                    fontSize="9"
                                    fill="#0f172a"
                                >
                                    {row.town.name}
                                </text>
                            )}
                        </g>
                    ))}
                </svg>
                <div className="min-w-0">
                    <h3 className="mb-2 text-sm font-semibold">By region</h3>
                    <table className="w-full text-sm">
                        <thead className="text-left text-xs text-muted-ink">
                            <tr>
                                <th className="py-1.5 font-medium">Region</th>
                                <th className="py-1.5 text-right font-medium">
                                    Customers
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Sellers
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Orders
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {geo.byRegion.map((row) => (
                                <tr key={row.region}>
                                    <td className="py-2 font-medium">
                                        {row.region}
                                    </td>
                                    <td className="py-2 text-right">
                                        {row.customers}
                                    </td>
                                    <td className="py-2 text-right">
                                        {row.suppliers + row.brokers}
                                    </td>
                                    <td className="py-2 text-right">
                                        {row.orders}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="min-w-0">
                    <h3 className="mb-2 text-sm font-semibold">
                        Most active towns
                    </h3>
                    <RankBars
                        rows={geo.byTown.slice(0, 6).map((row) => ({
                            label: row.town.name,
                            value: row.orders,
                            note:
                                row.growth > 0
                                    ? `Demand up ${row.growth}% on the month before`
                                    : undefined,
                        }))}
                        format={(value) => `${value} orders`}
                    />
                </div>
            </div>
        </Panel>
    );
}

/* ------------------------------------------------------ activity centre */

export function ActivityCentre({ live }: ModuleProps) {
    const types = [...new Set(activityFeed.map((row) => row.type))];

    return (
        <div className="space-y-5">
            <PageIntro
                title="Activity Centre"
                description="Important events across the marketplace, newest first."
                tag="mixed"
            />
            <Panel
                title="Access changes by administrators"
                action={<LiveTag />}
            >
                {live.activity.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                        No access changes yet. Turning selling or broker access
                        on or off, role changes and suspensions appear here.
                    </p>
                ) : (
                    <ul className="divide-y divide-line">
                        {live.activity.slice(0, 8).map((row) => (
                            <li key={row.id} className="py-2.5 text-sm">
                                <p>
                                    <span className="font-semibold">
                                        {row.actor}
                                    </span>{' '}
                                    · {row.action.toLowerCase()} for{' '}
                                    <span className="font-semibold">
                                        {row.target}
                                    </span>
                                    {row.details.reason
                                        ? ` (${row.details.reason})`
                                        : ''}
                                </p>
                                <p className="text-xs text-muted-ink">
                                    {when(row.at)}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
            <SampleNotice>
                The marketplace feed below is built from sample records.
            </SampleNotice>
            <DataTable
                rows={activityFeed}
                rowKey={(row) => row.id}
                search={(row) => `${row.text} ${row.by} ${row.ref.id}`}
                searchLabel="Search events"
                exportName="activity"
                filters={[
                    {
                        id: 'type',
                        label: 'Event type',
                        options: types.map((type) => ({
                            value: type,
                            label: type,
                        })),
                        test: (row, value) => row.type === value,
                    },
                ]}
                columns={[
                    {
                        id: 'at',
                        header: 'When',
                        cell: (row) => (
                            <span className="whitespace-nowrap text-muted-ink">
                                {when(row.at)}
                            </span>
                        ),
                        sort: (row) => row.at,
                        csv: (row) => row.at,
                    },
                    {
                        id: 'type',
                        header: 'Event',
                        cell: (row) => (
                            <span className="flex items-center gap-2 whitespace-nowrap">
                                <span
                                    aria-hidden="true"
                                    className={`h-2 w-2 rounded-full ${eventColours[row.type]}`}
                                />
                                {row.type}
                            </span>
                        ),
                        sort: (row) => row.type,
                        csv: (row) => row.type,
                    },
                    {
                        id: 'text',
                        header: 'What happened',
                        cell: (row) => row.text,
                        csv: (row) => row.text,
                    },
                    {
                        id: 'by',
                        header: 'By',
                        cell: (row) => row.by,
                        sort: (row) => row.by,
                        csv: (row) => row.by,
                        wide: true,
                    },
                    {
                        id: 'ref',
                        header: 'Reference',
                        cell: (row) => (
                            <Ref
                                to={row.ref.section as SectionId}
                                id={
                                    row.ref.section === 'transactions'
                                        ? (transactions.find(
                                              (txn) =>
                                                  txn.orderId === row.ref.id &&
                                                  txn.kind === 'payment',
                                          )?.id ?? null)
                                        : row.ref.id
                                }
                            >
                                {row.ref.id}
                            </Ref>
                        ),
                        csv: (row) => row.ref.id,
                    },
                ]}
                mobile={(row) => (
                    <div>
                        <p className="text-sm">{row.text}</p>
                        <p className="mt-1 text-xs text-muted-ink">
                            {row.type} · {when(row.at)} · {row.ref.id}
                        </p>
                    </div>
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
                pageSize={20}
            />
        </div>
    );
}

/* -------------------------------------------------- alerts and approvals */

export function Approvals({ live }: ModuleProps) {
    const { go } = useCentre();
    const livePayouts = live.dbPayouts.filter(
        (row) => row.status === 'Pending',
    );
    const sellerRequests = live.dbSupportCases.filter(
        (row) => row.userId !== undefined && row.status !== 'Resolved',
    );
    const queues: {
        title: string;
        description: string;
        count: number;
        section: SectionId;
        live?: boolean;
        icon: LucideIcon;
    }[] = [
        {
            title: 'Products waiting for review',
            description: 'New listings from sellers, before they go live.',
            count: live.liveStats.pendingModerationCount,
            section: 'products',
            live: true,
            icon: Package,
        },
        {
            title: 'Seller access requests',
            description: 'People asking to sell on ShopMate.',
            count: sellerRequests.length,
            section: 'support',
            live: true,
            icon: Store,
        },
        {
            title: 'Payout requests',
            description: 'Sellers and brokers asking to withdraw money.',
            count: livePayouts.length,
            section: 'payouts',
            live: true,
            icon: Wallet,
        },
        {
            title: 'Verification applications',
            description: 'Documents waiting for a reviewer.',
            count: verificationApplications.filter((row) =>
                ['pending', 'under_review'].includes(row.status),
            ).length,
            section: 'verification',
            icon: BadgeCheck,
        },
        {
            title: 'Payouts awaiting approval',
            description: 'Sample payout workspace.',
            count: payouts.filter((row) => row.status === 'awaiting_review')
                .length,
            section: 'payouts',
            icon: Wallet,
        },
        {
            title: 'Refunds to decide',
            description: 'Refund requests linked to disputes.',
            count: 1,
            section: 'refunds',
            icon: Banknote,
        },
        {
            title: 'Reported content',
            description:
                'Products, shops, reviews and requests reported by users.',
            count: moderationCases.filter((row) =>
                ['new', 'reviewing'].includes(row.status),
            ).length,
            section: 'moderation',
            icon: Flag,
        },
        {
            title: 'Disputes to resolve',
            description: 'Cases between buyers and sellers.',
            count: disputes.filter((row) => row.status !== 'resolved').length,
            section: 'disputes',
            icon: Scale,
        },
        {
            title: 'Overdue deliveries',
            description: 'Orders past their expected delivery date.',
            count: deliveries.filter(
                (row) =>
                    row.status === 'in_transit' &&
                    new Date(row.expected).getTime() < Date.now(),
            ).length,
            section: 'deliveries',
            icon: Truck,
        },
        {
            title: 'Shop name changes',
            description: 'Shops waiting for a new name to be approved.',
            count: 1,
            section: 'shops',
            icon: Store,
        },
    ];

    return (
        <div className="space-y-5">
            <PageIntro
                title="Alerts and Approvals"
                description="Every queue that is waiting for a decision. Live queues come first."
                tag="mixed"
            />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {queues.map((queue) => {
                    const Icon = queue.icon;

                    return (
                        <button
                            key={queue.title}
                            type="button"
                            onClick={() => go(queue.section)}
                            className={`${card} group flex items-start gap-3 p-4 text-left transition-shadow hover:shadow-md ${queue.count > 0 && queue.live ? 'border-amber-300' : ''}`}
                        >
                            <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${queue.count > 0 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}
                            >
                                {queue.count > 0 ? (
                                    <Icon
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                ) : (
                                    <CheckCircle2
                                        aria-hidden="true"
                                        className="h-5 w-5"
                                    />
                                )}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2 font-semibold">
                                    {queue.title}
                                    {queue.live ? <LiveTag /> : <SampleTag />}
                                </span>
                                <span className="mt-0.5 block text-sm text-muted-ink">
                                    {queue.description}
                                </span>
                            </span>
                            <span className="text-2xl font-bold">
                                {queue.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <Panel
                title="Live: products waiting for review"
                action={<LiveTag />}
            >
                {live.moderationProducts.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                        Nothing waiting. New listings appear here before they go
                        live.
                    </p>
                ) : (
                    <ul className="divide-y divide-line">
                        {live.moderationProducts.slice(0, 5).map((product) => (
                            <li
                                key={product.id}
                                className="flex items-center gap-3 py-2.5"
                            >
                                {product.images[0] ? (
                                    <img
                                        src={product.images[0]}
                                        alt=""
                                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                                    />
                                ) : (
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-page text-[10px] text-muted-ink">
                                        No photo
                                    </span>
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">
                                        {product.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-ink">
                                        {product.sellerName} ·{' '}
                                        {money(product.price)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => go('products')}
                                    className="text-sm font-semibold text-brand hover:underline"
                                >
                                    Review
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            <Panel title="Sample: newest items in the other queues" sample>
                <ul className="divide-y divide-line text-sm">
                    {verificationApplications
                        .filter((row) =>
                            ['pending', 'under_review'].includes(row.status),
                        )
                        .map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center gap-2 py-2.5"
                            >
                                <ClipboardCheck
                                    aria-hidden="true"
                                    className="h-4 w-4 text-brand"
                                />
                                <Ref to="verification" id={row.id} />
                                <span>{row.type} verification</span>
                                <Status value={row.status} />
                                <span className="ml-auto text-xs text-muted-ink">
                                    {when(row.submitted)}
                                </span>
                            </li>
                        ))}
                    {payouts
                        .filter((row) => row.status === 'awaiting_review')
                        .slice(0, 4)
                        .map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center gap-2 py-2.5"
                            >
                                <Wallet
                                    aria-hidden="true"
                                    className="h-4 w-4 text-brand"
                                />
                                <Ref to="payouts" id={row.id} />
                                <span>Payout of {money(row.amount)}</span>
                                <Status value={row.status} />
                                <span className="ml-auto text-xs text-muted-ink">
                                    {when(row.requested)}
                                </span>
                            </li>
                        ))}
                </ul>
            </Panel>
        </div>
    );
}
