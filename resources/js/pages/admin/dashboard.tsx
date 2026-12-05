import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    CheckCircle2,
    ClipboardCheck,
    LayoutDashboard,
    LifeBuoy,
    Settings,
    ShoppingBag,
    Store,
    UserCheck,
    Users,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Avatar,
    Badge,
    card,
    Chips,
    formatDate,
    Notice,
    orderTone,
    paymentTone,
    roleTone,
    SalesChart,
    SearchBox,
    SectionHead,
    Stat,
    statusTone,
    Table,
} from '@/components/workspace/ui';
import WorkspaceShell from '@/components/workspace/workspace-shell';
import type { WorkspaceNavItem } from '@/components/workspace/workspace-shell';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';

type Role = 'Superadmin' | 'Operations' | 'Support' | 'Finance';
type Section =
    | 'Overview'
    | 'Catalog & Moderation'
    | 'Orders'
    | 'Users'
    | 'Payouts'
    | 'Supplier applications'
    | 'Support'
    | 'Settings';

type Submission = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    sellerName: string;
    sellerEmail: string;
    createdAt: string | null;
    images: string[];
};

type Order = {
    id: string;
    buyer: string;
    seller: string;
    total: number;
    status: string;
    statusKey: string;
    paymentStatus: string;
    createdAt: string | null;
};

type Props = {
    workspace: Role;
    actorName: string;
    initialSection: string;
    moderationProducts: Submission[];
    liveStats: {
        totalUsers: number;
        totalSellers: number;
        totalBrokers: number;
        totalOrders: number;
        paidOrderVolume: number;
        pendingModerationCount: number;
    };
    recentOrders: Order[];
    registeredUsers: {
        id: string;
        name: string;
        email: string | null;
        role: string;
        roleKey: string;
        joinedAt: string | null;
    }[];
    dbPayouts: {
        id: string;
        business: string;
        method: string;
        amount: number;
        status: string;
    }[];
    dbSupportCases: {
        id: string;
        subject: string;
        customer: string;
        customerEmail?: string;
        message?: string;
        orderId: string | null;
        priority: string;
        age: string;
        status: string;
    }[];
    supplierApplications: {
        id: number;
        reference: string;
        shop: string | null;
        applicant: string;
        email: string;
        status: string;
        statusLabel: string;
        submittedAt: string | null;
    }[];
    verificationDocuments: {
        type: string;
        label: string;
        mode: 'required' | 'optional' | 'off';
    }[];
    dbPlatformSettings: {
        commission: string;
        brokerCap: string;
        payoutSchedule: string;
        supportEmail: string;
    };
    salesTrend: { date: string; amount: number }[];
    orderStatusCounts: Record<string, number>;
};

const sections: Record<Role, Section[]> = {
    Superadmin: [
        'Overview',
        'Catalog & Moderation',
        'Orders',
        'Users',
        'Payouts',
        'Supplier applications',
        'Support',
        'Settings',
    ],
    Operations: [
        'Overview',
        'Catalog & Moderation',
        'Supplier applications',
        'Orders',
        'Users',
    ],
    Support: ['Overview', 'Support', 'Orders'],
    Finance: ['Overview', 'Payouts', 'Orders'],
};

const icons = {
    Overview: LayoutDashboard,
    'Catalog & Moderation': ClipboardCheck,
    Orders: ShoppingBag,
    Users,
    Payouts: Wallet,
    'Supplier applications': UserCheck,
    Support: LifeBuoy,
    Settings,
} satisfies Record<Section, unknown>;

/** The ?section= value for each part, so a reload stays on it. */
const sectionKeys: Record<Section, string> = {
    Overview: 'overview',
    'Catalog & Moderation': 'catalog',
    Orders: 'orders',
    Users: 'users',
    Payouts: 'payouts',
    'Supplier applications': 'suppliers',
    Support: 'support',
    Settings: 'settings',
};

