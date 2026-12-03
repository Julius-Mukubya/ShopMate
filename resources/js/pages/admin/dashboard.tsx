import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';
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
    recentOrders: {
        id: string;
        buyer: string;
        seller: string;
        total: number;
        status: string;
        paymentStatus: string;
    }[];
    registeredUsers: {
        id: string;
        name: string;
        email: string;
        role: string;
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
    dbPlatformSettings: {
        commission: string;
        brokerCap: string;
        payoutSchedule: string;
        supportEmail: string;
    };
};

const sections: Record<Role, Section[]> = {
    Superadmin: [
        'Overview',
        'Catalog & Moderation',
        'Orders',
        'Users',
        'Payouts',
        'Support',
        'Settings',
    ],
    Operations: ['Overview', 'Catalog & Moderation', 'Orders', 'Users'],
    Support: ['Overview', 'Support', 'Orders'],
    Finance: ['Overview', 'Payouts', 'Orders'],
};

const card = 'rounded-xl border border-gray-200 bg-white p-4';

export default function AdminDashboard(props: Props) {
    const available = sections[props.workspace];
    const [section, setSection] = useState<Section>(
        props.initialSection === 'Catalog & Moderation' &&
            available.includes('Catalog & Moderation')
            ? 'Catalog & Moderation'
            : 'Overview',
    );
    const action = useForm({});
    const stats = props.liveStats;

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900">
            <Head title={`${props.workspace} workspace — ShopMate`} />
            <header className="border-b border-gray-200 bg-white">
                <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
                    <Link href="/" className="font-bold text-primary">
                        ShopMate
                    </Link>
                    <WorkspaceProfileMenu />
                </div>
                <nav className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 pb-2">
                    {available.map((item) => (
                        <button
                            key={item}
                            type="button"
                            aria-pressed={section === item}
                            onClick={() => setSection(item)}
                            className={`min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold ${section === item ? 'bg-primary text-white' : 'text-gray-700'}`}
                        >
                            {item}
                        </button>
                    ))}
                </nav>
            </header>

            <main className="mx-auto max-w-5xl space-y-3 px-4 py-5">
                <h1 className="text-xl font-bold">
                    {section === 'Overview'
                        ? `${props.workspace} workspace`
                        : section}
                </h1>
                <Errors errors={action.errors} />

                {section === 'Overview' && (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                        {[
                            ['Users', stats.totalUsers],
                            ['Sellers', stats.totalSellers],
                            ['Brokers', stats.totalBrokers],
                            ['Orders', stats.totalOrders],
                            ['Paid order value', money(stats.paidOrderVolume)],
                            [
                                'Products to review',
                                stats.pendingModerationCount,
                            ],
                        ].map(([text, value]) => (
                            <div key={text} className={card}>
                                <p className="text-xs text-gray-600">{text}</p>
                                <p className="mt-1 text-lg font-bold">
                                    {value}
                                </p>
                            </div>
                        ))}
                    </div>
                )}

                {section === 'Catalog & Moderation' &&
                    (props.moderationProducts.length === 0 ? (
                        <EmptyState title="No products waiting for review" />
                    ) : (
                        props.moderationProducts.map((product) => (
                            <Review key={product.id} product={product} />
                        ))
                    ))}

                {section === 'Orders' &&
                    (props.recentOrders.length === 0 ? (
                        <EmptyState title="No orders yet" />
                    ) : (
                        props.recentOrders.map((order) => (
                            <div key={order.id} className={card}>
                                <p className="font-semibold">
                                    {order.id} · {money(order.total)}
                                </p>
                                <p className="text-sm text-gray-700">
                                    {order.buyer} from {order.seller} ·{' '}
                                    {order.status} · Payment{' '}
                                    {order.paymentStatus}
                                </p>
                            </div>
                        ))
                    ))}

                {section === 'Users' &&
                    props.registeredUsers.map((user) => (
                        <div key={user.id} className={card}>
                            <p className="font-semibold">{user.name}</p>
                            <p className="text-sm break-all text-gray-700">
                                {user.email} · {user.role} · {user.joinedAt}
                            </p>
                        </div>
                    ))}

                {section === 'Payouts' && (
                    <>
                        <p className="text-sm text-gray-600">
                            Approval is paused until balances can be verified.
                        </p>
                        {props.dbPayouts.length === 0 && (
                            <EmptyState title="No payout requests" />
                        )}
                        {props.dbPayouts.map((payout) => (
                            <div key={payout.id} className={card}>
                                <p className="font-semibold">
                                    {payout.business} · {money(payout.amount)}
                                </p>
                                <p className="text-sm text-gray-700">
                                    {payout.method} · {payout.status}
                                </p>
                                {payout.status === 'Pending' && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            action.post(
                                                `/admin/payouts/${payout.id}/hold`,
                                                { preserveScroll: true },
                                            )
                                        }
                                        className={`${secondaryButtonClass} mt-2`}
                                    >
                                        Put on hold
                                    </button>
                                )}
                            </div>
                        ))}
                    </>
                )}

                {section === 'Support' &&
                    (props.dbSupportCases.length === 0 ? (
                        <EmptyState title="No support cases" />
                    ) : (
                        props.dbSupportCases.map((item) => (
                            <div key={item.id} className={card}>
                                <p className="font-semibold">{item.subject}</p>
                                <p className="text-sm text-gray-700">
                                    {item.customer} · {item.priority} ·{' '}
                                    {item.age}
                                    {item.orderId && ` · Order ${item.orderId}`}
                                </p>
                                {item.message && (
                                    <details className="mt-3 rounded-lg border border-gray-200 p-3 text-sm">
                                        <summary className="cursor-pointer font-medium">
                                            View request details · #{item.id}
                                        </summary>
                                        {item.customerEmail && (
                                            <a
                                                href={`mailto:${item.customerEmail}`}
                                                className="mt-3 block break-all text-primary underline"
                                            >
                                                {item.customerEmail}
                                            </a>
                                        )}
                                        <p className="mt-3 break-words whitespace-pre-wrap text-gray-700">
                                            {item.message}
                                        </p>
                                        {item.subject ===
                                            'Seller access request' && (
                                            <p className="mt-3 text-xs text-gray-600">
                                                Resolving this request does not
                                                enable selling. An administrator
                                                must enable selling access
                                                separately.
                                            </p>
                                        )}
                                    </details>
                                )}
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
                                    className={`${inputClass} mt-2 max-w-52`}
                                >
                                    <option value="open">Open</option>
                                    <option value="investigating">
                                        Investigating
                                    </option>
                                    <option value="resolved">Resolved</option>
                                </select>
                            </div>
                        ))
                    ))}

                {section === 'Settings' && (
                    <PlatformSettings settings={props.dbPlatformSettings} />
                )}
            </main>
        </div>
    );
}

