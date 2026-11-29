import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

type AdminSection =
    | 'Overview'
    | 'Users & Businesses'
    | 'Catalog & Moderation'
    | 'Orders & Requests'
    | 'Finance'
    | 'Support & Disputes'
    | 'Reports'
    | 'Platform Settings'
    | 'Access & Audit';

type VerificationState = 'Verified' | 'Pending' | 'Rejected';
type AccountState = 'Active' | 'Suspended';
type ListingState = 'Live' | 'Pending review' | 'Flagged' | 'Rejected';
type OrderState = 'Processing' | 'Shipped' | 'Delivered' | 'Disputed';
type PayoutState = 'Pending' | 'Approved' | 'On hold';
type CaseState = 'Open' | 'Investigating' | 'Resolved';
type AdminRole = 'Superadmin' | 'Operations' | 'Finance' | 'Support';

type PlatformUser = {
    id: string;
    name: string;
    email: string;
    type: 'Supplier' | 'Broker' | 'Customer';
    verification: VerificationState;
    status: AccountState;
    location: string;
};

type Listing = {
    id: string;
    name: string;
    owner: string;
    type: 'Supplier' | 'Broker';
    reports: number;
    status: ListingState;
};

type PlatformOrder = {
    id: string;
    buyer: string;
    seller: string;
    total: number;
    status: OrderState;
};

type Payout = {
    id: string;
    business: string;
    method: string;
    amount: number;
    status: PayoutState;
};

type SupportCase = {
    id: string;
    subject: string;
    customer: string;
    orderId?: string;
    priority: 'High' | 'Normal';
    age: string;
    status: CaseState;
};

type AdminAccount = {
    name: string;
    email: string;
    role: AdminRole;
};

type ModerationProduct = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    sellerName: string;
    sellerEmail: string;
    createdAt: string | null;
};

type LiveStats = {
    totalUsers: number;
    totalSellers: number;
    totalBrokers: number;
    totalOrders: number;
    paidOrderVolume: number;
    pendingModerationCount: number;
};

type Props = {
    workspace: AdminRole;
    actorName: string;
    initialSection: AdminSection;
    moderationProducts: ModerationProduct[];
    liveStats?: LiveStats;
    recentOrders?: PlatformOrder[];
    registeredUsers?: Array<{
        id: string;
        name: string;
        email: string;
        role: string;
        joinedAt: string | null;
    }>;
    dbPayouts?: Payout[];
    dbSupportCases?: SupportCase[];
    dbPlatformSettings?: {
        commission: string;
        brokerCap: string;
        payoutSchedule: string;
        supportEmail: string;
    };
};

const sections: AdminSection[] = [
    'Overview',
    'Users & Businesses',
    'Catalog & Moderation',
    'Orders & Requests',
    'Finance',
    'Support & Disputes',
    'Reports',
    'Platform Settings',
    'Access & Audit',
];

const workspaceSections: Record<AdminRole, AdminSection[]> = {
    Superadmin: sections,
    Operations: ['Overview', 'Users & Businesses', 'Catalog & Moderation'],
    Support: ['Overview', 'Support & Disputes'],
    Finance: ['Overview', 'Finance', 'Reports'],
};

const workspaceLabels: Record<AdminRole, string> = {
    Superadmin: 'Superadmin',
    Operations: 'Operations admin',
    Support: 'Support admin',
    Finance: 'Finance admin',
};

const initialUsers: PlatformUser[] = [
    {
        id: 'USR-2841',
        name: 'Élair Parfumerie',
        email: 'hello@elair.ug',
        type: 'Supplier',
        verification: 'Verified',
        status: 'Active',
        location: 'Kampala',
    },
    {
        id: 'USR-2840',
        name: 'Kato Wholesale',
        email: 'sales@katowholesale.ug',
        type: 'Supplier',
        verification: 'Pending',
        status: 'Active',
        location: 'Kampala',
    },
    {
        id: 'USR-2838',
        name: 'Mirembe Connect',
        email: 'mirembe@example.ug',
        type: 'Broker',
        verification: 'Pending',
        status: 'Active',
        location: 'Entebbe',
    },
    {
        id: 'USR-2836',
        name: 'Daniel K.',
        email: 'daniel.k@example.ug',
        type: 'Customer',
        verification: 'Verified',
        status: 'Active',
        location: 'Wakiso',
    },
    {
        id: 'USR-2833',
        name: 'Pearl Home Store',
        email: 'team@pearlhome.ug',
        type: 'Supplier',
        verification: 'Rejected',
        status: 'Suspended',
        location: 'Jinja',
    },
];

const initialListings: Listing[] = [
    {
        id: 'PRD-1042',
        name: 'Fleur Blanche Delicate',
        owner: 'Élair Parfumerie',
        type: 'Supplier',
        reports: 0,
        status: 'Live',
    },
    {
        id: 'PRD-1041',
        name: 'Aqua Tonic Fresh Eau',
        owner: 'Élair Parfumerie',
        type: 'Supplier',
        reports: 0,
        status: 'Live',
    },
    {
        id: 'PRD-1038',
        name: 'Premium wireless earbuds',
        owner: 'Kato Wholesale',
        type: 'Supplier',
        reports: 1,
        status: 'Pending review',
    },
    {
        id: 'PRD-1032',
        name: 'Imported skincare bundle',
        owner: 'Mirembe Connect',
        type: 'Broker',
        reports: 4,
        status: 'Flagged',
    },
];

const initialOrders: PlatformOrder[] = [
    {
        id: 'ORD-19231',
        buyer: 'Nadine L.',
        seller: 'Élair Parfumerie',
        total: 1125000,
        status: 'Shipped',
    },
    {
        id: 'ORD-19230',
        buyer: 'Daniel K.',
        seller: 'Élair Parfumerie',
        total: 710000,
        status: 'Processing',
    },
    {
        id: 'ORD-19227',
        buyer: 'Nadine L.',
        seller: 'Mirembe Connect',
        total: 1230000,
        status: 'Disputed',
    },
    {
        id: 'ORD-19225',
        buyer: 'Sarah M.',
        seller: 'Kato Wholesale',
        total: 465000,
        status: 'Delivered',
    },
];

const initialPayouts: Payout[] = [
    {
        id: 'PAY-0831',
        business: 'Élair Parfumerie',
        method: 'MTN MoMo ·· 4812',
        amount: 6300000,
        status: 'Pending',
    },
    {
        id: 'PAY-0830',
        business: 'Kato Wholesale',
        method: 'Airtel Money ·· 2206',
        amount: 2850000,
        status: 'Pending',
    },
    {
        id: 'PAY-0829',
        business: 'Mirembe Connect',
        method: 'MTN MoMo ·· 1004',
        amount: 1720000,
        status: 'On hold',
    },
];

const initialCases: SupportCase[] = [
    {
        id: 'DSP-0412',
        subject: 'Order not received',
        customer: 'Nadine L.',
        orderId: 'ORD-19231',
        priority: 'High',
        age: '2 hrs',
        status: 'Open',
    },
    {
        id: 'DSP-0411',
        subject: 'Item differs from listing',
        customer: 'Daniel K.',
        orderId: 'ORD-19227',
        priority: 'High',
        age: '1 day',
        status: 'Investigating',
    },
    {
        id: 'SUP-0407',
        subject: 'Update account phone number',
        customer: 'Sarah M.',
        priority: 'Normal',
        age: '2 days',
        status: 'Open',
    },
];

const initialAdmins: AdminAccount[] = [
    {
        name: 'Anthony Kimbugwe',
        email: 'anthony@shopmate.ug',
        role: 'Superadmin',
    },
    { name: 'Grace N.', email: 'grace.ops@shopmate.ug', role: 'Operations' },
    { name: 'David O.', email: 'david.finance@shopmate.ug', role: 'Finance' },
];

