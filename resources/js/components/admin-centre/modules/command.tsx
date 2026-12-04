import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    BadgeCheck,
    Banknote,
    ChevronRight,
    Flag,
    Megaphone,
    Package,
    Scale,
    Truck,
    Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    axisMoney,
    card,
    ChartTable,
    count,
    DataTable,
    day,
    Disclosure,
    Facts,
    LiveTag,
    money,
    PageIntro,
    Panel,
    RangePicker,
    Ref,
    relative,
    SampleNotice,
    SampleTag,
    short,
    Status,
    Tabs,
    Timeline,
    Trend,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import { itemOf } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import { ApproveSeller } from '@/components/admin/people';
import {
    AreaChart,
    Donut,
    RankBars,
    StackedBars,
} from '@/components/supplier/charts';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    nameOfBroker,
    nameOfShop,
    nameOfSupplier,
    nameOfUser,
    sampleProducts,
} from '@/data/admin/base';
import {
    deliveries,
    disputes,
    orderById,
    payouts,
    refunds,
    settlementById,
    transactions,
} from '@/data/admin/commerce';
import {
    activityFeed,
    moderationCases,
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

/* ------------------------------------------------------------- tasks */

/** The queues on Tasks and approvals, in the order of the filter chips. */
const queues = [
    'Verifications',
    'Products',
    'Payouts',
    'Refunds',
    'Reports',
    'Disputes',
    'Deliveries',
] as const;
type Queue = (typeof queues)[number];

type Task = {
    id: string;
    queue: Queue;
    /** What the task is, in a few words. */
    what: string;
    /** The person or shop it is about. */
    who: string;
    reference: string;
    /** When the wait started, if known. */
    since: string | null;
    status: string;
    statusLabel?: string;
    urgent: boolean;
    live: boolean;
    /** Where the full record lives. */
    section: SectionId;
    record: string | null;
};

const TASKS_LIST_KEY = 'shopmate.admin.list.approvals.tasks';

/** Opens Tasks and approvals with one queue already chosen. */
const openQueue = (go: (section: SectionId) => void, queue: Queue) => {
    window.sessionStorage.setItem(
        TASKS_LIST_KEY,
        JSON.stringify({ query: '', chosen: { queue }, sort: null, page: 1 }),
    );
    go('approvals');
};

const applicantName = (applicant: {
    kind: 'supplier' | 'broker' | 'shop' | 'user';
    id: string;
}) =>
    ({
        supplier: nameOfSupplier,
        broker: nameOfBroker,
        shop: nameOfShop,
        user: nameOfUser,
    })[applicant.kind]?.(applicant.id) ?? applicant.id;

const beneficiaryName = (beneficiary: {
    kind: 'supplier' | 'broker';
    id: string;
}) =>
    beneficiary.kind === 'supplier'
        ? nameOfSupplier(beneficiary.id)
        : nameOfBroker(beneficiary.id);

const customerOf = (orderId: string) =>
    nameOfUser(orderById(orderId)?.customerId);

const overdue = (row: (typeof deliveries)[number]) =>
    row.status === 'failed' ||
    (['in_transit', 'assigned', 'awaiting_dispatch'].includes(row.status) &&
        new Date(row.expected).getTime() < Date.now());

/** Every open task, real ones first within the same urgency. */
function buildTasks(live: ModuleProps['live']): Task[] {
    const tasks: Task[] = [
        ...live.moderationProducts.map((product): Task => ({
            id: `live-product-${product.id}`,
            queue: 'Products',
            what: 'New product to review',
            who: product.sellerName,
            reference: product.name,
            since: product.createdAt,
            status: 'pending',
            statusLabel: 'Waiting for review',
            urgent: false,
            live: true,
            section: 'products',
            record: null,
        })),
        ...live.dbSupportCases
            .filter((row) => row.userId !== undefined)
            .filter((row) => row.status !== 'Resolved' && !row.userCanSell)
            .map((row): Task => ({
                id: `live-seller-${row.id}`,
                queue: 'Verifications',
                what: 'Asks to sell on ShopMate',
                who: row.customer,
                reference: `Case ${row.id}`,
                since: null,
                status: row.status.toLowerCase(),
                statusLabel: `${row.status} · ${row.age}`,
                urgent: row.priority.toLowerCase() === 'high',
                live: true,
                section: 'support',
                record: null,
            })),
        ...live.dbPayouts
            .filter((row) => row.status === 'Pending')
            .map((row): Task => ({
                id: `live-payout-${row.id}`,
                queue: 'Payouts',
                what: `Payout request, ${money(row.amount)}`,
                who: row.business,
                reference: `#${row.id}`,
                since: null,
                status: 'pending',
                urgent: false,
                live: true,
                section: 'payouts',
                record: null,
            })),
        ...verificationApplications
            .filter((row) => ['pending', 'under_review'].includes(row.status))
            .map((row): Task => ({
                id: row.id,
                queue: 'Verifications',
                what: `${row.type} verification`,
                who: applicantName(row.applicant),
                reference: row.id,
                since: row.submitted,
                status: row.status,
                urgent: false,
                live: false,
                section: 'verification',
                record: row.id,
            })),
        ...payouts
            .filter((row) => row.status === 'awaiting_review')
            .map((row): Task => ({
                id: row.id,
                queue: 'Payouts',
                what: `Payout of ${money(row.amount)}`,
                who: beneficiaryName(row.beneficiary),
                reference: row.id,
                since: row.requested,
                status: row.status,
                urgent: row.amount > row.eligible,
                live: false,
                section: 'payouts',
                record: row.id,
            })),
        ...refunds
            .filter((row) => row.status === 'requested')
            .map((row): Task => ({
                id: row.id,
                queue: 'Refunds',
                what: `Refund of ${money(row.amount)}: ${row.reason.toLowerCase()}`,
                who: customerOf(row.orderId),
                reference: row.id,
                since: row.requested,
                status: row.status,
                urgent: false,
                live: false,
                section: 'refunds',
                record: row.id,
            })),
        ...moderationCases
            .filter((row) => ['new', 'reviewing'].includes(row.status))
            .map((row): Task => ({
                id: row.id,
                queue: 'Reports',
                what: `${row.kind} reported: ${row.reason.toLowerCase()}`,
                who: row.target.label,
                reference: row.id,
                since: row.opened,
                status: row.status,
                urgent: row.reports >= 3,
                live: false,
                section: 'moderation',
                record: row.id,
            })),
        ...disputes
            .filter((row) => row.status !== 'resolved')
            .map((row): Task => ({
                id: row.id,
                queue: 'Disputes',
                what: row.category,
                who: customerOf(row.orderId),
                reference: row.id,
                since: row.opened,
                status: row.status,
                urgent: row.priority === 'urgent' || row.status === 'escalated',
                live: false,
                section: 'disputes',
                record: row.id,
            })),
        ...deliveries.filter(overdue).map((row): Task => ({
            id: row.id,
            queue: 'Deliveries',
            what:
                row.status === 'failed'
                    ? 'Delivery failed'
                    : `Late: expected ${day(row.expected)}`,
            who: nameOfSupplier(row.supplierId),
            reference: row.orderId,
            since: row.expected,
            status: row.status,
            // Failed, or more than three days late.
            urgent:
                row.status === 'failed' ||
                Date.now() - new Date(row.expected).getTime() > 3 * 86_400_000,
            live: false,
            section: 'deliveries',
            record: row.id,
        })),
    ];

    // Urgent first, then the longest wait. Unknown waits go last.
    return tasks.sort(
        (a, b) =>
            Number(b.urgent) - Number(a.urgent) ||
            (a.since ?? '9999').localeCompare(b.since ?? '9999'),
    );
}

const queueIcons: Record<Queue, LucideIcon> = {
    Verifications: BadgeCheck,
    Products: Package,
    Payouts: Wallet,
    Refunds: Banknote,
    Reports: Flag,
    Disputes: Scale,
    Deliveries: Truck,
};

/* ------------------------------------------------------------ overview */

type Trendline = 'sales' | 'orders' | 'signups';

export function Overview({ live }: ModuleProps) {
    const { go } = useCentre();
    const [range, setRange] = useState<Range>('30d');
    const [trend, setTrend] = useState<Trendline>('sales');
    const stats = live.liveStats;
    const tasks = useMemo(() => buildTasks(live), [live]);
    const { now, before } = useMemo(() => compare(range), [range]);
    const points = useMemo(() => series(range), [range]);
    const first = live.actorName.split(' ')[0] || 'ShopMate';
    const hour = new Date().getHours();
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 17
              ? 'Good afternoon'
              : 'Good evening';
    const pendingPayouts = live.dbPayouts.filter(
        (row) => row.status === 'Pending',
    );
    const waitingMoney = pendingPayouts.reduce(
        (sum, row) => sum + row.amount,
        0,
    );
    const disputed = live.orderStatusCounts.disputed ?? 0;

    // Paid sales this week against the week before, from the live trend.
    const lastWeek = live.salesTrend
        .slice(-7)
        .reduce((sum, row) => sum + row.amount, 0);
    const weekBefore = live.salesTrend
        .slice(-14, -7)
        .reduce((sum, row) => sum + row.amount, 0);

    // One row per queue that has work, urgent queues first.
    const attention = queues
        .flatMap((queue) =>
            [true, false].map((isLive) => {
                const list = tasks.filter(
                    (task) => task.queue === queue && task.live === isLive,
                );

                return {
                    queue,
                    live: isLive,
                    count: list.length,
                    urgent: list.filter((task) => task.urgent).length,
                    oldest: list
                        .map((task) => task.since ?? '')
                        .filter(Boolean)
                        .sort((a, b) => a.localeCompare(b))[0],
                };
            }),
        )
        .filter((row) => row.count > 0)
        .sort(
            (a, b) =>
                Number(b.live) - Number(a.live) ||
                b.urgent - a.urgent ||
                (a.oldest ?? '9999').localeCompare(b.oldest ?? '9999'),
        );

    const attentionText: Record<Queue, (n: number) => string> = {
        Verifications: (n) =>
            `${n} verification${n === 1 ? '' : 's'} or seller request${n === 1 ? '' : 's'} waiting`,
        Products: (n) => `${n} product${n === 1 ? '' : 's'} to review`,
        Payouts: (n) => `${n} payout${n === 1 ? '' : 's'} to review`,
        Refunds: (n) => `${n} refund${n === 1 ? '' : 's'} to decide`,
        Reports: (n) => `${n} report${n === 1 ? '' : 's'} about content`,
        Disputes: (n) => `${n} open dispute${n === 1 ? '' : 's'}`,
        Deliveries: (n) =>
            `${n} late or failed deliver${n === 1 ? 'y' : 'ies'}`,
    };

    const trendData =
        trend === 'sales'
            ? live.salesTrend.map((row) => ({
                  label: new Intl.DateTimeFormat('en-UG', {
                      day: 'numeric',
                      month: 'short',
                  }).format(new Date(row.date)),
                  value: row.amount,
              }))
            : points.map((point) => ({
                  label: point.label,
                  value: trend === 'orders' ? point.orders : point.signups,
              }));
    const trendTitle = {
        sales: 'Paid sales, last 14 days',
        orders: `Orders, last ${daysOf(range)} days`,
        signups: `New accounts, last ${daysOf(range)} days`,
    }[trend];

    const recent = [
        ...live.activity.map((row) => ({
            id: `live-${row.id}`,
            at: row.at ?? '',
            text: `${row.actor} ${row.action.toLowerCase()} for ${row.target}`,
            live: true,
            open: () => go('audit'),
        })),
        ...activityFeed.map((row) => ({
            id: row.id,
            at: row.at,
            text: row.text,
            live: false,
            open: () => go(row.ref.section as SectionId, refId(row)),
        })),
    ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 5);

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                        {greeting}, {first}
                    </h2>
                    <p className="text-sm text-muted-ink">
                        {new Intl.DateTimeFormat('en-UG', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                        }).format(new Date())}
                    </p>
                </div>
                <RangePicker
                    value={range}
                    onChange={setRange}
                    options={ranges}
                />
            </div>

            <Panel
                title="Needs attention"
                action={
                    <button
                        type="button"
                        onClick={() => go('approvals')}
                        className="min-h-11 text-sm font-semibold text-brand hover:underline"
                    >
                        All tasks ({count(tasks.length)})
                    </button>
                }
                flush
            >
                {attention.length === 0 ? (
                    <p className="px-4 pb-4 text-sm text-muted-ink">
                        Nothing is waiting for you. New approvals, payouts and
                        disputes will appear here.
                    </p>
                ) : (
                    <ul className="divide-y divide-line border-t border-line">
                        {attention.slice(0, 6).map((row) => {
                            const Icon = queueIcons[row.queue];

                            return (
                                <li key={`${row.queue}-${row.live}`}>
                                    <button
                                        type="button"
                                        onClick={() => openQueue(go, row.queue)}
                                        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-page"
                                    >
                                        <span
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${row.urgent ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}
                                        >
                                            <Icon
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold">
                                                {attentionText[row.queue](
                                                    row.count,
                                                )}
                                            </span>
                                            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-ink">
                                                {row.live ? (
                                                    <LiveTag />
                                                ) : (
                                                    <SampleTag />
                                                )}
                                                {row.urgent > 0 && (
                                                    <span className="font-semibold text-red-700">
                                                        {row.urgent} urgent
                                                    </span>
                                                )}
                                                {row.oldest && (
                                                    <span>
                                                        Oldest{' '}
                                                        {relative(row.oldest)}
                                                    </span>
                                                )}
                                            </span>
                                        </span>
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0 text-muted-ink"
                                        />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Panel>

            <Panel title="Business summary" action={<LiveTag />}>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                    <Summary
                        label="Paid sales"
                        value={short(stats.paidOrderVolume)}
                        note={
                            weekBefore > 0 ? (
                                <Trend
                                    value={change(lastWeek, weekBefore)}
                                    since="the week before"
                                />
                            ) : (
                                'All time'
                            )
                        }
                        onClick={() => go('finance')}
                    />
                    <Summary
                        label="Orders"
                        value={count(stats.totalOrders)}
                        note={`${count(live.orderStatusCounts.pending_payment ?? 0)} waiting for payment`}
                        onClick={() => go('orders')}
                    />
                    <Summary
                        label="Money waiting to be paid out"
                        value={short(waitingMoney)}
                        note={`${pendingPayouts.length} request${pendingPayouts.length === 1 ? '' : 's'}`}
                        onClick={() => go('payouts')}
                    />
                    <Summary
                        label="Open disputes"
                        value={count(disputed)}
                        note="Orders marked disputed"
                        warn={disputed > 0}
                        onClick={() => go('orders')}
                    />
                </dl>
                <div className="mt-2 border-t border-line pt-1">
                    <Disclosure label="More business numbers">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pb-1 sm:grid-cols-4">
                            <Summary
                                label="Registered users"
                                value={count(stats.totalUsers)}
                                onClick={() => go('users')}
                            />
                            <Summary
                                label="Sellers"
                                value={count(stats.totalSellers)}
                            />
                            <Summary
                                label="Brokers"
                                value={count(stats.totalBrokers)}
                            />
                            <Summary
                                label="Products to review"
                                value={count(stats.pendingModerationCount)}
                                onClick={() => go('products')}
                            />
                        </dl>
                        <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-muted-ink">
                            Example figures for the last {daysOf(range)} days{' '}
                            <SampleTag />
                        </p>
                        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                            <Summary
                                label="Active shops"
                                value={count(headcount().activeShops)}
                            />
                            <Summary
                                label="Published products"
                                value={count(
                                    sampleProducts.filter(
                                        (row) =>
                                            row.moderation === 'approved' &&
                                            row.visibility === 'visible',
                                    ).length,
                                )}
                            />
                            <Summary
                                label="Average order"
                                value={short(now.aov)}
                                note={
                                    <Trend
                                        value={change(now.aov, before.aov)}
                                        since="the period before"
                                    />
                                }
                            />
                            <Summary
                                label="Buying customers"
                                value={count(now.customers)}
                            />
                        </dl>
                    </Disclosure>
                </div>
            </Panel>

            <Panel title="Quick actions">
                <div className="grid grid-cols-2 gap-2">
                    {(
                        [
                            [
                                'Review verifications',
                                BadgeCheck,
                                () => openQueue(go, 'Verifications'),
                            ],
                            [
                                'Review payouts',
                                Wallet,
                                () => openQueue(go, 'Payouts'),
                            ],
                            [
                                'Resolve disputes',
                                Scale,
                                () => openQueue(go, 'Disputes'),
                            ],
                            [
                                'Add announcement',
                                Megaphone,
                                () => go('announcements'),
                            ],
                        ] as [string, LucideIcon, () => void][]
                    ).map(([text, Icon, run]) => (
                        <button
                            key={text}
                            type="button"
                            onClick={run}
                            className="flex min-h-12 items-center gap-2 rounded-lg border border-line px-3 text-left text-sm font-semibold hover:border-brand hover:bg-brand-light"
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

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
                <Panel title="Recent activity" className="xl:col-span-2">
                    <ol className="relative space-y-3 border-l border-line pl-4">
                        {recent.map((row) => (
                            <li key={row.id} className="relative">
                                <span
                                    aria-hidden="true"
                                    className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-white"
                                />
                                <button
                                    type="button"
                                    onClick={row.open}
                                    className="text-left text-sm hover:underline"
                                >
                                    {row.text}
                                </button>
                                <p className="flex items-center gap-2 text-xs text-muted-ink">
                                    {relative(row.at)}
                                    {row.live ? <LiveTag /> : <SampleTag />}
                                </p>
                            </li>
                        ))}
                    </ol>
                    <button
                        type="button"
                        onClick={() => go('activity')}
                        className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:underline"
                    >
                        View all activity
                        <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                </Panel>

                <Panel
                    title="Trends"
                    action={trend === 'sales' ? <LiveTag /> : <SampleTag />}
                    className="xl:col-span-3"
                >
                    <Tabs
                        label="Trend"
                        value={trend}
                        onChange={setTrend}
                        tabs={[
                            { id: 'sales', label: 'Sales' },
                            { id: 'orders', label: 'Orders' },
                            { id: 'signups', label: 'Registrations' },
                        ]}
                    />
                    <p className="mt-3 text-sm text-muted-ink">
                        {trendTitle}:{' '}
                        <strong className="text-ink">
                            {trend === 'sales'
                                ? money(
                                      trendData.reduce(
                                          (sum, row) => sum + row.value,
                                          0,
                                      ),
                                  )
                                : count(
                                      trendData.reduce(
                                          (sum, row) => sum + row.value,
                                          0,
                                      ),
                                  )}
                        </strong>
                    </p>
                    <div className="mt-2">
                        <AreaChart
                            data={trendData}
                            title={trendTitle}
                            format={
                                trend === 'sales'
                                    ? money
                                    : (value) => count(value)
                            }
                            axisFormat={
                                trend === 'sales'
                                    ? axisMoney
                                    : (value) => String(value)
                            }
                        />
                    </div>
                    <ChartTable
                        rows={trendData}
                        label={trendTitle}
                        format={
                            trend === 'sales' ? money : (value) => count(value)
                        }
                    />
                    <div className="border-t border-line pt-1">
                        <Disclosure label="View more reports">
                            <MoreReports range={range} />
                        </Disclosure>
                    </div>
                </Panel>
            </div>
        </div>
    );
}

function Summary({
    label,
    value,
    note,
    warn = false,
    onClick,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    warn?: boolean;
    onClick?: () => void;
}) {
    const body = (
        <>
            <dt className="flex items-center gap-1 text-sm text-muted-ink">
                {warn && (
                    <AlertTriangle
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-amber-600"
                    />
                )}
                {label}
            </dt>
            <dd
                className={`text-xl leading-tight font-bold tabular-nums sm:text-2xl ${warn ? 'text-amber-700' : ''}`}
            >
                {value}
            </dd>
            {note && <dd className="mt-0.5 text-xs text-muted-ink">{note}</dd>}
        </>
    );

    return onClick ? (
        <div className="min-w-0">
            <button
                type="button"
                onClick={onClick}
                className="-m-1.5 block w-[calc(100%+0.75rem)] rounded-lg p-1.5 text-left hover:bg-page"
            >
                {body}
            </button>
        </div>
    ) : (
        <div className="min-w-0">{body}</div>
    );
}

/** The other charts, behind “View more reports”. All sample. */
function MoreReports({ range }: { range: Range }) {
    const points = useMemo(() => series(range), [range]);
    const { now } = useMemo(() => compare(range), [range]);
    const statusMix = [
        { label: 'Delivered', value: now.delivered, color: '#16a34a' },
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
        <div className="space-y-6 pt-2">
            <p className="flex items-center gap-2 text-xs text-muted-ink">
                <SampleTag /> Worked examples for the last {daysOf(range)} days.
            </p>
            <section>
                <h3 className="mb-2 text-sm font-semibold">
                    Direct and broker sales
                </h3>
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
            </section>
            <section>
                <h3 className="mb-2 text-sm font-semibold">Order completion</h3>
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <Donut segments={statusMix} size={140}>
                        <span className="text-xl font-bold">
                            {now.orders > 0
                                ? Math.round((now.delivered / now.orders) * 100)
                                : 0}
                            %
                        </span>
                        <span className="text-xs text-muted-ink">
                            delivered
                        </span>
                    </Donut>
                    <ul className="w-full space-y-1.5 text-sm">
                        {statusMix.map((row) => (
                            <li
                                key={row.label}
                                className="flex items-center justify-between gap-2"
                            >
                                <span className="flex items-center gap-2">
                                    <span
                                        aria-hidden="true"
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{ backgroundColor: row.color }}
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
            </section>
            <section>
                <h3 className="mb-2 text-sm font-semibold">
                    Supplier and broker growth
                </h3>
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
            </section>
            <Geography />
        </div>
    );
}

/** The record an activity event points to. */
const refId = (event: ActivityEvent) =>
    event.ref.section === 'transactions'
        ? (transactions.find(
              (row) => row.orderId === event.ref.id && row.kind === 'payment',
          )?.id ?? null)
        : event.ref.id;

/** Orders by town. Phones get the ranked list; wider screens add a map. */
function Geography() {
    const geo = useMemo(() => geography(), []);
    const width = 320;
    const height = 340;
    // Uganda lies roughly between 29.5–35°E and 1.5°S–4.2°N.
    const x = (lng: number) => ((lng - 29.5) / 5.5) * (width - 40) + 20;
    const y = (lat: number) => ((4.2 - lat) / 5.7) * (height - 40) + 20;
    const peak = Math.max(...geo.byTown.map((row) => row.orders), 1);

    return (
        <section>
            <h3 className="text-sm font-semibold">Most active towns</h3>
            <p className="mb-3 text-xs text-muted-ink">
                Orders by town over 30 days. No one’s address is shown.
            </p>
            <div className="grid gap-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label="Map of orders by town. The same figures are in the list beside it."
                    className="hidden w-full rounded-lg bg-sky-50 md:block"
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
                <RankBars
                    rows={geo.byTown.slice(0, 8).map((row) => ({
                        label: row.town.name,
                        value: row.orders,
                        note:
                            row.growth > 0
                                ? `Up ${row.growth}% on the month before`
                                : undefined,
                    }))}
                    format={(value) => `${value} orders`}
                />
            </div>
        </section>
    );
}

/* ------------------------------------------------------ activity centre */

const eventWords: Record<ActivityEvent['type'], string> = {
    Registration: 'New account',
    'New shop': 'New shop',
    'Product published': 'Product published',
    'Order placed': 'Order placed',
    'Payment received': 'Payment received',
    Partnership: 'Partnership',
    Verification: 'Verification',
    'Payout request': 'Payout request',
    'Dispute opened': 'Dispute opened',
    'Admin action': 'Admin action',
};

export function ActivityCentre({ live }: ModuleProps) {
    const { go } = useCentre();
    const types = [...new Set(activityFeed.map((row) => row.type))];
    const people = [...new Set(activityFeed.map((row) => row.by))].sort();
    const areas = [...new Set(activityFeed.map((row) => row.ref.section))];
    const within = (iso: string, days: number) =>
        Date.now() - new Date(iso).getTime() <= days * 86_400_000;

    return (
        <div className="space-y-4">
            <PageIntro
                title="Activity Centre"
                description="What happened across the marketplace, newest first. Open any line to see its record."
                tag="mixed"
            />
            <Panel
                title="Access changes by administrators"
                action={<LiveTag />}
            >
                {live.activity.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                        No access changes yet. When someone turns selling or
                        broker access on or off, changes a role or suspends an
                        account, it appears here.
                    </p>
                ) : (
                    <ol className="divide-y divide-line">
                        {live.activity.slice(0, 8).map((row) => (
                            <li key={row.id} className="py-2.5 text-sm">
                                <p>
                                    <span className="font-semibold">
                                        {row.actor}
                                    </span>{' '}
                                    {row.action.toLowerCase()} for{' '}
                                    <span className="font-semibold">
                                        {row.target}
                                    </span>
                                    {row.details.reason
                                        ? ` (${row.details.reason})`
                                        : ''}
                                </p>
                                <p className="text-xs text-muted-ink">
                                    {when(row.at)} · {relative(row.at)}
                                </p>
                            </li>
                        ))}
                    </ol>
                )}
                {live.activity.length > 8 && (
                    <button
                        type="button"
                        onClick={() => go('audit')}
                        className="mt-1 min-h-11 text-sm font-semibold text-brand hover:underline"
                    >
                        See every access change in the audit log
                    </button>
                )}
            </Panel>
            <SampleNotice>
                The marketplace timeline below is sample.
            </SampleNotice>
            <DataTable
                rows={activityFeed}
                rowKey={(row) => row.id}
                search={(row) => `${row.text} ${row.by} ${row.ref.id}`}
                searchLabel="Search by name, order or reference"
                exportName="activity"
                onOpen={(row) => go(row.ref.section as SectionId, refId(row))}
                filters={[
                    {
                        id: 'type',
                        label: 'Action',
                        options: types.map((type) => ({
                            value: type,
                            label: eventWords[type],
                        })),
                        test: (row, value) => row.type === value,
                    },
                    {
                        id: 'by',
                        label: 'Person',
                        options: people.map((person) => ({
                            value: person,
                            label: person,
                        })),
                        test: (row, value) => row.by === value,
                    },
                    {
                        id: 'area',
                        label: 'Area',
                        options: areas.map((area) => ({
                            value: area,
                            label: itemOf(area as SectionId).label,
                        })),
                        test: (row, value) => row.ref.section === value,
                    },
                    {
                        id: 'date',
                        label: 'Date',
                        options: [
                            { value: '1', label: 'Today' },
                            { value: '7', label: 'Last 7 days' },
                            { value: '30', label: 'Last 30 days' },
                        ],
                        test: (row, value) => within(row.at, Number(value)),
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
                        id: 'text',
                        header: 'What happened',
                        cell: (row) => row.text,
                        csv: (row) => row.text,
                    },
                    {
                        id: 'type',
                        header: 'Action',
                        cell: (row) => eventWords[row.type],
                        sort: (row) => row.type,
                        csv: (row) => row.type,
                        wide: true,
                    },
                    {
                        id: 'ref',
                        header: 'Record',
                        cell: (row) => (
                            <Ref
                                to={row.ref.section as SectionId}
                                id={refId(row)}
                            >
                                {row.ref.id}
                            </Ref>
                        ),
                        csv: (row) => row.ref.id,
                    },
                ]}
                mobile={(row) => (
                    <span className="block">
                        <span className="block text-sm">{row.text}</span>
                        <span className="mt-0.5 block text-xs text-muted-ink">
                            {relative(row.at)} · {row.ref.id}
                        </span>
                    </span>
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
                pageSize={20}
            />
        </div>
    );
}

/* ------------------------------------------------ tasks and approvals */

type Decision = { id: string; text: string; at: string; live: boolean };

export function Approvals({ live }: ModuleProps) {
    const all = useMemo(() => buildTasks(live), [live]);
    const [done, setDone] = useState<Set<string>>(new Set());
    const [decisions, setDecisions] = useState<Decision[]>([]);
    const [open, setOpen] = useState<Task | null>(null);
    const tasks = all.filter((task) => !done.has(task.id));
    const urgent = tasks.filter((task) => task.urgent).length;

    const finish = (task: Task, text: string, isLive: boolean) => {
        setDone(new Set([...done, task.id]));
        setDecisions([
            {
                id: `${task.id}-${Date.now()}`,
                text,
                at: new Date().toISOString(),
                live: isLive,
            },
            ...decisions,
        ]);
        setOpen(null);
    };

    return (
        <div className="space-y-4">
            <PageIntro
                title="Tasks and approvals"
                description="Everything waiting for a decision, most urgent and oldest first."
                tag="mixed"
            />
            <div className={`${card} flex items-center gap-3 px-4 py-3`}>
                <span className="text-2xl font-bold tabular-nums">
                    {count(tasks.length)}
                </span>
                <span className="min-w-0 text-sm">
                    <span className="block font-semibold">
                        task{tasks.length === 1 ? '' : 's'} need
                        {tasks.length === 1 ? 's' : ''} your attention
                    </span>
                    <span className="text-muted-ink">
                        {urgent > 0 ? `${urgent} urgent · ` : ''}
                        {tasks.filter((task) => task.live).length} real,{' '}
                        {tasks.filter((task) => !task.live).length} sample
                    </span>
                </span>
            </div>

            <DataTable
                rows={tasks}
                rowKey={(task) => task.id}
                exportName="tasks"
                tabsFrom="queue"
                search={(task) =>
                    `${task.what} ${task.who} ${task.reference} ${task.queue}`
                }
                searchLabel="Search by name, shop or reference"
                onOpen={setOpen}
                empty="Nothing is waiting. New tasks appear here as soon as they arrive."
                filters={[
                    {
                        id: 'queue',
                        label: 'Queue',
                        options: queues.map((queue) => ({
                            value: queue,
                            label: queue,
                        })),
                        test: (task, value) => task.queue === value,
                    },
                    {
                        id: 'urgency',
                        label: 'Urgency',
                        options: [
                            { value: 'urgent', label: 'Urgent only' },
                            { value: 'normal', label: 'Not urgent' },
                        ],
                        test: (task, value) =>
                            task.urgent === (value === 'urgent'),
                    },
                    {
                        id: 'source',
                        label: 'Data',
                        options: [
                            { value: 'live', label: 'Real records' },
                            { value: 'sample', label: 'Sample records' },
                        ],
                        test: (task, value) => task.live === (value === 'live'),
                    },
                ]}
                columns={[
                    {
                        id: 'what',
                        header: 'Task',
                        cell: (task) => <TaskTitle task={task} />,
                        csv: (task) => `${task.queue}: ${task.what}`,
                    },
                    {
                        id: 'who',
                        header: 'Person or shop',
                        cell: (task) => task.who,
                        sort: (task) => task.who,
                        csv: (task) => task.who,
                    },
                    {
                        id: 'reference',
                        header: 'Reference',
                        cell: (task) => (
                            <span className="font-mono text-xs whitespace-nowrap">
                                {task.reference}
                            </span>
                        ),
                        csv: (task) => task.reference,
                        wide: true,
                    },
                    {
                        id: 'since',
                        header: 'Waiting',
                        cell: (task) => (
                            <span className="whitespace-nowrap">
                                {task.since ? relative(task.since) : '—'}
                            </span>
                        ),
                        sort: (task) => task.since ?? '9999',
                        csv: (task) => task.since ?? '',
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (task) => (
                            <Status
                                value={task.status}
                                label={task.statusLabel}
                            />
                        ),
                        csv: (task) => task.statusLabel ?? task.status,
                    },
                ]}
                mobile={(task) => (
                    <span className="block">
                        <TaskTitle task={task} plain />
                        <span className="mt-0.5 block truncate text-sm">
                            {task.who}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-ink">
                            <TaskBadges task={task} />
                            <Status
                                value={task.status}
                                label={task.statusLabel}
                            />
                            {task.since && <span>{relative(task.since)}</span>}
                        </span>
                    </span>
                )}
            />

            {decisions.length > 0 && (
                <Panel title="Your decisions on this visit">
                    <ul className="divide-y divide-line text-sm">
                        {decisions.map((row) => (
                            <li key={row.id} className="py-2">
                                <p>{row.text}</p>
                                <p className="flex items-center gap-2 text-xs text-muted-ink">
                                    {relative(row.at)}
                                    {row.live ? (
                                        <LiveTag />
                                    ) : (
                                        <span>
                                            Preview: no record was changed
                                        </span>
                                    )}
                                </p>
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}

            <Sheet
                open={open !== null}
                onOpenChange={(next) => (next ? null : setOpen(null))}
            >
                <SheetContent
                    side="right"
                    className="w-full gap-0 bg-white p-0 sm:max-w-lg"
                >
                    {open && (
                        <TaskSheet
                            task={open}
                            live={live}
                            onFinish={(text, isLive) =>
                                finish(open, text, isLive)
                            }
                        />
                    )}
                </SheetContent>
            </Sheet>
        </div>
    );
}

function TaskTitle({ task, plain = false }: { task: Task; plain?: boolean }) {
    const Icon = queueIcons[task.queue];

    return (
        <span className="flex items-start gap-2">
            <Icon
                aria-hidden="true"
                className={`mt-0.5 h-4 w-4 shrink-0 ${task.urgent ? 'text-red-600' : 'text-brand'}`}
            />
            <span className="min-w-0 font-semibold">{task.what}</span>
            {!plain && <TaskBadges task={task} />}
        </span>
    );
}

function TaskBadges({ task }: { task: Task }) {
    return (
        <>
            {task.urgent && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                    <AlertTriangle aria-hidden="true" className="h-3 w-3" />
                    Urgent
                </span>
            )}
            <span className="shrink-0">
                {task.live ? <LiveTag /> : <SampleTag />}
            </span>
        </>
    );
}

/** One task, with what is needed to decide and the decision buttons. */
function TaskSheet({
    task,
    live,
    onFinish,
}: {
    task: Task;
    live: ModuleProps['live'];
    onFinish: (text: string, live: boolean) => void;
}) {
    const { go } = useCentre();
    const body: ReactNode[] = [];
    let actions: ReactNode = null;
    const decide = (verb: string) => (reason: string) =>
        onFinish(
            `You ${verb} ${task.reference} (${task.who})${reason ? `: “${reason}”` : ''}`,
            false,
        );
    const previewActions = (
        approve: string,
        reject: string,
        approveNote: string,
        financial = false,
    ) => (
        <>
            <ActionButton
                label={reject}
                variant="danger"
                danger
                description={`Say why. The person is told the reason.`}
                onDone={decide(`chose “${reject.toLowerCase()}” for`)}
            />
            <ActionButton
                label={approve}
                variant="primary"
                needsReason={financial}
                description={approveNote}
                confirm={financial ? `Yes, ${approve.toLowerCase()}` : approve}
                onDone={decide(`chose “${approve.toLowerCase()}” for`)}
            />
        </>
    );

    if (task.id.startsWith('live-product-')) {
        const product = live.moderationProducts.find(
            (row) => `live-product-${row.id}` === task.id,
        );
        if (product) {
            const base = `/admin/operations/dashboard/products/${product.id}`;
            body.push(
                product.images.length > 0 && (
                    <div key="photos" className="flex gap-2 overflow-x-auto">
                        {product.images.map((src) => (
                            <img
                                key={src}
                                src={src}
                                alt={product.name}
                                className="h-28 w-28 shrink-0 rounded-lg object-cover"
                            />
                        ))}
                    </div>
                ),
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Price', money(product.price)],
                        ['Seller', product.sellerName],
                        ['Seller email', product.sellerEmail],
                        ['Sent', when(product.createdAt)],
                    ]}
                />,
                product.description && (
                    <p
                        key="description"
                        className="text-sm whitespace-pre-line"
                    >
                        {product.description}
                    </p>
                ),
            );
            actions = (
                <>
                    <ActionButton
                        label="Reject"
                        variant="danger"
                        danger
                        description="The seller sees your reason and can fix the listing."
                        live={(reason) =>
                            router.post(
                                `${base}/reject`,
                                { note: reason },
                                {
                                    preserveScroll: true,
                                    onSuccess: () =>
                                        onFinish(
                                            `You rejected “${product.name}”: “${reason}”`,
                                            true,
                                        ),
                                },
                            )
                        }
                    />
                    <ActionButton
                        label="Approve"
                        variant="primary"
                        needsReason={false}
                        description="It goes live in the marketplace straight away."
                        live={() =>
                            router.post(
                                `${base}/approve`,
                                {},
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        toast.success(
                                            `${product.name} is now live`,
                                        );
                                        onFinish(
                                            `You approved “${product.name}”`,
                                            true,
                                        );
                                    },
                                },
                            )
                        }
                    />
                </>
            );
        }
    } else if (task.id.startsWith('live-seller-')) {
        const row = live.dbSupportCases.find(
            (item) => `live-seller-${item.id}` === task.id,
        );
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Person', row.customer],
                        ['Email', row.customerEmail ?? '—'],
                        ['Shop name asked for', row.requestedShop ?? '—'],
                        ['Location', row.requestedLocation ?? '—'],
                        ['Case', row.id],
                        ['Waiting', row.age],
                    ]}
                />,
                row.message && (
                    <p
                        key="message"
                        className="rounded-lg bg-page px-3 py-2 text-sm whitespace-pre-line"
                    >
                        {row.message}
                    </p>
                ),
            );
            actions = (
                <>
                    <button
                        type="button"
                        onClick={() => go('support')}
                        className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-page"
                    >
                        Open the case
                    </button>
                    {row.userId !== undefined && (
                        <ApproveSeller
                            userId={row.userId}
                            name={row.customer}
                            canSell={row.userCanSell ?? false}
                            requestedShop={row.requestedShop ?? null}
                            requestedLocation={row.requestedLocation ?? null}
                            caseId={row.id}
                        />
                    )}
                </>
            );
        }
    } else if (task.id.startsWith('live-payout-')) {
        const row = live.dbPayouts.find(
            (item) => `live-payout-${item.id}` === task.id,
        );
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Business', row.business],
                        ['Amount', money(row.amount)],
                        ['Paid to', row.method],
                        ['Status', row.status],
                    ]}
                />,
                <p key="note" className="text-sm text-muted-ink">
                    Sending the money is not done from this screen yet. You can
                    put the request on hold while you check it.
                </p>,
            );
            actions = (
                <ActionButton
                    label="Put on hold"
                    variant="danger"
                    danger
                    description="The request stays, but cannot be paid until it is released."
                    live={() =>
                        router.post(
                            `/admin/payouts/${row.id}/hold`,
                            {},
                            {
                                preserveScroll: true,
                                onSuccess: () =>
                                    onFinish(
                                        `You put payout #${row.id} (${row.business}) on hold`,
                                        true,
                                    ),
                            },
                        )
                    }
                />
            );
        }
    } else if (task.queue === 'Verifications') {
        const row = verificationApplications.find(
            (item) => item.id === task.id,
        );
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Applicant', task.who],
                        ['Type', row.type],
                        ['Sent', when(row.submitted)],
                        ['Reviewer', row.reviewer ?? 'Not assigned'],
                    ]}
                />,
                <Section key="docs" title="Documents">
                    <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                        {row.docs.map((doc) => (
                            <li
                                key={doc.name}
                                className="flex items-center justify-between gap-2 px-3 py-2"
                            >
                                <span>{doc.name}</span>
                                <Status value={doc.status} />
                            </li>
                        ))}
                    </ul>
                </Section>,
                <Section key="history" title="History">
                    <Timeline events={row.history} />
                </Section>,
            );
            actions = previewActions(
                'Approve',
                'Reject',
                'They get the verified badge and can trade.',
            );
        }
    } else if (task.queue === 'Payouts') {
        const row = payouts.find((item) => item.id === task.id);
        if (row) {
            const parts = row.settlementIds
                .map((id) => settlementById(id))
                .filter((item) => item !== undefined);
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Paid to', task.who],
                        ['Destination', row.destination],
                        ['Asked for', money(row.amount)],
                        ['Available when asked', money(row.eligible)],
                    ]}
                />,
                row.amount > row.eligible && (
                    <p
                        key="warn"
                        className="flex gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
                    >
                        <AlertTriangle
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0"
                        />
                        This asks for more than was available.
                    </p>
                ),
                <Section key="calc" title="How the amount was worked out">
                    <ul className="divide-y divide-line text-sm">
                        {parts.map((part) => (
                            <li
                                key={part.id}
                                className="flex justify-between gap-2 py-1.5"
                            >
                                <span>
                                    Order {part.orderId}
                                    <span className="block text-xs text-muted-ink">
                                        {money(part.gross)} less{' '}
                                        {money(part.deductions)}
                                    </span>
                                </span>
                                <span className="font-semibold tabular-nums">
                                    {money(part.amount)}
                                </span>
                            </li>
                        ))}
                        <li className="flex justify-between gap-2 py-1.5 font-bold">
                            <span>Total</span>
                            <span className="tabular-nums">
                                {money(
                                    parts.reduce(
                                        (sum, part) => sum + part.amount,
                                        0,
                                    ),
                                )}
                            </span>
                        </li>
                    </ul>
                </Section>,
                <Section key="history" title="History">
                    <Timeline events={row.history} />
                </Section>,
            );
            actions = previewActions(
                'Approve payout',
                'Reject',
                `${money(row.amount)} would be sent to ${row.destination}. Check the figures first.`,
                true,
            );
        }
    } else if (task.queue === 'Refunds') {
        const row = refunds.find((item) => item.id === task.id);
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Customer', task.who],
                        [
                            'Order',
                            <Ref key="order" to="orders" id={row.orderId} />,
                        ],
                        ['Amount', money(row.amount)],
                        ['Full or part', row.full ? 'Full refund' : 'Part'],
                        ['Reason', row.reason],
                        ['Who pays for it', row.responsible],
                    ]}
                />,
                <Section key="history" title="History">
                    <Timeline events={row.history} />
                </Section>,
            );
            actions = previewActions(
                'Refund customer',
                'Reject',
                `${money(row.amount)} would go back to the customer. Any dispute stays open until you close it separately.`,
                true,
            );
        }
    } else if (task.queue === 'Reports') {
        const row = moderationCases.find((item) => item.id === task.id);
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Reported', `${row.kind}: ${row.target.label}`],
                        ['Reason', row.reason],
                        ['Reports', count(row.reports)],
                        ['Earlier reports upheld', count(row.previous)],
                    ]}
                />,
                row.evidence.length > 0 && (
                    <Section key="evidence" title="Evidence">
                        <ul className="list-disc space-y-1 pl-5 text-sm">
                            {row.evidence.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </Section>
                ),
                <Section key="history" title="History">
                    <Timeline events={row.history} />
                </Section>,
            );
            actions = previewActions(
                'Remove content',
                'Dismiss report',
                'The content is hidden from the marketplace and the owner is told why.',
                true,
            );
        }
    } else if (task.queue === 'Disputes') {
        const row = disputes.find((item) => item.id === task.id);
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Customer', task.who],
                        [
                            'Order',
                            <Ref key="order" to="orders" id={row.orderId} />,
                        ],
                        ['Problem', row.category],
                        ['Priority', row.priority],
                        ['Opened', when(row.opened)],
                        ['Answer due', when(row.dueBy)],
                    ]}
                />,
                <p key="description" className="text-sm">
                    {row.description}
                </p>,
            );
            actions = (
                <button
                    type="button"
                    onClick={() => go('disputes', row.id)}
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                    Open the case to resolve it
                </button>
            );
        }
    } else if (task.queue === 'Deliveries') {
        const row = deliveries.find((item) => item.id === task.id);
        if (row) {
            body.push(
                <Facts
                    key="facts"
                    columns="grid-cols-2"
                    items={[
                        ['Supplier', task.who],
                        [
                            'Order',
                            <Ref key="order" to="orders" id={row.orderId} />,
                        ],
                        ['Going to', row.destination],
                        ['Delivered by', row.courier],
                        ['Expected', when(row.expected)],
                    ]}
                />,
                <Section key="history" title="History">
                    <Timeline events={row.history} />
                </Section>,
            );
            actions = (
                <>
                    <ActionButton
                        label="Remind the supplier"
                        description="They get a message asking for an update on this delivery."
                        needsReason={false}
                        onDone={decide('reminded the supplier about')}
                    />
                    <button
                        type="button"
                        onClick={() => go('deliveries', row.id)}
                        className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                    >
                        Open delivery
                    </button>
                </>
            );
        }
    }

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="border-b border-line px-4 pt-4 pr-12 pb-3">
                <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-ink">
                    {task.queue}
                    {task.live ? <LiveTag /> : <SampleTag />}
                    {task.urgent && (
                        <span className="rounded-full bg-red-50 px-1.5 text-red-700 ring-1 ring-red-200">
                            Urgent
                        </span>
                    )}
                </p>
                <SheetTitle className="mt-1 text-lg font-bold">
                    {task.what}
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-ink">
                    {task.who} · {task.reference}
                    {task.since ? ` · since ${day(task.since)}` : ''}
                </SheetDescription>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {body}
                {task.record && (
                    <button
                        type="button"
                        onClick={() => go(task.section, task.record)}
                        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:underline"
                    >
                        Open the full record
                        <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                )}
                {!task.record && (
                    <button
                        type="button"
                        onClick={() => go(task.section)}
                        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:underline"
                    >
                        Open {itemOf(task.section).label}
                        <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] [&>*]:flex-1 sm:[&>*]:flex-none">
                    {actions}
                </div>
            )}
        </div>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h3 className="mb-2 text-sm font-semibold">{title}</h3>
            {children}
        </section>
    );
}
