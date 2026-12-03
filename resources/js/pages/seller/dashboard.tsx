import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    label,
    money,
    secondaryButtonClass,
} from '@/lib/shop';
import type { Category } from '@/lib/shop';

type View =
    | 'Overview'
    | 'Orders'
    | 'Brokers'
    | 'Messages'
    | 'Reviews'
    | 'Settings';

type Order = {
    id: number;
    orderNumber: string;
    productName: string;
    variantLabel: string | null;
    buyerName: string;
    brokerName: string | null;
    quantity: number;
    sellerNetAmount: number;
    delivery: string;
    status: string;
    paymentStatus: string;
    createdAt: string | null;
};

type Application = {
    id: number;
    brokerName: string;
    brokerEmail: string;
    status: string;
    pricingModel: string | null;
    maxMarkupPercent: string | null;
    pitchNote: string | null;
};

type Message = {
    id: number;
    fromMe: boolean;
    otherId: number;
    otherName: string;
    body: string;
    createdAt: string | null;
};

type Props = {
    sellerName: string;
    initialView: View;
    summary: {
        products: number;
        pendingProducts: number;
        paidOrders: number;
        grossSales: number;
        earnings: number;
    };
    platformMarkupCap: number;
    settings: {
        businessName: string;
        logo: string | null;
        category: string;
        location: string;
        description: string;
        isAcceptingBrokers: boolean;
        maxMarkupPercent: string;
        minOrderValue: string;
    };
    categories: Category[];
    orders: Order[];
    brokerApplications: Application[];
    payouts: { id: number; amount: number; method: string; status: string }[];
    reviews: {
        id: number;
        productName: string;
        author: string;
        rating: number;
        comment: string | null;
    }[];
    messages: Message[];
};

const views: View[] = [
    'Overview',
    'Orders',
    'Brokers',
    'Messages',
    'Reviews',
    'Settings',
];

const card = 'rounded-xl border border-gray-200 bg-white p-4';

/** The one step a seller may take next, if any. */
const nextStep = (order: Order): [string, string] | null => {
    if (order.paymentStatus !== 'successful') {
        return null;
    }

    return (
        (
            {
                processing: ['shipped', 'Mark as shipped'],
                shipped: ['delivered', 'Mark as delivered'],
                needs_attention: ['processing', 'I have restocked'],
            } as Record<string, [string, string]>
        )[order.status] ?? null
    );
};