const formatMoney = (amount: number) => `UGX ${amount.toLocaleString('en-UG')}`;

function Badge({ value }: { value: string }) {
    const classes: Record<string, string> = {
        Verified: 'bg-green-50 text-green-700',
        Active: 'bg-green-50 text-green-700',
        Live: 'bg-green-50 text-green-700',
        Approved: 'bg-green-50 text-green-700',
        Resolved: 'bg-green-50 text-green-700',
        Pending: 'bg-amber-50 text-amber-700',
        'Pending review': 'bg-amber-50 text-amber-700',
        Open: 'bg-amber-50 text-amber-700',
        Processing: 'bg-amber-50 text-amber-700',
        Flagged: 'bg-red-50 text-red-700',
        Rejected: 'bg-red-50 text-red-700',
        Suspended: 'bg-red-50 text-red-700',
        Disputed: 'bg-red-50 text-red-700',
        'On hold': 'bg-orange-50 text-orange-700',
        Shipped: 'bg-gray-100 text-gray-700',
        Delivered: 'bg-emerald-50 text-emerald-700',
        Investigating: 'bg-gray-100 text-gray-700',
        High: 'bg-red-50 text-red-700',
        Normal: 'bg-gray-100 text-gray-600',
    };
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${classes[value] ?? 'bg-gray-100 text-gray-600'}`}
        >
            {value}
        </span>
    );
}

function MetricCard({
    label,
    value,
    note,
    change,
}: {
    label: string;
    value: string;
    note: string;
    change?: string;
}) {
    return (
        <article className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">
                {label}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
                <p className="text-xl font-bold text-gray-900 sm:text-2xl">
                    {value}
                </p>
                {change && (
                    <span className="text-xs font-semibold text-emerald-700">
                        {change}
                    </span>
                )}
            </div>
            <p className="mt-2 text-xs text-gray-500">{note}</p>
        </article>
    );
}

function PageHeading({
    title,
    description,
    action,
}: {
    title: string;
    description: string;
    action?: React.ReactNode;
}) {
    return (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
                <h2 className="text-xl font-bold text-gray-900">{title}</h2>
                <p className="mt-1 text-sm text-gray-500">{description}</p>
            </div>
            {action}
        </div>
    );
}

function AdminChart({
    period,
    metric,
    value,
}: {
    period: string;
    metric: string;
    value: string;
}) {
    const labels =
        period === '30 days'
            ? ['Week 1', 'Week 2', 'Week 3', 'Week 4']
            : period === '90 days'
              ? ['Sep', 'Oct', 'Nov']
              : ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    return (
        <div className="relative h-60 overflow-hidden rounded-lg bg-gradient-to-t from-gray-100 to-white">
            <div className="absolute inset-0 flex flex-col justify-between px-3 py-5">
                {[0, 1, 2, 3].map((line) => (
                    <div
                        key={line}
                        className="border-t border-dashed border-gray-200"
                    />
                ))}
            </div>
            <svg
                className="absolute inset-0 h-full w-full"
                viewBox="0 0 1000 250"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${metric} over ${period}`}
            >
                <path
                    d="M0,205 Q100,165 200,180 T400,125 T600,150 T800,75 T1000,95 L1000,250 L0,250 Z"
                    fill="rgba(17,24,39,.12)"
                />
                <path
                    d="M0,205 Q100,165 200,180 T400,125 T600,150 T800,75 T1000,95"
                    fill="none"
                    stroke="#111827"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <div className="absolute right-3 bottom-2 left-3 flex justify-between gap-1 text-[10px] text-gray-500 sm:text-xs">
                {labels.map((label) => (
                    <span key={label}>{label}</span>
                ))}
            </div>
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 rounded-lg bg-white p-3 shadow-lg">
                <p className="text-xs text-gray-500">Nov 2026</p>
                <p className="text-xs text-gray-500">{metric}</p>
                <p className="text-sm font-bold text-gray-900">{value}</p>
            </div>
        </div>
    );
}