function Review({ product }: { product: Submission }) {
    const form = useForm({ note: '' });
    const base = `/admin/operations/dashboard/products/${product.id}`;

    return (
        <article className={card}>
            <div className="flex gap-2 overflow-x-auto">
                {(product.images.length ? product.images : [null]).map(
                    (image, index) => (
                        <Photo
                            key={image ?? index}
                            src={image}
                            alt={product.name}
                            className="h-24 w-24 shrink-0 rounded-lg"
                        />
                    ),
                )}
            </div>
            <p className="mt-2 font-semibold">
                {product.name} · {money(product.price)}
            </p>
            <p className="text-sm text-gray-700">
                {product.sellerName} ({product.sellerEmail}) ·{' '}
                {product.createdAt}
            </p>
            <p className="text-sm whitespace-pre-line">{product.description}</p>
            <textarea
                aria-label={`Reason for rejecting ${product.name}`}
                placeholder="Reason (needed to reject)"
                value={form.data.note}
                onChange={(event) => form.setData('note', event.target.value)}
                className={`${inputClass} mt-2`}
            />
            <Errors errors={form.errors} />
            <div className="mt-2 flex gap-2">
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
        ['platform_fee_percent', 'Platform fee (%)', 'number'],
        ['broker_markup_cap', 'Highest broker markup (%)', 'number'],
        ['payout_schedule', 'Payout schedule', 'text'],
        ['support_email', 'Support email', 'email'],
    ] as const;

    return (
        <form onSubmit={save} className={`${card} max-w-md space-y-3`}>
            {fields.map(([field, text, type]) => (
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
                        className={inputClass}
                    />
                </label>
            ))}
            <Errors errors={form.errors} />
            <button disabled={form.processing} className={buttonClass}>
                Save settings
            </button>
            {form.recentlySuccessful && (
                <p role="status" className="text-sm text-green-700">
                    Saved.
                </p>
            )}
        </form>
    );
}