export default function SellerDashboard(props: Props) {
    const [view, setView] = useState<View>(props.initialView);
    const { summary, orders } = props;
    const action = useForm({ status: '' });

    const advance = (order: Order, status: string) => {
        action.transform(() => ({ status }));
        action.patch(`/seller/orders/${order.id}`, { preserveScroll: true });
    };

    const decide = (id: number, decision: 'approve' | 'reject' | 'revoke') =>
        router.post(
            `/seller/brokers/${id}/${decision}`,
            {},
            { preserveScroll: true },
        );

    const toShip = orders.filter((order) => nextStep(order) !== null).length;

    return (
        <SellerShell title="My Shop" active="shop">
            <h1 className="text-xl font-bold">{props.settings.businessName}</h1>
            <div className="my-3 flex gap-2 overflow-x-auto">
                {views.map((item) => (
                    <button
                        key={item}
                        type="button"
                        aria-pressed={view === item}
                        onClick={() => setView(item)}
                        className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${view === item ? 'border-primary bg-sky-50 text-primary' : 'border-gray-300 bg-white'}`}
                    >
                        {item === 'Orders' ? 'My Orders' : item}
                    </button>
                ))}
            </div>

            {view === 'Overview' && (
                <>
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        {[
                            ['Products', summary.products],
                            ['Waiting for review', summary.pendingProducts],
                            ['Paid orders', summary.paidOrders],
                            ['Orders to handle', toShip],
                            ['Sales', money(summary.grossSales)],
                            ['My Earnings', money(summary.earnings)],
                        ].map(([text, value]) => (
                            <div key={text} className={card}>
                                <p className="text-xs text-gray-600">{text}</p>
                                <p className="mt-1 text-lg font-bold">
                                    {value}
                                </p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-3 text-sm text-gray-600">
                        Earnings are from paid orders. Payouts are paused while
                        we set up verified balances.
                    </p>
                    <Link
                        href="/seller/products/create"
                        className={`${buttonClass} mt-3`}
                    >
                        Add product
                    </Link>
                    {props.payouts.length > 0 && (
                        <ul className={`${card} mt-4 text-sm`}>
                            {props.payouts.map((payout) => (
                                <li key={payout.id}>
                                    {money(payout.amount)} · {payout.method} ·{' '}
                                    {label(payout.status)}
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}

            {view === 'Orders' && (
                <div className="space-y-3">
                    <Errors errors={action.errors} />
                    {orders.length === 0 && (
                        <EmptyState title="No orders yet" />
                    )}
                    {orders.map((order) => {
                        const step = nextStep(order);

                        return (
                            <div key={order.id} className={card}>
                                <p className="font-semibold">
                                    {order.productName}
                                    {order.variantLabel &&
                                        ` (${order.variantLabel})`}{' '}
                                    × {order.quantity}
                                </p>
                                <p className="text-sm text-gray-700">
                                    {order.orderNumber} · {order.createdAt} ·{' '}
                                    {order.buyerName}
                                    {order.brokerName &&
                                        ` via ${order.brokerName}`}
                                </p>
                                <p className="text-sm text-gray-700">
                                    Deliver to: {order.delivery || 'Not given'}
                                </p>
                                <p className="text-sm font-medium">
                                    You earn {money(order.sellerNetAmount)} ·{' '}
                                    {order.paymentStatus === 'successful' ||
                                    order.status === 'cancelled'
                                        ? label(order.status)
                                        : 'Awaiting payment'}
                                </p>
                                {step && (
                                    <button
                                        type="button"
                                        disabled={action.processing}
                                        onClick={() => advance(order, step[0])}
                                        className={`${buttonClass} mt-2`}
                                    >
                                        {step[1]}
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {view === 'Brokers' && (
                <div className="space-y-3">
                    {props.brokerApplications.length === 0 && (
                        <EmptyState title="No brokers have applied yet">
                            Turn on broker applications under Settings.
                        </EmptyState>
                    )}
                    {props.brokerApplications.map((application) => (
                        <div key={application.id} className={card}>
                            <p className="font-semibold">
                                {application.brokerName}
                            </p>
                            <p className="text-sm text-gray-600">
                                {application.brokerEmail} ·{' '}
                                {label(application.status)}
                                {application.pricingModel === 'commission'
                                    ? ' · Old commission terms (paused)'
                                    : application.maxMarkupPercent &&
                                      ` · Markup up to ${application.maxMarkupPercent}%`}
                            </p>
                            {application.pitchNote && (
                                <p className="text-sm">
                                    {application.pitchNote}
                                </p>
                            )}
                            <div className="mt-2 flex gap-2">
                                {application.status === 'pending' && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                decide(
                                                    application.id,
                                                    'approve',
                                                )
                                            }
                                            className={buttonClass}
                                        >
                                            Approve
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                decide(application.id, 'reject')
                                            }
                                            className={secondaryButtonClass}
                                        >
                                            Reject
                                        </button>
                                    </>
                                )}
                                {application.status === 'approved' && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            decide(application.id, 'revoke')
                                        }
                                        className={secondaryButtonClass}
                                    >
                                        End partnership
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {view === 'Messages' && <Messages messages={props.messages} />}

            {view === 'Reviews' && (
                <div className="space-y-3">
                    {props.reviews.length === 0 && (
                        <EmptyState title="No reviews yet" />
                    )}
                    {props.reviews.map((review) => (
                        <div key={review.id} className={card}>
                            <p className="font-semibold">
                                ★ {review.rating} · {review.productName}
                            </p>
                            <p className="text-sm text-gray-700">
                                {review.author}: {review.comment}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            {view === 'Settings' && <Settings {...props} />}
        </SellerShell>
    );
}

function Messages({ messages }: { messages: Message[] }) {
    const form = useForm({ recipient_id: 0, body: '' });
    const [replyTo, setReplyTo] = useState<number | null>(null);

    const send = (event: FormEvent) => {
        event.preventDefault();
        form.post('/messages', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setReplyTo(null);
            },
        });
    };

    if (messages.length === 0) {
        return <EmptyState title="No messages yet" />;
    }

    return (
        <div className="space-y-3">
            {messages.map((message) => (
                <div key={message.id} className={card}>
                    <p className="text-xs text-gray-600">
                        {message.fromMe ? 'To' : 'From'} {message.otherName} ·{' '}
                        {message.createdAt}
                    </p>
                    <p className="text-sm">{message.body}</p>
                    {!message.fromMe && replyTo !== message.id && (
                        <button
                            type="button"
                            className="mt-1 min-h-11 text-sm font-semibold text-primary underline"
                            onClick={() => {
                                setReplyTo(message.id);
                                form.setData({
                                    recipient_id: message.otherId,
                                    body: '',
                                });
                            }}
                        >
                            Reply
                        </button>
                    )}
                    {replyTo === message.id && (
                        <form onSubmit={send} className="mt-2 space-y-2">
                            <textarea
                                required
                                aria-label="Your reply"
                                value={form.data.body}
                                onChange={(event) =>
                                    form.setData('body', event.target.value)
                                }
                                className={inputClass}
                            />
                            <Errors errors={form.errors} />
                            <button className={buttonClass}>Send</button>
                        </form>
                    )}
                </div>
            ))}
        </div>
    );
}

function Settings({ settings, categories, platformMarkupCap }: Props) {
    const form = useForm({
        business_name: settings.businessName,
        category: settings.category,
        location: settings.location,
        description: settings.description,
        is_accepting_brokers: settings.isAcceptingBrokers,
        max_markup_percent: settings.maxMarkupPercent,
        min_order_value: settings.minOrderValue,
    });

    const save = (event: FormEvent) => {
        event.preventDefault();
        form.patch('/seller/broker-settings', { preserveScroll: true });
    };

    return (
        <div className="max-w-xl space-y-3">
            <LogoForm name={settings.businessName} logo={settings.logo} />
            <form onSubmit={save} className={`${card} space-y-3`}>
                {(
                    [
                        ['business_name', 'Shop name'],
                        ['location', 'Location'],
                    ] as const
                ).map(([field, text]) => (
                    <label key={field} className="block text-sm font-medium">
                        {text}
                        <input
                            value={form.data[field]}
                            onChange={(event) =>
                                form.setData(field, event.target.value)
                            }
                            className={inputClass}
                        />
                    </label>
                ))}
                <label className="block text-sm font-medium">
                    Main category
                    <select
                        value={form.data.category}
                        onChange={(event) =>
                            form.setData('category', event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="">Choose…</option>
                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="block text-sm font-medium">
                    About the shop
                    <textarea
                        value={form.data.description}
                        onChange={(event) =>
                            form.setData('description', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={form.data.is_accepting_brokers}
                        onChange={(event) =>
                            form.setData(
                                'is_accepting_brokers',
                                event.target.checked,
                            )
                        }
                        className="h-5 w-5"
                    />
                    Let brokers apply to resell my products
                </label>
                <label className="block text-sm font-medium">
                    Highest markup brokers may add (%, up to {platformMarkupCap}
                    )
                    <input
                        type="number"
                        min={0}
                        max={platformMarkupCap}
                        step="0.01"
                        value={form.data.max_markup_percent}
                        onChange={(event) =>
                            form.setData(
                                'max_markup_percent',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />
                </label>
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
        </div>
    );
}

/** The logo shown on shop cards and the shop page. */
function LogoForm({ name, logo }: { name: string; logo: string | null }) {
    const form = useForm<{ logo: File | null }>({ logo: null });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/seller/store-logo', {
                    forceFormData: true,
                    preserveScroll: true,
                    onSuccess: () => form.reset(),
                });
            }}
            className={`${card} flex flex-wrap items-center gap-3`}
        >
            {logo ? (
                <img
                    src={logo}
                    alt={`${name} logo`}
                    className="h-16 w-16 rounded-full border border-gray-200 object-cover"
                />
            ) : (
                <span
                    aria-hidden="true"
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-2xl font-bold text-white"
                >
                    {name.charAt(0).toUpperCase()}
                </span>
            )}
            <label className="min-w-0 flex-1 text-sm font-medium">
                Shop logo
                <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                        form.setData('logo', event.target.files?.[0] ?? null)
                    }
                    className="mt-1 block w-full text-sm"
                />
                <span className="block text-xs font-normal text-gray-500">
                    A square picture works best. Without one, shoppers see the
                    first letter of your shop name.
                </span>
            </label>
            <button
                disabled={!form.data.logo || form.processing}
                className={buttonClass}
            >
                {form.processing ? 'Uploading…' : 'Save logo'}
            </button>
            <Errors errors={form.errors} />
        </form>
    );
}
