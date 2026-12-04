import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    CheckCircle2,
    ClipboardCheck,
    History,
    LayoutDashboard,
    LifeBuoy,
    Settings,
    ShoppingBag,
    Store,
    UserCheck,
    Users,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import {
    Avatar,
    Badge,
    card,
    formatDate,
    Notice,
    orderTone,
    roleTone,
    SalesChart,
    SectionHead,
    Stat,
    statusTone,
    Table,
} from '@/components/workspace/ui';
import {
    ActivitySection,
    ApproveSeller,
    PeopleSection,
} from '@/components/admin/people';
import type { ActivityEntry, People } from '@/components/admin/people';
import {
    OrdersSection,
    PlatformSettings,
    Review,
} from '@/components/admin/live';
import type { LiveOrder, LiveSubmission } from '@/components/admin/live';
import {
    SupplierApplicationsSection,
    VerificationDocuments,
} from '@/components/admin/supplier-applications';
import AdminCentre from '@/components/admin-centre/centre';
import WorkspaceShell from '@/components/workspace/workspace-shell';
import type { WorkspaceNavItem } from '@/components/workspace/workspace-shell';
import {
    EmptyState,
    Errors,
    inputClass,
    money,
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
    | 'Settings'
    | 'Activity';

type Submission = LiveSubmission;

type Order = LiveOrder;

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
        userId?: number;
        userCanSell?: boolean;
        requestedShop?: string | null;
        requestedLocation?: string | null;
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
    /** Searchable, paged list for Superadmin and Operations. */
    people: People | null;
    /** Access changes, for the superadmin only. */
    activity: ActivityEntry[];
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
        'Activity',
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
    Activity: History,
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
    Activity: 'activity',
};

/**
 * Superadmins get the full Super Admin Centre. Operations, Support and
 * Finance keep their focused workspace.
 */
export default function AdminDashboard(props: Props) {
    if (props.workspace === 'Superadmin') {
        return <AdminCentre live={props} />;
    }

    return <StaffWorkspace {...props} />;
}

function StaffWorkspace(props: Props) {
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

            {section === 'Users' && props.people && (
                <PeopleSection
                    people={props.people}
                    canManage={props.workspace === 'Superadmin'}
                />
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
                                    {item.userId !== undefined && (
                                        <div className="mt-3">
                                            <ApproveSeller
                                                userId={item.userId}
                                                name={item.customer}
                                                canSell={
                                                    item.userCanSell ?? false
                                                }
                                                requestedShop={
                                                    item.requestedShop ?? null
                                                }
                                                requestedLocation={
                                                    item.requestedLocation ??
                                                    null
                                                }
                                                caseId={item.id}
                                            />
                                        </div>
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

            {section === 'Activity' && (
                <ActivitySection entries={props.activity} />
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