export default function AdminDashboard(props: Props) {
    const available = sections[props.workspace];
    const [section, setSection] = useState<Section>(
        available.includes(props.initialSection as Section)
            ? (props.initialSection as Section)
            : 'Overview',
    );
    const action = useForm({});
    const stats = props.liveStats;

    const pendingPayouts = props.dbPayouts.filter(
        (payout) => payout.status === 'Pending',
    ).length;
    const openCases = props.dbSupportCases.filter(
        (item) => item.status !== 'Resolved',
    ).length;
    const badges: Partial<Record<Section, number>> = {
        'Catalog & Moderation': stats.pendingModerationCount,
        Payouts: pendingPayouts,
        'Supplier applications': props.supplierApplications.filter(
            (item) => item.status === 'submitted',
        ).length,
        Support: openCases,
    };

    const open = (next: Section) => {
        setSection(next);
        const url = new URL(window.location.href);
        if (next === 'Overview') {
            url.searchParams.delete('section');
        } else {
            url.searchParams.set('section', sectionKeys[next]);
        }
        window.history.replaceState(window.history.state, '', url);
        window.scrollTo({ top: 0 });
    };

    const items: WorkspaceNavItem<Section>[] = available.map((item) => ({
        id: item,
        label: item === 'Catalog & Moderation' ? 'Product reviews' : item,
        icon: icons[item],
        badge: badges[item],
    }));

    const firstName = props.actorName.split(' ')[0];

    return (
        <WorkspaceShell
            workspace={
                props.workspace === 'Superadmin' ? 'Admin' : props.workspace
            }
            items={items}
            active={section}
            onSelect={open}
            title={
                section === 'Overview'
                    ? `Welcome back, ${firstName}`
                    : section === 'Catalog & Moderation'
                      ? 'Product reviews'
                      : section
            }
            subtitle={
                section === 'Overview'
                    ? `${props.workspace} · ${new Intl.DateTimeFormat('en-UG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}`
                    : undefined
            }
        >
            <Head title={`${props.workspace} workspace — Aire`} />
            <Errors errors={action.errors} />

            {section === 'Overview' && (
                <Overview
                    props={props}
                    available={available}
                    pendingPayouts={pendingPayouts}
                    openCases={openCases}
                    open={open}
                />
            )}

            {section === 'Catalog & Moderation' &&
                (props.moderationProducts.length === 0 ? (
                    <EmptyState title="No products waiting for review">
                        New listings from sellers appear here before they go
                        live.
                    </EmptyState>
                ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                        {props.moderationProducts.map((product) => (
                            <Review key={product.id} product={product} />
                        ))}
                    </div>
                ))}

            {section === 'Orders' && (
                <OrdersSection orders={props.recentOrders} />
            )}

            {section === 'Users' && (
                <UsersSection users={props.registeredUsers} />
            )}

            {section === 'Payouts' && (
                <div className="space-y-4">
                    <Notice>
                        Approving payouts is paused until balances can be
                        verified. You can still put a request on hold.
                    </Notice>
                    {props.dbPayouts.length === 0 ? (
                        <EmptyState title="No payout requests" />
                    ) : (
                        <Table
                            head={[
                                'Request',
                                'Seller or broker',
                                'Method',
                                'Amount',
                                'Status',
                                '',
                            ]}
                            rows={props.dbPayouts.map((payout) => [
                                <span key="id" className="font-medium">
                                    #{payout.id}
                                </span>,
                                payout.business,
                                payout.method,
                                <span
                                    key="a"
                                    className="font-semibold whitespace-nowrap"
                                >
                                    {money(payout.amount)}
                                </span>,
                                <Badge key="s" tone={statusTone(payout.status)}>
                                    {payout.status}
                                </Badge>,
                                payout.status === 'Pending' ? (
                                    <button
                                        key="b"
                                        type="button"
                                        onClick={() =>
                                            action.post(
                                                `/admin/payouts/${payout.id}/hold`,
                                                { preserveScroll: true },
                                            )
                                        }
                                        className={`${secondaryButtonClass} min-h-9 px-3 py-1.5`}
                                    >
                                        Put on hold
                                    </button>
                                ) : null,
                            ])}
                        />
                    )}
                </div>
            )}

            {section === 'Support' &&
                (props.dbSupportCases.length === 0 ? (
                    <EmptyState title="No support cases">
                        Questions from shoppers and sellers show up here.
                    </EmptyState>
                ) : (
                    <ul className="space-y-3">
                        {props.dbSupportCases.map((item) => (
                            <li
                                key={item.id}
                                className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                                        {item.subject}
                                        {item.priority === 'High' && (
                                            <Badge tone="red">
                                                High priority
                                            </Badge>
                                        )}
                                    </p>
                                    <p className="mt-0.5 text-sm text-muted-ink">
                                        {item.customer} · {item.age}
                                        {item.orderId &&
                                            ` · Order ${item.orderId}`}
                                    </p>
                                    {item.message && (
                                        <details className="mt-3 rounded-lg border border-line bg-page/60 p-3 text-sm">
                                            <summary className="cursor-pointer font-medium">
                                                View request details · #
                                                {item.id}
                                            </summary>
                                            {item.customerEmail && (
                                                <a
                                                    href={`mailto:${item.customerEmail}`}
                                                    className="mt-3 block font-medium break-all text-brand hover:underline"
                                                >
                                                    {item.customerEmail}
                                                </a>
                                            )}
                                            <p className="mt-3 break-words whitespace-pre-wrap text-ink">
                                                {item.message}
                                            </p>
                                            {(item.subject ===
                                                'Seller access request' ||
                                                item.subject ===
                                                    'Broker access request') && (
                                                <p className="mt-3 text-xs text-amber-800">
                                                    Resolving this request does
                                                    not enable{' '}
                                                    {item.subject ===
                                                    'Broker access request'
                                                        ? 'brokering'
                                                        : 'selling'}
                                                    . An administrator must
                                                    enable that access
                                                    separately.
                                                </p>
                                            )}
                                        </details>
                                    )}
                                </div>
                                <select
                                    aria-label={`Status of ${item.subject}`}
                                    value={item.status.toLowerCase()}
                                    onChange={(event) =>
                                        router.patch(
                                            `/admin/support-cases/${item.id}`,
                                            { status: event.target.value },
                                            { preserveScroll: true },
                                        )
                                    }
                                    className={`${inputClass} sm:max-w-44`}
                                >
                                    <option value="open">Open</option>
                                    <option value="investigating">
                                        Investigating
                                    </option>
                                    <option value="resolved">Resolved</option>
                                </select>
                            </li>
                        ))}
                    </ul>
                ))}

            {section === 'Supplier applications' && (
                <SupplierApplicationsSection
                    applications={props.supplierApplications}
                />
            )}

            {section === 'Settings' && (
                <div className="space-y-5">
                    <PlatformSettings settings={props.dbPlatformSettings} />
                    {props.verificationDocuments.length > 0 && (
                        <VerificationDocuments
                            documents={props.verificationDocuments}
                        />
                    )}
                </div>
            )}
        </WorkspaceShell>
    );
}