function ModerationProductCard({ product }: { product: ModerationProduct }) {
    const approveForm = useForm({ note: '' });
    const rejectForm = useForm({ note: '' });

    function approve(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        approveForm.post(
            `/admin/operations/dashboard/products/${product.id}/approve`,
            { preserveScroll: true },
        );
    }

    function reject(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        rejectForm.post(
            `/admin/operations/dashboard/products/${product.id}/reject`,
            { preserveScroll: true },
        );
    }

    return (
        <article className="rounded-lg border border-gray-100 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-sm font-semibold text-gray-900">
                        {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                        Submitted by {product.sellerName} ·{' '}
                        {product.sellerEmail}
                        {product.createdAt ? ` · ${product.createdAt}` : ''}
                    </p>
                    {product.description && (
                        <p className="mt-3 text-sm whitespace-pre-wrap text-gray-600">
                            {product.description}
                        </p>
                    )}
                </div>
                <p className="shrink-0 rounded-md bg-gray-100 px-3 py-2 text-sm font-medium text-gray-900">
                    {formatMoney(Number(product.price))}
                </p>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-4">
                <form onSubmit={approve}>
                    <button
                        type="submit"
                        disabled={approveForm.processing}
                        className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                    >
                        {approveForm.processing
                            ? 'Approving…'
                            : 'Approve product'}
                    </button>
                </form>
                <form
                    onSubmit={reject}
                    className="flex min-w-0 flex-1 items-end gap-2"
                >
                    <label className="min-w-0 flex-1 text-xs font-medium text-gray-600">
                        Rejection reason
                        <input
                            required
                            maxLength={1000}
                            value={rejectForm.data.note}
                            onChange={(event) =>
                                rejectForm.setData('note', event.target.value)
                            }
                            className="mt-1.5 block w-full rounded-md border border-gray-200 px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-gray-500"
                        />
                    </label>
                    <button
                        type="submit"
                        disabled={rejectForm.processing}
                        className="rounded-lg border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        {rejectForm.processing ? 'Rejecting…' : 'Reject'}
                    </button>
                </form>
            </div>
            {rejectForm.errors.note && (
                <p className="mt-2 text-xs text-red-600">
                    {rejectForm.errors.note}
                </p>
            )}
        </article>
    );
}

export default function AdminDashboard({
    workspace,
    actorName,
    initialSection,
    moderationProducts,
    liveStats,
    recentOrders,
    registeredUsers,
    dbPayouts,
    dbSupportCases,
    dbPlatformSettings,
}: Props) {
    const visibleSections = workspaceSections[workspace];
    const workspaceLabel = workspaceLabels[workspace];
    const actingAdmin = actorName;
    const [activeSection, setActiveSection] =
        useState<AdminSection>(initialSection);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
    const [period, setPeriod] = useState('6 months');
    const [toast, setToast] = useState('');
    const [users, setUsers] = useState<PlatformUser[]>(() =>
        registeredUsers && registeredUsers.length > 0
            ? registeredUsers.map((u) => ({
                  id: u.id,
                  name: u.name,
                  email: u.email,
                  type:
                      u.role === 'Seller'
                          ? 'Supplier'
                          : u.role === 'Broker'
                            ? 'Broker'
                            : 'Customer',
                  verification: 'Verified',
                  status: 'Active',
                  location: u.joinedAt ?? 'Active',
              }))
            : initialUsers,
    );
    const [listings, setListings] = useState(initialListings);
    const [orders, setOrders] = useState<PlatformOrder[]>(
        recentOrders && recentOrders.length > 0 ? recentOrders : initialOrders,
    );
    const [payouts, setPayouts] = useState<Payout[]>(
        dbPayouts && dbPayouts.length > 0 ? dbPayouts : initialPayouts,
    );
    const [cases, setCases] = useState<SupportCase[]>(
        dbSupportCases && dbSupportCases.length > 0
            ? dbSupportCases
            : initialCases,
    );
    const adminMutationForm = useForm({});
    const [adminAccounts, setAdminAccounts] = useState(initialAdmins);
    const [auditEntries, setAuditEntries] = useState([
        {
            time: 'Today, 11:42 AM',
            actor: 'Anthony Kimbugwe',
            action: 'Reviewed supplier verification',
            target: 'Kato Wholesale',
        },
        {
            time: 'Today, 10:18 AM',
            actor: 'Grace N.',
            action: 'Placed listing under review',
            target: 'Premium wireless earbuds',
        },
        {
            time: 'Yesterday, 4:32 PM',
            actor: 'David O.',
            action: 'Approved payout',
            target: 'PAY-0824 · UGX 1,240,000',
        },
    ]);
    const [userSearch, setUserSearch] = useState('');
    const [listingSearch, setListingSearch] = useState('');
    const [orderSearch, setOrderSearch] = useState('');
    const [settings, setSettings] = useState({
        commission: '8',
        brokerCap: '20',
        requireVerification: true,
        pauseNewListings: false,
    });
    const [reportPeriod, setReportPeriod] = useState('Last 30 days');

    const logAction = (action: string, target: string) => {
        setAuditEntries((current) => [
            {
                time: new Date().toLocaleString('en-UG', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                }),
                actor: actingAdmin,
                action,
                target,
            },
            ...current,
        ]);
    };

    const notify = (message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(''), 3000);
    };

    const selectSection = (section: AdminSection) => {
        if (!visibleSections.includes(section)) return;
        setActiveSection(section);
        setSidebarOpen(false);
    };

    const updateUser = (
        id: string,
        patch: Partial<PlatformUser>,
        action: string,
    ) => {
        const user = users.find((item) => item.id === id);
        if (!user) return;
        setUsers((current) =>
            current.map((item) =>
                item.id === id ? { ...item, ...patch } : item,
            ),
        );
        logAction(action, user.name);
        notify(`${user.name}: ${action.toLowerCase()} (demo only)`);
    };

    const updateListing = (id: string, status: ListingState) => {
        const listing = listings.find((item) => item.id === id);
        if (!listing) return;
        setListings((current) =>
            current.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status,
                          reports: status === 'Live' ? 0 : item.reports,
                      }
                    : item,
            ),
        );
        logAction(`Set listing status to ${status}`, listing.name);
        notify(`${listing.name} updated in this demo`);
    };

    const updatePayout = (id: string, status: PayoutState) => {
        const payout = payouts.find((item) => item.id === id);
        if (!payout) return;
        setPayouts((current) =>
            current.map((item) =>
                item.id === id ? { ...item, status } : item,
            ),
        );
        if (/^\d+$/.test(id)) {
            const action = status === 'Approved' ? 'approve' : 'hold';
            adminMutationForm.post(`/admin/payouts/${id}/${action}`, {
                preserveScroll: true,
                onSuccess: () =>
                    notify(`Payout #${id} set to ${status.toLowerCase()}.`),
            });
        } else {
            logAction(
                `Set payout to ${status}`,
                `${payout.id} · ${payout.business}`,
            );
            notify(
                `Payout ${payout.id} set to ${status.toLowerCase()} (demo only)`,
            );
        }
    };

    const updateCase = (id: string, status: CaseState) => {
        const supportCase = cases.find((item) => item.id === id);
        if (!supportCase) return;
        setCases((current) =>
            current.map((item) =>
                item.id === id ? { ...item, status } : item,
            ),
        );
        if (/^\d+$/.test(id)) {
            adminMutationForm.transform(() => ({
                status: status.toLowerCase(),
            }));
            adminMutationForm.patch(`/admin/support-cases/${id}`, {
                preserveScroll: true,
                onSuccess: () => notify(`Case #${id} updated to ${status}.`),
            });
        } else {
            logAction(`Updated case to ${status}`, supportCase.id);
            notify(`${supportCase.id} updated in this demo`);
        }
    };

    const addAdmin = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const nameValue = form.get('adminName');
        const emailValue = form.get('adminEmail');
        const roleValue = form.get('adminRole');
        if (
            typeof nameValue !== 'string' ||
            typeof emailValue !== 'string' ||
            !nameValue.trim() ||
            !emailValue.trim()
        ) {
            notify('Enter a valid admin name and email.');
            return;
        }
        if (
            roleValue !== 'Operations' &&
            roleValue !== 'Finance' &&
            roleValue !== 'Support'
        ) {
            notify('Select a valid admin role.');
            return;
        }
        const name = nameValue.trim();
        const email = emailValue.trim();
        const role = roleValue;
        setAdminAccounts((current) => [...current, { name, email, role }]);
        logAction(`Added ${role} admin`, email);
        event.currentTarget.reset();
        notify('Admin added to the demo access list');
    };

    const exportReport = () => {
        const rows =
            workspace === 'Finance'
                ? [
                      ['Metric', 'Value', 'Period'],
                      ['Gross merchandise value', '158300000', reportPeriod],
                      ['Platform revenue', '16400000', reportPeriod],
                      [
                          'Pending payouts',
                          String(
                              payouts.filter(
                                  (payout) => payout.status === 'Pending',
                              ).length,
                          ),
                          reportPeriod,
                      ],
                      ['Refunds', '2100000', reportPeriod],
                  ]
                : [
                      ['Metric', 'Value', 'Period'],
                      ['Gross merchandise value', '158300000', reportPeriod],
                      ['Platform revenue', '16400000', reportPeriod],
                      ['Completed orders', '1248', reportPeriod],
                      ['New accounts', '386', reportPeriod],
                  ];
        const csv = rows
            .map((row) =>
                row.map((field) => `"${field.replace(/"/g, '""')}"`).join(','),
            )
            .join('\r\n');
        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        );
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `shopmate-platform-report-${reportPeriod.toLowerCase().replace(/\s+/g, '-')}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        notify('Report exported');
    };

    const filteredUsers = users.filter((user) =>
        `${user.name} ${user.email} ${user.type} ${user.location}`
            .toLowerCase()
            .includes(userSearch.toLowerCase()),
    );
    const filteredListings = listings.filter((listing) =>
        `${listing.name} ${listing.owner} ${listing.type}`
            .toLowerCase()
            .includes(listingSearch.toLowerCase()),
    );
    const filteredOrders = orders.filter((order) =>
        `${order.id} ${order.buyer} ${order.seller}`
            .toLowerCase()
            .includes(orderSearch.toLowerCase()),
    );

    const sidebar = (
        <div className="p-4 sm:p-5">
            <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className="mb-5 flex items-center gap-3 border-b border-gray-100 px-2 pb-5"
            >
                <img
                    src="/images/logo.svg"
                    alt=""
                    className="h-10 w-10 shrink-0"
                />
                <span>
                    <span className="block text-base font-bold text-gray-900">
                        ShopMate
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-500">
                        {workspaceLabel}
                    </span>
                </span>
            </Link>
            <nav
                className="space-y-1"
                aria-label={`${workspaceLabel} navigation`}
            >
                {visibleSections.map((section) => (
                    <button
                        key={section}
                        onClick={() => selectSection(section)}
                        aria-current={
                            activeSection === section ? 'page' : undefined
                        }
                        className={`flex min-h-11 w-full items-center justify-between rounded-lg border-l-2 px-3 py-2.5 text-left text-sm transition-colors ${
                            activeSection === section
                                ? 'border-primary bg-primary font-semibold text-white'
                                : 'border-transparent text-gray-700 hover:bg-gray-100'
                        }`}
                    >
                        {section}
                        {section === 'Users & Businesses' &&
                            users.some(
                                (user) => user.verification === 'Pending',
                            ) && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                                    {
                                        users.filter(
                                            (user) =>
                                                user.verification === 'Pending',
                                        ).length
                                    }
                                </span>
                            )}
                        {section === 'Support & Disputes' &&
                            cases.some(
                                (item) => item.status !== 'Resolved',
                            ) && (
                                <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
                                    {
                                        cases.filter(
                                            (item) =>
                                                item.status !== 'Resolved',
                                        ).length
                                    }
                                </span>
                            )}
                    </button>
                ))}
            </nav>
        </div>
    );

    const overviewMetrics =
        workspace === 'Operations'
            ? [
                  {
                      label: 'Pending verifications',
                      value: String(
                          users.filter(
                              (user) => user.verification === 'Pending',
                          ).length,
                      ),
                      note: 'Supplier and broker applications',
                  },
                  {
                      label: 'Listings to review',
                      value: String(
                          listings.filter(
                              (listing) => listing.status === 'Pending review',
                          ).length,
                      ),
                      note: 'Awaiting moderation',
                  },
                  {
                      label: 'Flagged listings',
                      value: String(
                          listings.filter(
                              (listing) => listing.status === 'Flagged',
                          ).length,
                      ),
                      note: 'Reported by users',
                  },
                  {
                      label: 'Active businesses',
                      value: String(
                          users.filter(
                              (user) =>
                                  user.type !== 'Customer' &&
                                  user.status === 'Active',
                          ).length,
                      ),
                      note: 'Suppliers and brokers',
                  },
              ]
            : workspace === 'Support'
              ? [
                    {
                        label: 'Open cases',
                        value: String(
                            cases.filter((item) => item.status === 'Open')
                                .length,
                        ),
                        note: 'Awaiting initial review',
                    },
                    {
                        label: 'Investigating',
                        value: String(
                            cases.filter(
                                (item) => item.status === 'Investigating',
                            ).length,
                        ),
                        note: 'Under active review',
                    },
                    {
                        label: 'High priority',
                        value: String(
                            cases.filter(
                                (item) =>
                                    item.priority === 'High' &&
                                    item.status !== 'Resolved',
                            ).length,
                        ),
                        note: 'Unresolved urgent cases',
                    },
                    {
                        label: 'Cases this week',
                        value: '18',
                        note: 'New customer and seller cases',
                    },
                ]
              : workspace === 'Finance'
                ? [
                      {
                          label: 'GMV this month',
                          value: 'UGX 158.3M',
                          note: 'Gross merchandise value',
                      },
                      {
                          label: 'Platform revenue',
                          value: 'UGX 16.4M',
                          note: 'Commission and fees',
                      },
                      {
                          label: 'Payouts pending',
                          value: String(
                              payouts.filter(
                                  (payout) => payout.status === 'Pending',
                              ).length,
                          ),
                          note: 'Awaiting finance review',
                      },
                      {
                          label: 'Refunds this month',
                          value: 'UGX 2.1M',
                          note: 'Sample refund volume',
                      },
                  ]
                : [
                      {
                          label: 'Gross merchandise value',
                          value: 'UGX 158.3M',
                          note: 'Across all marketplace orders',
                          change: '+12.8%',
                      },
                      {
                          label: 'Platform revenue',
                          value: 'UGX 16.4M',
                          note: 'Commission and fees',
                          change: '+8.2%',
                      },
                      {
                          label: 'Active accounts',
                          value: '8,432',
                          note: 'Customers, suppliers and brokers',
                          change: '+6.4%',
                      },
                      {
                          label: 'Open issues',
                          value: String(
                              cases.filter((item) => item.status !== 'Resolved')
                                  .length +
                                  users.filter(
                                      (user) => user.verification === 'Pending',
                                  ).length,
                          ),
                          note: 'Verifications and support cases',
                      },
                  ];

    const attentionItems: {
        section: AdminSection;
        title: string;
        note: string;
        badge: string;
        count: number;
    }[] =
        workspace === 'Operations'
            ? [
                  {
                      section: 'Users & Businesses',
                      title: 'Business verifications',
                      note: 'Review supplier and broker applications',
                      badge: 'Pending',
                      count: users.filter(
                          (user) => user.verification === 'Pending',
                      ).length,
                  },
                  {
                      section: 'Catalog & Moderation',
                      title: 'Listing review queue',
                      note: 'Check new or reported marketplace listings',
                      badge: 'Flagged',
                      count: listings.filter(
                          (listing) =>
                              listing.status === 'Pending review' ||
                              listing.status === 'Flagged',
                      ).length,
                  },
              ]
            : workspace === 'Support'
              ? [
                    {
                        section: 'Support & Disputes',
                        title: 'Open support cases',
                        note: 'Respond to customers and sellers',
                        badge: 'Open',
                        count: cases.filter((item) => item.status === 'Open')
                            .length,
                    },
                    {
                        section: 'Support & Disputes',
                        title: 'High-priority disputes',
                        note: 'Resolve time-sensitive order issues',
                        badge: 'High',
                        count: cases.filter(
                            (item) =>
                                item.priority === 'High' &&
                                item.status !== 'Resolved',
                        ).length,
                    },
                ]
              : workspace === 'Finance'
                ? [
                      {
                          section: 'Finance',
                          title: 'Payout approvals',
                          note: 'Review pending seller payouts',
                          badge: 'Pending',
                          count: payouts.filter(
                              (payout) => payout.status === 'Pending',
                          ).length,
                      },
                      {
                          section: 'Finance',
                          title: 'Payouts on hold',
                          note: 'Reconcile held seller funds',
                          badge: 'On hold',
                          count: payouts.filter(
                              (payout) => payout.status === 'On hold',
                          ).length,
                      },
                  ]
                : [
                      {
                          section: 'Users & Businesses',
                          title: 'Business verifications',
                          note: 'Review supplier and broker applications',
                          badge: 'Pending',
                          count: users.filter(
                              (user) => user.verification === 'Pending',
                          ).length,
                      },
                      {
                          section: 'Catalog & Moderation',
                          title: 'Flagged listings',
                          note: 'Products reported by marketplace users',
                          badge: 'Flagged',
                          count: listings.filter(
                              (listing) => listing.status === 'Flagged',
                          ).length,
                      },
                      {
                          section: 'Finance',
                          title: 'Payout approvals',
                          note: 'Payouts waiting for finance review',
                          badge: 'Pending',
                          count: payouts.filter(
                              (payout) => payout.status === 'Pending',
                          ).length,
                      },
                      {
                          section: 'Support & Disputes',
                          title: 'Open disputes',
                          note: 'Customer and seller cases to resolve',
                          badge: 'Open',
                          count: cases.filter(
                              (item) => item.status !== 'Resolved',
                          ).length,
                      },
                  ];

    const chartTitle =
        workspace === 'Operations'
            ? 'Moderation throughput'
            : workspace === 'Support'
              ? 'Case resolution'
              : workspace === 'Finance'
                ? 'Financial performance'
                : 'Marketplace performance';
    const chartMetric =
        workspace === 'Operations'
            ? 'Reviews completed'
            : workspace === 'Support'
              ? 'Cases resolved'
              : 'Platform revenue';
    const chartValue =
        workspace === 'Operations'
            ? '48 reviews'
            : workspace === 'Support'
              ? '86 cases'
              : formatMoney(16400000);

    const overview = (
        <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {overviewMetrics.map((metric) => (
                    <MetricCard key={metric.label} {...metric} />
                ))}
            </div>
            <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="font-bold text-gray-900">
                                {chartTitle}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                                {chartMetric} · sample data
                            </p>
                        </div>
                        <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
                            {['30 days', '90 days', '6 months'].map((range) => (
                                <button
                                    key={range}
                                    onClick={() => setPeriod(range)}
                                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize ${period === range ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    {range}
                                </button>
                            ))}
                        </div>
                    </div>
                    <AdminChart
                        period={period}
                        metric={chartMetric}
                        value={chartValue}
                    />
                </section>
                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h3 className="font-bold text-gray-900">
                                {workspace === 'Superadmin'
                                    ? 'Needs attention'
                                    : 'Your work queue'}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                                Items assigned to {workspaceLabel.toLowerCase()}
                            </p>
                        </div>
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
                            {attentionItems.reduce(
                                (sum, item) => sum + item.count,
                                0,
                            )}
                        </span>
                    </div>
                    <div className="divide-y divide-gray-100">
                        {attentionItems.map((item) => (
                            <button
                                key={`${item.section}-${item.title}`}
                                onClick={() => selectSection(item.section)}
                                className="flex w-full items-center justify-between gap-3 py-4 text-left hover:bg-gray-50"
                            >
                                <span>
                                    <span className="block text-sm font-medium text-gray-900">
                                        {item.title}
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-500">
                                        {item.note}
                                    </span>
                                </span>
                                <Badge value={item.badge} />
                            </button>
                        ))}
                    </div>
                </section>
            </div>
            {workspace === 'Superadmin' && (
                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <PageHeading
                        title="Recent platform activity"
                        description="Latest recorded administrative actions."
                        action={
                            <button
                                onClick={() => selectSection('Access & Audit')}
                                className="text-sm font-medium text-gray-900 hover:underline"
                            >
                                View audit log
                            </button>
                        }
                    />
                    <AuditTable entries={auditEntries.slice(0, 4)} />
                </section>
            )}
        </>
    );

    const renderSection = () => {
        if (activeSection === 'Overview') return overview;

        if (activeSection === 'Users & Businesses') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                            label="Total accounts"
                            value="8,432"
                            note="Across all account types"
                        />
                        <MetricCard
                            label="Suppliers"
                            value="482"
                            note="Registered businesses"
                        />
                        <MetricCard
                            label="Brokers"
                            value="126"
                            note="Active broker accounts"
                        />
                        <MetricCard
                            label="Pending verification"
                            value={String(
                                users.filter(
                                    (user) => user.verification === 'Pending',
                                ).length,
                            )}
                            note="Applications in this demo"
                        />
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Users & businesses"
                            description="Review account status and business verification. Actions are demo-only."
                        />
                        <input
                            value={userSearch}
                            onChange={(event) =>
                                setUserSearch(event.target.value)
                            }
                            placeholder="Search name, email, type or location"
                            className="mb-5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-500 sm:max-w-sm"
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'ACCOUNT',
                                            'TYPE',
                                            'LOCATION',
                                            'VERIFICATION',
                                            'STATUS',
                                            'ACTIONS',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredUsers.map((user) => (
                                        <tr
                                            key={user.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4">
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {user.name}
                                                </p>
                                                <p className="mt-1 text-xs text-gray-500">
                                                    {user.email} · {user.id}
                                                </p>
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {user.type}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {user.location}
                                            </td>
                                            <td className="px-3 py-4">
                                                <Badge
                                                    value={user.verification}
                                                />
                                            </td>
                                            <td className="px-3 py-4">
                                                <Badge value={user.status} />
                                            </td>
                                            <td className="px-3 py-4">
                                                <div className="flex flex-wrap gap-2">
                                                    {user.type !== 'Customer' &&
                                                        user.verification ===
                                                            'Pending' && (
                                                            <>
                                                                <button
                                                                    onClick={() =>
                                                                        updateUser(
                                                                            user.id,
                                                                            {
                                                                                verification:
                                                                                    'Verified',
                                                                            },
                                                                            'Approved verification',
                                                                        )
                                                                    }
                                                                    className="text-xs font-semibold text-green-700 hover:underline"
                                                                >
                                                                    Approve
                                                                </button>
                                                                <button
                                                                    onClick={() =>
                                                                        updateUser(
                                                                            user.id,
                                                                            {
                                                                                verification:
                                                                                    'Rejected',
                                                                            },
                                                                            'Rejected verification',
                                                                        )
                                                                    }
                                                                    className="text-xs font-semibold text-red-700 hover:underline"
                                                                >
                                                                    Reject
                                                                </button>
                                                            </>
                                                        )}
                                                    <button
                                                        onClick={() =>
                                                            updateUser(
                                                                user.id,
                                                                {
                                                                    status:
                                                                        user.status ===
                                                                        'Active'
                                                                            ? 'Suspended'
                                                                            : 'Active',
                                                                },
                                                                user.status ===
                                                                    'Active'
                                                                    ? 'Suspended account'
                                                                    : 'Reinstated account',
                                                            )
                                                        }
                                                        className="text-xs font-medium text-gray-600 hover:underline"
                                                    >
                                                        {user.status ===
                                                        'Active'
                                                            ? 'Suspend'
                                                            : 'Reinstate'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredUsers.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="py-10 text-center text-sm text-gray-500"
                                            >
                                                No accounts match your search.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Catalog & Moderation') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        <MetricCard
                            label="Live listings"
                            value="1,284"
                            note="Visible across the marketplace"
                        />
                        <MetricCard
                            label="Seller submissions"
                            value={String(moderationProducts.length)}
                            note="Awaiting review in Laravel"
                        />
                        <MetricCard
                            label="Flagged listings"
                            value={String(
                                listings.filter(
                                    (item) => item.status === 'Flagged',
                                ).length,
                            )}
                            note="Reported by customers or brokers"
                        />
                    </div>
                    <section className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Seller submissions"
                            description="Approve or reject products submitted through the Laravel seller workspace."
                        />
                        {moderationProducts.length > 0 ? (
                            <div className="space-y-3">
                                {moderationProducts.map((product) => (
                                    <ModerationProductCard
                                        key={product.id}
                                        product={product}
                                    />
                                ))}
                            </div>
                        ) : (
                            <p className="rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">
                                There are no seller submissions waiting for
                                review.
                            </p>
                        )}
                    </section>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Catalog & moderation"
                            description="Manage reported marketplace listings in this sample catalog."
                        />
                        <input
                            value={listingSearch}
                            onChange={(event) =>
                                setListingSearch(event.target.value)
                            }
                            placeholder="Search product or seller"
                            className="mb-5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-500 sm:max-w-sm"
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[780px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'LISTING',
                                            'OWNER',
                                            'SELLER TYPE',
                                            'REPORTS',
                                            'STATUS',
                                            'REVIEW',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredListings.map((listing) => (
                                        <tr
                                            key={listing.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4">
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {listing.name}
                                                </p>
                                                <p className="mt-1 text-xs text-gray-500">
                                                    {listing.id}
                                                </p>
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {listing.owner}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {listing.type}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {listing.reports}
                                            </td>
                                            <td className="px-3 py-4">
                                                <Badge value={listing.status} />
                                            </td>
                                            <td className="px-3 py-4">
                                                <div className="flex gap-3">
                                                    {listing.status !==
                                                        'Live' && (
                                                        <button
                                                            onClick={() =>
                                                                updateListing(
                                                                    listing.id,
                                                                    'Live',
                                                                )
                                                            }
                                                            className="text-xs font-semibold text-green-700 hover:underline"
                                                        >
                                                            Approve / restore
                                                        </button>
                                                    )}
                                                    {listing.status !==
                                                        'Rejected' && (
                                                        <button
                                                            onClick={() =>
                                                                updateListing(
                                                                    listing.id,
                                                                    'Rejected',
                                                                )
                                                            }
                                                            className="text-xs font-semibold text-red-700 hover:underline"
                                                        >
                                                            Reject
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Orders & Requests') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                            label="Orders this month"
                            value="1,248"
                            note="All marketplace sellers"
                            change="+9.1%"
                        />
                        <MetricCard
                            label="Processing"
                            value={String(
                                orders.filter(
                                    (order) => order.status === 'Processing',
                                ).length,
                            )}
                            note="In this sample queue"
                        />
                        <MetricCard
                            label="Disputed"
                            value={String(
                                orders.filter(
                                    (order) => order.status === 'Disputed',
                                ).length,
                            )}
                            note="Needs case review"
                        />
                        <MetricCard
                            label="Open requests"
                            value="34"
                            note="Awaiting supplier or broker offers"
                        />
                    </div>
                    <section className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Marketplace orders"
                            description="Search orders and inspect order fulfilment status."
                        />
                        <input
                            value={orderSearch}
                            onChange={(event) =>
                                setOrderSearch(event.target.value)
                            }
                            placeholder="Search order, buyer or seller"
                            className="mb-5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-500 sm:max-w-sm"
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[720px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'ORDER',
                                            'BUYER',
                                            'SELLER',
                                            'TOTAL',
                                            'STATUS',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredOrders.map((order) => (
                                        <tr
                                            key={order.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4 text-sm font-semibold text-gray-900">
                                                {order.id}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {order.buyer}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {order.seller}
                                            </td>
                                            <td className="px-3 py-4 text-sm whitespace-nowrap text-gray-700">
                                                {formatMoney(order.total)}
                                            </td>
                                            <td className="px-3 py-4">
                                                <select
                                                    value={order.status}
                                                    onChange={(event) => {
                                                        const status = event
                                                            .target
                                                            .value as OrderState;
                                                        setOrders((current) =>
                                                            current.map(
                                                                (item) =>
                                                                    item.id ===
                                                                    order.id
                                                                        ? {
                                                                              ...item,
                                                                              status,
                                                                          }
                                                                        : item,
                                                            ),
                                                        );
                                                        logAction(
                                                            `Updated order to ${status}`,
                                                            order.id,
                                                        );
                                                    }}
                                                    aria-label={`Update ${order.id}`}
                                                    className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs"
                                                >
                                                    <option>Processing</option>
                                                    <option>Shipped</option>
                                                    <option>Delivered</option>
                                                    <option>Disputed</option>
                                                </select>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Product requests"
                            description="Sample requests awaiting offers or moderation."
                        />
                        <div className="grid gap-3 md:grid-cols-3">
                            {[
                                [
                                    'REQ-0812',
                                    'Bulk cooking oil',
                                    '7 offers · Kampala',
                                ],
                                [
                                    'REQ-0811',
                                    'School backpacks',
                                    '3 offers · Wakiso',
                                ],
                                [
                                    'REQ-0809',
                                    'Solar lanterns',
                                    'Awaiting offers · Jinja',
                                ],
                            ].map(([id, title, note]) => (
                                <article
                                    key={id}
                                    className="rounded-lg border border-gray-100 p-4"
                                >
                                    <p className="text-xs font-semibold text-gray-700">
                                        {id}
                                    </p>
                                    <h3 className="mt-2 text-sm font-semibold text-gray-900">
                                        {title}
                                    </h3>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {note}
                                    </p>
                                    <button
                                        onClick={() =>
                                            notify(
                                                `${id} opened in the demo request queue`,
                                            )
                                        }
                                        className="mt-3 text-xs font-semibold text-gray-900 hover:underline"
                                    >
                                        Review request
                                    </button>
                                </article>
                            ))}
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Finance') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                            label="GMV this month"
                            value="UGX 158.3M"
                            note="Gross merchandise value"
                        />
                        <MetricCard
                            label="Platform revenue"
                            value="UGX 16.4M"
                            note="Commission and marketplace fees"
                        />
                        <MetricCard
                            label="Payouts pending"
                            value={String(
                                payouts.filter(
                                    (payout) => payout.status === 'Pending',
                                ).length,
                            )}
                            note={formatMoney(
                                payouts
                                    .filter(
                                        (payout) => payout.status === 'Pending',
                                    )
                                    .reduce(
                                        (sum, payout) => sum + payout.amount,
                                        0,
                                    ),
                            )}
                        />
                        <MetricCard
                            label="Refunds this month"
                            value="UGX 2.1M"
                            note="Sample refund volume"
                        />
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Payout approvals"
                            description="Review payout requests. Decisions here only update demo data."
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[780px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'REQUEST',
                                            'BUSINESS',
                                            'DESTINATION',
                                            'AMOUNT',
                                            'STATUS',
                                            'ACTIONS',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {payouts.map((payout) => (
                                        <tr
                                            key={payout.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4 text-sm font-semibold text-gray-900">
                                                {payout.id}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {payout.business}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {payout.method}
                                            </td>
                                            <td className="px-3 py-4 text-sm font-medium whitespace-nowrap text-gray-900">
                                                {formatMoney(payout.amount)}
                                            </td>
                                            <td className="px-3 py-4">
                                                <Badge value={payout.status} />
                                            </td>
                                            <td className="px-3 py-4">
                                                <div className="flex gap-3">
                                                    <button
                                                        disabled={
                                                            payout.status ===
                                                            'Approved'
                                                        }
                                                        onClick={() =>
                                                            updatePayout(
                                                                payout.id,
                                                                'Approved',
                                                            )
                                                        }
                                                        className="text-xs font-semibold text-green-700 hover:underline disabled:text-gray-400"
                                                    >
                                                        Approve
                                                    </button>
                                                    <button
                                                        disabled={
                                                            payout.status ===
                                                            'On hold'
                                                        }
                                                        onClick={() =>
                                                            updatePayout(
                                                                payout.id,
                                                                'On hold',
                                                            )
                                                        }
                                                        className="text-xs font-semibold text-orange-700 hover:underline disabled:text-gray-400"
                                                    >
                                                        Hold
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-100 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
                            <span className="font-bold">!</span>
                            <p>
                                Production payout approval must be
                                permission-gated, auditable, and connected to a
                                verified payment provider. This demo does not
                                initiate transfers.
                            </p>
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Support & Disputes') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        <MetricCard
                            label="Open cases"
                            value={String(
                                cases.filter((item) => item.status === 'Open')
                                    .length,
                            )}
                            note="Awaiting initial review"
                        />
                        <MetricCard
                            label="Investigating"
                            value={String(
                                cases.filter(
                                    (item) => item.status === 'Investigating',
                                ).length,
                            )}
                            note="Currently being reviewed"
                        />
                        <MetricCard
                            label="High priority"
                            value={String(
                                cases.filter(
                                    (item) =>
                                        item.priority === 'High' &&
                                        item.status !== 'Resolved',
                                ).length,
                            )}
                            note="Unresolved priority cases"
                        />
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Support & disputes"
                            description="Triage customer issues and track dispute resolution."
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[860px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'CASE',
                                            'SUBJECT',
                                            'CUSTOMER',
                                            'ORDER',
                                            'PRIORITY',
                                            'AGE',
                                            'STATUS',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {cases.map((supportCase) => (
                                        <tr
                                            key={supportCase.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4 text-sm font-semibold text-gray-900">
                                                {supportCase.id}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {supportCase.subject}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-700">
                                                {supportCase.customer}
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-600">
                                                {supportCase.orderId ?? '—'}
                                            </td>
                                            <td className="px-3 py-4">
                                                <Badge
                                                    value={supportCase.priority}
                                                />
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-600">
                                                {supportCase.age}
                                            </td>
                                            <td className="px-3 py-4">
                                                <select
                                                    value={supportCase.status}
                                                    onChange={(event) =>
                                                        updateCase(
                                                            supportCase.id,
                                                            event.target
                                                                .value as CaseState,
                                                        )
                                                    }
                                                    aria-label={`Update case ${supportCase.id}`}
                                                    className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs"
                                                >
                                                    <option>Open</option>
                                                    <option>
                                                        Investigating
                                                    </option>
                                                    <option>Resolved</option>
                                                </select>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Reports') {
            const reportCategories =
                workspace === 'Finance'
                    ? [
                          [
                              'Marketplace sales',
                              'GMV, commissions, fees and refunds',
                          ],
                          ['Payouts', 'Approval status and reconciliation'],
                          ['Refunds', 'Refund volume and outcomes'],
                      ]
                    : [
                          [
                              'Marketplace sales',
                              'Orders, GMV, fees and refunds',
                          ],
                          [
                              'User growth',
                              'Registrations by customer and business type',
                          ],
                          [
                              'Trust & safety',
                              'Verification queues, reports and resolutions',
                          ],
                          [
                              'Payouts',
                              'Payout volume, approvals and reconciliation',
                          ],
                      ];
            return (
                <>
                    <section className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title={
                                workspace === 'Finance'
                                    ? 'Financial reports'
                                    : 'Platform reports'
                            }
                            description="Review performance for a selected period."
                            action={
                                <button
                                    onClick={exportReport}
                                    className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                                >
                                    Export CSV
                                </button>
                            }
                        />
                        <label className="mb-5 block text-sm font-medium text-gray-700 sm:max-w-xs">
                            Reporting period
                            <select
                                value={reportPeriod}
                                onChange={(event) =>
                                    setReportPeriod(event.target.value)
                                }
                                className="mt-2 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm"
                            >
                                <option>Last 7 days</option>
                                <option>Last 30 days</option>
                                <option>Last 90 days</option>
                                <option>Year to date</option>
                            </select>
                        </label>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <MetricCard
                                label="Gross merchandise value"
                                value="UGX 158.3M"
                                note={reportPeriod}
                            />
                            <MetricCard
                                label="Platform revenue"
                                value="UGX 16.4M"
                                note={reportPeriod}
                            />
                            {workspace === 'Finance' ? (
                                <>
                                    <MetricCard
                                        label="Pending payouts"
                                        value={String(
                                            payouts.filter(
                                                (payout) =>
                                                    payout.status === 'Pending',
                                            ).length,
                                        )}
                                        note={reportPeriod}
                                    />
                                    <MetricCard
                                        label="Refunds"
                                        value="UGX 2.1M"
                                        note={reportPeriod}
                                    />
                                </>
                            ) : (
                                <>
                                    <MetricCard
                                        label="Completed orders"
                                        value="1,248"
                                        note={reportPeriod}
                                    />
                                    <MetricCard
                                        label="New accounts"
                                        value="386"
                                        note={reportPeriod}
                                    />
                                </>
                            )}
                        </div>
                    </section>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Report categories"
                            description="Choose a report area to inspect or export."
                        />
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                            {reportCategories.map(([title, note]) => (
                                <button
                                    key={title}
                                    onClick={() =>
                                        notify(
                                            `${title} report selected for ${reportPeriod}`,
                                        )
                                    }
                                    className="rounded-xl border border-gray-100 p-4 text-left hover:border-gray-300 hover:bg-gray-50"
                                >
                                    <span className="text-sm font-semibold text-gray-900">
                                        {title}
                                    </span>
                                    <span className="mt-2 block text-xs leading-5 text-gray-500">
                                        {note}
                                    </span>
                                    <span className="mt-4 block text-xs font-semibold text-gray-900">
                                        Open report →
                                    </span>
                                </button>
                            ))}
                        </div>
                    </section>
                </>
            );
        }

        if (activeSection === 'Platform Settings') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        <MetricCard
                            label="Marketplace status"
                            value="Operational"
                            note="All public services enabled"
                        />
                        <MetricCard
                            label="Default commission"
                            value={`${settings.commission}%`}
                            note="Current demo setting"
                        />
                        <MetricCard
                            label="Broker markup cap"
                            value={`${settings.brokerCap}%`}
                            note="Maximum demo setting"
                        />
                    </div>
                    <section className="max-w-3xl rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <PageHeading
                            title="Platform settings"
                            description="Edit sample marketplace rules. Changes are local to this demo."
                        />
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                logAction(
                                    'Updated platform settings',
                                    `Commission ${settings.commission}%, broker markup cap ${settings.brokerCap}%`,
                                );
                                notify('Settings saved in this demo');
                            }}
                            className="space-y-5"
                        >
                            <label className="block text-sm font-medium text-gray-700">
                                Default commission (%)
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={settings.commission}
                                    onChange={(event) =>
                                        setSettings((current) => ({
                                            ...current,
                                            commission: event.target.value,
                                        }))
                                    }
                                    className="mt-2 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal sm:max-w-xs"
                                />
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                                Broker markup cap (%)
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={settings.brokerCap}
                                    onChange={(event) =>
                                        setSettings((current) => ({
                                            ...current,
                                            brokerCap: event.target.value,
                                        }))
                                    }
                                    className="mt-2 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal sm:max-w-xs"
                                />
                            </label>
                            <label className="flex items-start gap-3 rounded-lg border border-gray-100 p-4">
                                <input
                                    type="checkbox"
                                    checked={settings.requireVerification}
                                    onChange={(event) =>
                                        setSettings((current) => ({
                                            ...current,
                                            requireVerification:
                                                event.target.checked,
                                        }))
                                    }
                                    className="mt-1 accent-gray-900"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-gray-900">
                                        Require business verification
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-500">
                                        Unverified businesses cannot publish
                                        listings in this demo policy.
                                    </span>
                                </span>
                            </label>
                            <label className="flex items-start gap-3 rounded-lg border border-gray-100 p-4">
                                <input
                                    type="checkbox"
                                    checked={settings.pauseNewListings}
                                    onChange={(event) =>
                                        setSettings((current) => ({
                                            ...current,
                                            pauseNewListings:
                                                event.target.checked,
                                        }))
                                    }
                                    className="mt-1 accent-gray-900"
                                />
                                <span>
                                    <span className="block text-sm font-medium text-gray-900">
                                        Pause new listings
                                    </span>
                                    <span className="mt-1 block text-xs text-gray-500">
                                        Flag all new submissions for manual
                                        review.
                                    </span>
                                </span>
                            </label>
                            <button className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90">
                                Save settings
                            </button>
                        </form>
                    </section>
                </>
            );
        }

        const roleDescriptions: Record<AdminRole, string> = {
            Superadmin:
                'Full platform access, role management and system configuration.',
            Operations: 'User verification and marketplace moderation.',
            Support: 'Customer support cases and order disputes.',
            Finance: 'Payout reviews and financial records.',
        };
        const roleWorkspaces: {
            role: AdminRole;
            label: string;
            path: string;
        }[] = [
            {
                role: 'Superadmin',
                label: 'Superadmin',
                path: '/admin/dashboard',
            },
            {
                role: 'Operations',
                label: 'Operations admin',
                path: '/admin/operations',
            },
            { role: 'Support', label: 'Support admin', path: '/admin/support' },
            { role: 'Finance', label: 'Finance admin', path: '/admin/finance' },
        ];
        return (
            <>
                <section className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <PageHeading
                        title="Role workspaces"
                        description="Each team has a separate dashboard and scoped navigation."
                    />
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {roleWorkspaces.map(({ role, label, path }) => (
                            <Link
                                key={path}
                                href={path}
                                className="rounded-lg border border-gray-200 p-4 hover:border-gray-400 hover:bg-gray-50"
                            >
                                <span className="block text-sm font-semibold text-gray-900">
                                    {label}
                                </span>
                                <span className="mt-2 block text-xs text-gray-500">
                                    {roleDescriptions[role]}
                                </span>
                                <span className="mt-4 block text-xs font-semibold text-gray-900">
                                    Open workspace →
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>
                <section className="mb-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <PageHeading
                        title="Admin access"
                        description="Review staff access. Role changes are demo-only."
                    />
                    <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {(Object.keys(roleDescriptions) as AdminRole[]).map(
                            (role) => (
                                <article
                                    key={role}
                                    className="rounded-lg border border-gray-100 p-4"
                                >
                                    <Badge value={role} />
                                    <p className="mt-3 text-xs leading-5 text-gray-600">
                                        {roleDescriptions[role]}
                                    </p>
                                </article>
                            ),
                        )}
                    </div>
                    <form
                        onSubmit={addAdmin}
                        className="mb-5 grid gap-3 rounded-lg bg-gray-50 p-4 sm:grid-cols-[1fr_1fr_180px_auto]"
                    >
                        <input
                            name="adminName"
                            required
                            placeholder="Admin name"
                            className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                        />
                        <input
                            name="adminEmail"
                            type="email"
                            required
                            placeholder="Admin email"
                            className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                        />
                        <select
                            name="adminRole"
                            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm"
                        >
                            <option>Operations</option>
                            <option>Finance</option>
                            <option>Support</option>
                        </select>
                        <button className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90">
                            Add admin
                        </button>
                    </form>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px]">
                            <thead>
                                <tr className="border-b border-gray-200 text-left">
                                    {['ADMIN', 'ROLE', 'ACCESS'].map(
                                        (heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ),
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {adminAccounts.map((account) => (
                                    <tr
                                        key={account.email}
                                        className="border-b border-gray-100 last:border-0"
                                    >
                                        <td className="px-3 py-4">
                                            <p className="text-sm font-semibold text-gray-900">
                                                {account.name}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-500">
                                                {account.email}
                                            </p>
                                        </td>
                                        <td className="px-3 py-4">
                                            {account.role === 'Superadmin' ? (
                                                <Badge value={account.role} />
                                            ) : (
                                                <select
                                                    value={account.role}
                                                    onChange={(event) => {
                                                        const role = event
                                                            .target
                                                            .value as AdminRole;
                                                        setAdminAccounts(
                                                            (current) =>
                                                                current.map(
                                                                    (item) =>
                                                                        item.email ===
                                                                        account.email
                                                                            ? {
                                                                                  ...item,
                                                                                  role,
                                                                              }
                                                                            : item,
                                                                ),
                                                        );
                                                        logAction(
                                                            `Changed admin role to ${role}`,
                                                            account.email,
                                                        );
                                                        notify(
                                                            'Admin role changed in this demo',
                                                        );
                                                    }}
                                                    className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs"
                                                >
                                                    <option>Operations</option>
                                                    <option>Finance</option>
                                                    <option>Support</option>
                                                </select>
                                            )}
                                        </td>
                                        <td className="px-3 py-4 text-sm text-gray-600">
                                            {roleDescriptions[account.role]}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <PageHeading
                        title="Audit log"
                        description="Recent superadmin and staff actions in this demo."
                    />
                    <AuditTable entries={auditEntries} />
                </section>
            </>
        );
    };

    return (
        <>
            <Head title={`${workspaceLabel} dashboard`} />
            <div className="relative flex min-h-screen bg-gray-50">
                {sidebarOpen && (
                    <div className="fixed inset-0 z-[60] flex lg:hidden">
                        <button
                            aria-label="Close admin menu"
                            onClick={() => setSidebarOpen(false)}
                            className="absolute inset-0 bg-black/40"
                        />
                        <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-xl">
                            {sidebar}
                        </aside>
                    </div>
                )}
                {desktopSidebarOpen && (
                    <aside className="sticky top-0 hidden h-screen w-72 shrink-0 self-start overflow-y-auto border-r border-gray-200 bg-white lg:block">
                        {sidebar}
                    </aside>
                )}
                <main className="min-w-0 flex-1">
                    <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 sm:px-6">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                            <Link
                                href="/"
                                aria-label="ShopMate home"
                                className={`flex shrink-0 items-center gap-2 ${desktopSidebarOpen ? 'lg:hidden' : ''}`}
                            >
                                <img
                                    src="/images/logo.svg"
                                    alt=""
                                    className="h-7 w-7"
                                />
                                <span className="text-base font-bold text-gray-900 sm:text-lg">
                                    ShopMate
                                </span>
                            </Link>
                            <button
                                onClick={() =>
                                    setDesktopSidebarOpen((open) => !open)
                                }
                                className="hidden rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:inline-flex"
                                aria-label={
                                    desktopSidebarOpen
                                        ? 'Collapse sidebar'
                                        : 'Expand sidebar'
                                }
                                title={
                                    desktopSidebarOpen
                                        ? 'Collapse sidebar'
                                        : 'Expand sidebar'
                                }
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                            <button
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:hidden"
                                aria-label="Open admin menu"
                                aria-expanded={sidebarOpen}
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                            <div className="min-w-0 border-l border-gray-200 pl-3">
                                <p className="truncate text-sm font-semibold text-gray-900">
                                    {activeSection}
                                </p>
                                <p className="hidden text-xs text-gray-500 sm:block">
                                    {workspaceLabel} · ShopMate
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                            <span className="hidden rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-700 sm:inline">
                                {workspaceLabel.toUpperCase()}
                            </span>
                            <Link
                                href="/"
                                className="rounded-lg px-2 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 sm:px-3 sm:text-sm"
                            >
                                Storefront
                            </Link>
                            <button
                                onClick={() =>
                                    notify('No new platform alerts.')
                                }
                                aria-label="Notifications"
                                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={1.8}
                                        d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3C7.7 6.2 6 8.4 6 11v3.2c0 .5-.2 1.1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                    />
                                </svg>
                            </button>
                            <WorkspaceProfileMenu />
                        </div>
                    </header>
                    <div className="p-4 sm:p-6 lg:p-8">
                        {activeSection === 'Overview' && (
                            <div className="mb-6 rounded-xl bg-gradient-to-r from-gray-950 to-gray-700 p-5 text-white sm:p-7">
                                <p className="text-sm text-gray-300">
                                    {workspaceLabel} workspace
                                </p>
                                <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
                                    Good afternoon, {actingAdmin.split(' ')[0]}
                                </h1>
                                <p className="mt-2 text-sm text-gray-200">
                                    {workspace === 'Superadmin'
                                        ? 'Monitor marketplace health and review operations that need attention.'
                                        : workspace === 'Operations'
                                          ? 'Review business verification and marketplace listings.'
                                          : workspace === 'Support'
                                            ? 'Resolve customer and seller cases and order disputes.'
                                            : 'Review payout requests and marketplace financial records.'}
                                </p>
                            </div>
                        )}
                        {renderSection()}
                    </div>
                </main>
                {toast && (
                    <div
                        role="status"
                        className="fixed right-5 bottom-5 z-[90] max-w-sm rounded-lg bg-primary px-4 py-3 text-sm text-white shadow-xl"
                    >
                        {toast}
                    </div>
                )}
            </div>
        </>
    );
}

function AuditTable({
    entries,
}: {
    entries: { time: string; actor: string; action: string; target: string }[];
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[620px]">
                <thead>
                    <tr className="border-b border-gray-200 text-left">
                        {['TIME', 'ADMIN', 'ACTION', 'TARGET'].map(
                            (heading) => (
                                <th
                                    key={heading}
                                    className="px-3 py-3 text-xs font-semibold text-gray-500"
                                >
                                    {heading}
                                </th>
                            ),
                        )}
                    </tr>
                </thead>
                <tbody>
                    {entries.map((entry, index) => (
                        <tr
                            key={`${entry.time}-${index}`}
                            className="border-b border-gray-100 last:border-0"
                        >
                            <td className="px-3 py-4 text-xs text-gray-500">
                                {entry.time}
                            </td>
                            <td className="px-3 py-4 text-sm text-gray-700">
                                {entry.actor}
                            </td>
                            <td className="px-3 py-4 text-sm font-medium text-gray-900">
                                {entry.action}
                            </td>
                            <td className="px-3 py-4 text-sm text-gray-600">
                                {entry.target}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