function Overview({
    props,
    available,
    pendingPayouts,
    openCases,
    open,
}: {
    props: Props;
    available: Section[];
    pendingPayouts: number;
    openCases: number;
    open: (section: Section) => void;
}) {
    const stats = props.liveStats;
    const counts = props.orderStatusCounts;
    const troubled = (counts.needs_attention ?? 0) + (counts.disputed ?? 0);
    const customers = Math.max(
        stats.totalUsers - stats.totalSellers - stats.totalBrokers,
        0,
    );

    const tasks = [
        {
            section: 'Catalog & Moderation' as Section,
            count: stats.pendingModerationCount,
            text: (n: number) =>
                n === 1
                    ? 'product waiting for review'
                    : 'products waiting for review',
            icon: ClipboardCheck,
        },
        {
            section: 'Orders' as Section,
            count: troubled,
            text: (n: number) =>
                n === 1
                    ? 'order disputed or needing attention'
                    : 'orders disputed or needing attention',
            icon: AlertTriangle,
        },
        {
            section: 'Payouts' as Section,
            count: pendingPayouts,
            text: (n: number) =>
                n === 1 ? 'payout request pending' : 'payout requests pending',
            icon: Banknote,
        },
        {
            section: 'Support' as Section,
            count: openCases,
            text: (n: number) =>
                n === 1 ? 'support case open' : 'support cases open',
            icon: LifeBuoy,
        },
    ].filter((task) => available.includes(task.section) && task.count > 0);

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <Stat
                    icon={Banknote}
                    label="Paid sales"
                    value={money(stats.paidOrderVolume)}
                    note="All time, successful payments"
                />
                <Stat
                    icon={ShoppingBag}
                    label="Orders"
                    value={stats.totalOrders.toLocaleString('en-UG')}
                    note={`${counts.pending_payment ?? 0} waiting for payment`}
                    onClick={
                        available.includes('Orders')
                            ? () => open('Orders')
                            : undefined
                    }
                />
                <Stat
                    icon={Users}
                    label="People"
                    value={stats.totalUsers.toLocaleString('en-UG')}
                    note={`${customers} shoppers · ${stats.totalSellers} sellers · ${stats.totalBrokers} brokers`}
                    onClick={
                        available.includes('Users')
                            ? () => open('Users')
                            : undefined
                    }
                />
                <Stat
                    icon={Store}
                    label="To review"
                    value={String(stats.pendingModerationCount)}
                    note={
                        stats.pendingModerationCount > 0
                            ? 'Products waiting to go live'
                            : 'Nothing waiting'
                    }
                    highlight={stats.pendingModerationCount > 0}
                    onClick={
                        available.includes('Catalog & Moderation')
                            ? () => open('Catalog & Moderation')
                            : undefined
                    }
                />
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
                <SalesChart
                    trend={props.salesTrend}
                    className="lg:col-span-2"
                />

                <section className={`${card} min-w-0 p-5`}>
                    <h2 className="font-bold">Needs your attention</h2>
                    {tasks.length === 0 ? (
                        <div className="mt-6 flex flex-col items-center py-4 text-center">
                            <CheckCircle2
                                aria-hidden="true"
                                className="h-10 w-10 text-green-600"
                            />
                            <p className="mt-2 font-semibold">All clear</p>
                            <p className="text-sm text-muted-ink">
                                Nothing is waiting on you right now.
                            </p>
                        </div>
                    ) : (
                        <ul className="mt-3 divide-y divide-line">
                            {tasks.map((task) => {
                                const Icon = task.icon;
                                return (
                                    <li key={task.section}>
                                        <button
                                            type="button"
                                            onClick={() => open(task.section)}
                                            className="group flex min-h-14 w-full items-center gap-3 py-2 text-left"
                                        >
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                                <Icon
                                                    aria-hidden="true"
                                                    className="h-5 w-5"
                                                />
                                            </span>
                                            <span className="flex-1 text-sm">
                                                <span className="font-bold">
                                                    {task.count}
                                                </span>{' '}
                                                {task.text(task.count)}
                                            </span>
                                            <ArrowRight
                                                aria-hidden="true"
                                                className="h-4 w-4 text-muted-ink transition-transform group-hover:translate-x-0.5"
                                            />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
                <section className={`${card} min-w-0 lg:col-span-2`}>
                    <SectionHead
                        title="Latest orders"
                        action={
                            available.includes('Orders') ? (
                                <button
                                    type="button"
                                    onClick={() => open('Orders')}
                                    className="text-sm font-semibold text-brand hover:underline"
                                >
                                    See all
                                </button>
                            ) : null
                        }
                    />
                    {props.recentOrders.length === 0 ? (
                        <p className="px-5 pb-5 text-sm text-muted-ink">
                            No orders yet.
                        </p>
                    ) : (
                        <ul className="divide-y divide-line">
                            {props.recentOrders.slice(0, 6).map((order) => (
                                <li
                                    key={order.id}
                                    className="flex items-center gap-3 px-5 py-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold">
                                            {order.buyer}
                                            <span className="font-normal text-muted-ink">
                                                {' '}
                                                · {order.id}
                                            </span>
                                        </p>
                                        <p className="truncate text-xs text-muted-ink">
                                            from {order.seller} ·{' '}
                                            {formatDate(order.createdAt)}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 flex-col items-end gap-1">
                                        <span className="text-sm font-semibold whitespace-nowrap">
                                            {money(order.total)}
                                        </span>
                                        <Badge
                                            tone={orderTone(order.statusKey)}
                                        >
                                            {order.status}
                                        </Badge>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className={`${card} min-w-0`}>
                    <SectionHead
                        title="New members"
                        action={
                            available.includes('Users') ? (
                                <button
                                    type="button"
                                    onClick={() => open('Users')}
                                    className="text-sm font-semibold text-brand hover:underline"
                                >
                                    See all
                                </button>
                            ) : null
                        }
                    />
                    <ul className="divide-y divide-line">
                        {props.registeredUsers.slice(0, 6).map((user) => (
                            <li
                                key={user.id}
                                className="flex items-center gap-3 px-5 py-3"
                            >
                                <Avatar name={user.name} />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">
                                        {user.name}
                                    </p>
                                    <p className="text-xs text-muted-ink">
                                        Joined {formatDate(user.joinedAt)}
                                    </p>
                                </div>
                                <Badge tone={roleTone(user.roleKey)}>
                                    {user.role}
                                </Badge>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </div>
    );
}

const orderFilters = [
    { value: 'all', label: 'All' },
    { value: 'pending_payment', label: 'Waiting for payment' },
    { value: 'processing', label: 'Processing' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'problem', label: 'Problems' },
] as const;
type OrderFilter = (typeof orderFilters)[number]['value'];

function OrdersSection({ orders }: { orders: Order[] }) {
    const [filter, setFilter] = useState<OrderFilter>('all');
    const [query, setQuery] = useState('');
    const matches = (order: Order, value: OrderFilter) =>
        value === 'all' ||
        (value === 'problem'
            ? ['needs_attention', 'disputed', 'cancelled'].includes(
                  order.statusKey,
              )
            : order.statusKey === value);
    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return orders.filter(
            (order) =>
                matches(order, filter) &&
                (q === '' ||
                    `${order.id} ${order.buyer} ${order.seller}`
                        .toLowerCase()
                        .includes(q)),
        );
    }, [orders, filter, query]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Chips
                    value={filter}
                    onChange={setFilter}
                    options={orderFilters.map((option) => ({
                        ...option,
                        count: orders.filter((order) =>
                            matches(order, option.value),
                        ).length,
                    }))}
                />
                <SearchBox
                    value={query}
                    onChange={setQuery}
                    label="Search orders"
                />
            </div>
            <p className="text-xs text-muted-ink">
                The latest {orders.length} orders.
            </p>
            {shown.length === 0 ? (
                <EmptyState title="No orders match" />
            ) : (
                <Table
                    head={[
                        'Order',
                        'Buyer',
                        'Shop',
                        'Total',
                        'Payment',
                        'Status',
                        'Date',
                    ]}
                    rows={shown.map((order) => [
                        <span
                            key="id"
                            className="font-medium whitespace-nowrap"
                        >
                            {order.id}
                        </span>,
                        order.buyer,
                        <span key="s" className="text-muted-ink">
                            {order.seller}
                        </span>,
                        <span
                            key="t"
                            className="font-semibold whitespace-nowrap"
                        >
                            {money(order.total)}
                        </span>,
                        <Badge key="p" tone={paymentTone(order.paymentStatus)}>
                            {order.paymentStatus.charAt(0).toUpperCase() +
                                order.paymentStatus.slice(1)}
                        </Badge>,
                        <Badge key="st" tone={orderTone(order.statusKey)}>
                            {order.status}
                        </Badge>,
                        <span
                            key="d"
                            className="whitespace-nowrap text-muted-ink"
                        >
                            {formatDate(order.createdAt)}
                        </span>,
                    ])}
                    phone={shown.map((order) => (
                        <div key={order.id} className="space-y-2">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate font-semibold">
                                        {order.buyer}
                                    </p>
                                    <p className="truncate text-xs text-muted-ink">
                                        {order.id} · {order.seller}
                                    </p>
                                </div>
                                <span className="shrink-0 font-bold">
                                    {money(order.total)}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <Badge tone={orderTone(order.statusKey)}>
                                    {order.status}
                                </Badge>
                                {order.statusKey !== 'pending_payment' && (
                                    <Badge
                                        tone={paymentTone(order.paymentStatus)}
                                    >
                                        Payment {order.paymentStatus}
                                    </Badge>
                                )}
                                <span className="ml-auto text-xs text-muted-ink">
                                    {formatDate(order.createdAt)}
                                </span>
                            </div>
                        </div>
                    ))}
                />
            )}
        </div>
    );
}

function UsersSection({ users }: { users: Props['registeredUsers'] }) {
    const [role, setRole] = useState('all');
    const [query, setQuery] = useState('');
    const roles = [
        ...new Map(users.map((user) => [user.roleKey, user.role])).entries(),
    ];
    const shown = users.filter((user) => {
        const q = query.trim().toLowerCase();
        return (
            (role === 'all' || user.roleKey === role) &&
            (q === '' ||
                `${user.name} ${user.email ?? ''}`.toLowerCase().includes(q))
        );
    });

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Chips
                    value={role}
                    onChange={setRole}
                    options={[
                        {
                            value: 'all',
                            label: 'Everyone',
                            count: users.length,
                        },
                        ...roles.map(([key, name]) => ({
                            value: key,
                            label: name,
                            count: users.filter((user) => user.roleKey === key)
                                .length,
                        })),
                    ]}
                />
                <SearchBox
                    value={query}
                    onChange={setQuery}
                    label="Search by name or email"
                />
            </div>
            <p className="text-xs text-muted-ink">
                The newest {users.length} members.
            </p>
            {shown.length === 0 ? (
                <EmptyState title="Nobody matches" />
            ) : (
                <Table
                    head={['Name', 'Email', 'Role', 'Joined']}
                    rows={shown.map((user) => [
                        <span
                            key="n"
                            className="flex items-center gap-3 font-medium"
                        >
                            <Avatar name={user.name} />
                            {user.name}
                        </span>,
                        <span key="e" className="break-all text-muted-ink">
                            {user.email ?? '—'}
                        </span>,
                        <Badge key="r" tone={roleTone(user.roleKey)}>
                            {user.role}
                        </Badge>,
                        <span
                            key="j"
                            className="whitespace-nowrap text-muted-ink"
                        >
                            {formatDate(user.joinedAt)}
                        </span>,
                    ])}
                    phone={shown.map((user) => (
                        <div key={user.id} className="flex items-center gap-3">
                            <Avatar name={user.name} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">
                                    {user.name}
                                </p>
                                <p className="truncate text-xs text-muted-ink">
                                    {user.email ?? 'No email'} · Joined{' '}
                                    {formatDate(user.joinedAt)}
                                </p>
                            </div>
                            <Badge tone={roleTone(user.roleKey)}>
                                {user.role}
                            </Badge>
                        </div>
                    ))}
                />
            )}
        </div>
    );
}

function Review({ product }: { product: Submission }) {
    const form = useForm({ note: '' });
    const base = `/admin/operations/dashboard/products/${product.id}`;
    const images = product.images.length ? product.images : [null];

    return (
        <article className={`${card} p-4 sm:p-5`}>
            <div className="flex gap-4">
                <Photo
                    src={images[0]}
                    alt={product.name}
                    className="h-28 w-28 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                    <p className="font-bold">{product.name}</p>
                    <p className="mt-0.5 text-lg font-bold text-brand">
                        {money(product.price)}
                    </p>
                    <p className="mt-1 truncate text-sm text-muted-ink">
                        {product.sellerName} · {product.sellerEmail}
                    </p>
                    <p className="text-xs text-muted-ink">
                        Sent {formatDate(product.createdAt)}
                    </p>
                </div>
            </div>
            {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto">
                    {images.slice(1).map((image, index) => (
                        <Photo
                            key={image ?? index}
                            src={image}
                            alt={product.name}
                            className="h-16 w-16 shrink-0 rounded-lg"
                        />
                    ))}
                </div>
            )}
            {product.description && (
                <p className="mt-3 line-clamp-4 text-sm whitespace-pre-line text-ink/80">
                    {product.description}
                </p>
            )}
            <textarea
                aria-label={`Reason for rejecting ${product.name}`}
                placeholder="Reason, if you reject it (the seller sees this)"
                rows={2}
                value={form.data.note}
                onChange={(event) => form.setData('note', event.target.value)}
                className={`${inputClass} mt-3`}
            />
            <Errors errors={form.errors} />
            <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    disabled={form.processing}
                    onClick={() => form.post(`${base}/approve`)}
                    className={buttonClass}
                >
                    Approve
                </button>
                <button
                    type="button"
                    disabled={form.processing}
                    onClick={() => form.post(`${base}/reject`)}
                    className={secondaryButtonClass}
                >
                    Reject
                </button>
            </div>
        </article>
    );
}

function PlatformSettings({
    settings,
}: {
    settings: Props['dbPlatformSettings'];
}) {
    const form = useForm({
        platform_fee_percent: settings.commission,
        broker_markup_cap: settings.brokerCap,
        payout_schedule: settings.payoutSchedule,
        support_email: settings.supportEmail,
    });
    const save = (event: FormEvent) => {
        event.preventDefault();
        form.patch('/admin/settings', { preserveScroll: true });
    };
    const fields = [
        [
            'platform_fee_percent',
            'Platform fee (%)',
            'number',
            'Taken from each paid order.',
        ],
        [
            'broker_markup_cap',
            'Highest broker markup (%)',
            'number',
            'Brokers cannot add more than this.',
        ],
        [
            'payout_schedule',
            'Payout schedule',
            'text',
            'Shown to sellers and brokers.',
        ],
        [
            'support_email',
            'Support email',
            'email',
            'Where shoppers can write to you.',
        ],
    ] as const;

    return (
        <form onSubmit={save} className={`${card} max-w-2xl p-5 sm:p-6`}>
            <h2 className="font-bold">Marketplace settings</h2>
            <p className="text-sm text-muted-ink">
                These apply to every shop on Aire.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {fields.map(([field, text, type, hint]) => (
                    <label key={field} className="block text-sm font-medium">
                        {text}
                        <input
                            required
                            type={type}
                            step={type === 'number' ? '0.01' : undefined}
                            value={form.data[field]}
                            onChange={(event) =>
                                form.setData(field, event.target.value)
                            }
                            className={`${inputClass} mt-1.5`}
                        />
                        <span className="mt-1 block text-xs font-normal text-muted-ink">
                            {hint}
                        </span>
                    </label>
                ))}
            </div>
            <Errors errors={form.errors} />
            <div className="mt-6 flex items-center gap-3">
                <button disabled={form.processing} className={buttonClass}>
                    Save settings
                </button>
                {form.recentlySuccessful && (
                    <p
                        role="status"
                        className="text-sm font-medium text-green-700"
                    >
                        Saved.
                    </p>
                )}
            </div>
        </form>
    );
}

const applicationTone = (status: string) =>
    (
        {
            submitted: 'blue',
            changes_requested: 'amber',
            approved: 'green',
            rejected: 'red',
        } as const
    )[status as 'submitted'] ?? 'grey';

function SupplierApplicationsSection({
    applications,
}: {
    applications: Props['supplierApplications'];
}) {
    if (applications.length === 0) {
        return (
            <EmptyState title="No supplier applications yet">
                Applications appear here once someone sends them from Sell on
                Aire.
            </EmptyState>
        );
    }

    return (
        <ul className={`${card} divide-y divide-line`}>
            {applications.map((application) => (
                <li key={application.id}>
                    <Link
                        href={`/admin/supplier-applications/${application.id}`}
                        className="flex items-center gap-3 p-4 hover:bg-page"
                    >
                        <Avatar
                            name={application.shop ?? application.applicant}
                        />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">
                                {application.shop ?? 'Unnamed shop'}
                            </span>
                            <span className="block truncate text-sm text-muted-ink">
                                {application.applicant} ·{' '}
                                {application.reference}
                                {application.submittedAt
                                    ? ` · ${formatDate(application.submittedAt)}`
                                    : ''}
                            </span>
                        </span>
                        <Badge tone={applicationTone(application.status)}>
                            {application.statusLabel}
                        </Badge>
                        <ArrowRight
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 text-muted-ink"
                        />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function VerificationDocuments({
    documents,
}: {
    documents: Props['verificationDocuments'];
}) {
    const form = useForm({
        documents: Object.fromEntries(
            documents.map((document) => [document.type, document.mode]),
        ) as Record<string, string>,
    });
    const save = (event: FormEvent) => {
        event.preventDefault();
        form.patch('/admin/settings/documents', { preserveScroll: true });
    };

    return (
        <form onSubmit={save} className={`${card} max-w-2xl p-5 sm:p-6`}>
            <h2 className="font-bold">Verification documents</h2>
            <p className="text-sm text-muted-ink">
                Choose which papers suppliers must send. Papers about a
                registered business are only asked of registered businesses.
            </p>
            <ul className="mt-4 divide-y divide-line">
                {documents.map((document) => (
                    <li
                        key={document.type}
                        className="flex items-center justify-between gap-3 py-3"
                    >
                        <label
                            htmlFor={`doc-${document.type}`}
                            className="text-sm font-medium"
                        >
                            {document.label}
                        </label>
                        <select
                            id={`doc-${document.type}`}
                            value={form.data.documents[document.type]}
                            onChange={(event) =>
                                form.setData('documents', {
                                    ...form.data.documents,
                                    [document.type]: event.target.value,
                                })
                            }
                            className={`${inputClass} w-36`}
                        >
                            <option value="required">Required</option>
                            <option value="optional">Optional</option>
                            <option value="off">Not asked</option>
                        </select>
                    </li>
                ))}
            </ul>
            <Errors errors={form.errors} />
            <div className="mt-5 flex items-center gap-3">
                <button disabled={form.processing} className={buttonClass}>
                    Save documents
                </button>
                {form.recentlySuccessful && (
                    <p
                        role="status"
                        className="text-sm font-medium text-green-700"
                    >
                        Saved.
                    </p>
                )}
            </div>
        </form>
    );
}
