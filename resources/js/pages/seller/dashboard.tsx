import { Link, router, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Banknote,
    Handshake,
    MessageSquare,
    Package,
    Plus,
    ShoppingBag,
    Star,
    Truck,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import OrdersDataTable from '@/components/seller/orders-data-table';
import SellerShell, { sellerSectionOf } from '@/components/seller/seller-shell';
import type { SellerView } from '@/components/seller/seller-shell';
import {
    Badge,
    card as panel,
    Chips,
    formatDate,
    Notice,
    SalesChart,
    SectionHead,
    Stat,
} from '@/components/workspace/ui';
import type { Tone, Trend } from '@/components/workspace/ui';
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

type View = SellerView;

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
    earningsTrend: Trend;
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

const card = `${panel} p-4 sm:p-5`;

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

/** What the shopper sees for the order, in the seller's words. */
const orderState = (order: Order): [string, Tone] => {
    if (order.status === 'cancelled') {
        return ['Cancelled', 'grey'];
    }
    if (order.paymentStatus !== 'successful') {
        return ['Waiting for payment', 'amber'];
    }
    return (
        (
            {
                processing: ['To send', 'blue'],
                shipped: ['On the way', 'blue'],
                delivered: ['Delivered', 'green'],
                needs_attention: ['Out of stock', 'red'],
                disputed: ['Disputed', 'red'],
            } as Record<string, [string, Tone]>
        )[order.status] ?? [label(order.status), 'grey']
    );
};

const orderFilters = [
    { value: 'all', label: 'All' },
    { value: 'todo', label: 'To do' },
    { value: 'unpaid', label: 'Waiting for payment' },
    { value: 'shipped', label: 'On the way' },
    { value: 'delivered', label: 'Delivered' },
] as const;
type OrderFilter = (typeof orderFilters)[number]['value'];
const inFilter = (order: Order, filter: OrderFilter) =>
    filter === 'all' ||
    (filter === 'todo' &&
        nextStep(order) !== null &&
        order.status !== 'shipped') ||
    (filter === 'unpaid' &&
        order.paymentStatus !== 'successful' &&
        order.status !== 'cancelled') ||
    (filter === 'shipped' &&
        order.paymentStatus === 'successful' &&
        order.status === 'shipped') ||
    (filter === 'delivered' && order.status === 'delivered');

const viewKey = (view: View) =>
    view === 'Overview' ? null : view.toLowerCase();

export default function SellerDashboard(props: Props) {
    const [view, setView] = useState<View>(props.initialView);
    const [filter, setFilter] = useState<OrderFilter>('all');
    const { summary, orders } = props;
    const action = useForm({ status: '' });

    const open = (next: View) => {
        setView(next);
        const url = new URL(window.location.href);
        const key = viewKey(next);
        if (key) {
            url.searchParams.set('view', key);
        } else {
            url.searchParams.delete('view');
        }
        window.history.replaceState(window.history.state, '', url);
        window.scrollTo({ top: 0 });
    };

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

    const todo = orders.filter((order) => inFilter(order, 'todo')).length;
    const pendingBrokers = props.brokerApplications.filter(
        (application) => application.status === 'pending',
    ).length;
    const received = props.messages.filter((message) => !message.fromMe).length;
    const rating =
        props.reviews.length > 0
            ? props.reviews.reduce((sum, review) => sum + review.rating, 0) /
              props.reviews.length
            : null;

    const titles: Record<View, string> = {
        Overview: props.settings.businessName,
        Orders: 'Orders',
        Brokers: 'Brokers',
        Messages: 'Messages',
        Reviews: 'Reviews',
        Settings: 'Shop settings',
    };

    const orderCard = (order: Order) => {
        const step = nextStep(order);
        const [state, tone] = orderState(order);

        return (
            <li
                key={order.id}
                className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center`}
            >
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">
                            {order.productName}
                            {order.variantLabel &&
                                ` (${order.variantLabel})`}{' '}
                            <span className="font-normal text-muted-ink">
                                × {order.quantity}
                            </span>
                        </p>
                        <Badge tone={tone}>{state}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-ink">
                        {order.buyerName}
                        {order.brokerName && ` via ${order.brokerName}`} ·{' '}
                        {order.orderNumber} · {formatDate(order.createdAt)}
                    </p>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-ink/80">
                        <Truck
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted-ink"
                        />
                        {order.delivery || 'No delivery details given'}
                    </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="text-sm">
                        <span className="text-muted-ink">You earn </span>
                        <span className="font-bold">
                            {money(order.sellerNetAmount)}
                        </span>
                    </p>
                    {step && (
                        <button
                            type="button"
                            disabled={action.processing}
                            onClick={() => advance(order, step[0])}
                            className={`${buttonClass} min-h-10 py-2`}
                        >
                            {step[1]}
                        </button>
                    )}
                </div>
            </li>
        );
    };

    return (
        <SellerShell
            title={titles[view]}
            subtitle={
                view === 'Overview'
                    ? `Seller · ${new Intl.DateTimeFormat('en-UG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}`
                    : undefined
            }
            active={sellerSectionOf(view)}
            badges={{ orders: todo, brokers: pendingBrokers }}
            onSelect={open}
        >
            <Errors errors={action.errors} />

            {view === 'Overview' && (
                <div className="space-y-5">
                    {todo > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                setFilter('todo');
                                open('Orders');
                            }}
                            className="flex w-full items-center gap-3 rounded-2xl bg-brand p-4 text-left text-white shadow-sm hover:bg-brand-hover sm:p-5"
                        >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
                                <Truck aria-hidden="true" className="h-6 w-6" />
                            </span>
                            <span className="flex-1">
                                <span className="block font-bold">
                                    {todo === 1
                                        ? '1 paid order to send'
                                        : `${todo} paid orders to send`}
                                </span>
                                <span className="text-sm text-white/85">
                                    Shoppers have paid. Pack them and mark them
                                    as shipped.
                                </span>
                            </span>
                            <ArrowRight
                                aria-hidden="true"
                                className="h-5 w-5 shrink-0"
                            />
                        </button>
                    )}

                    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                        <Stat
                            icon={Wallet}
                            label="My earnings"
                            value={money(summary.earnings)}
                            note="From paid orders, after fees"
                        />
                        <Stat
                            icon={Banknote}
                            label="Sales"
                            value={money(summary.grossSales)}
                            note={`${summary.paidOrders} paid ${summary.paidOrders === 1 ? 'order' : 'orders'}`}
                            onClick={() => open('Orders')}
                        />
                        <Stat
                            icon={Package}
                            label="Products"
                            value={String(summary.products)}
                            note={
                                summary.pendingProducts > 0
                                    ? `${summary.pendingProducts} waiting for review`
                                    : 'All live'
                            }
                            highlight={summary.pendingProducts > 0}
                        />
                        <Stat
                            icon={Star}
                            label="Rating"
                            value={rating === null ? '—' : rating.toFixed(1)}
                            note={
                                props.reviews.length === 0
                                    ? 'No reviews yet'
                                    : `${props.reviews.length} ${props.reviews.length === 1 ? 'review' : 'reviews'}`
                            }
                            onClick={() => open('Reviews')}
                        />
                    </div>

                    <div className="grid gap-5 lg:grid-cols-3">
                        <SalesChart
                            trend={props.earningsTrend}
                            title="Earnings, last 14 days"
                            note="What you earn from paid orders"
                            className="lg:col-span-2"
                        />

                        <section className={`${panel} min-w-0 p-5`}>
                            <h2 className="font-bold">Quick actions</h2>
                            <div className="mt-3 space-y-2">
                                <Link
                                    href="/seller/products/create"
                                    className={`${buttonClass} w-full`}
                                >
                                    <Plus
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    Add a product
                                </Link>
                                <Link
                                    href="/seller/campaigns"
                                    className={`${secondaryButtonClass} w-full`}
                                >
                                    Run a campaign
                                </Link>
                            </div>
                            <ul className="mt-4 divide-y divide-line border-t border-line">
                                {[
                                    {
                                        view: 'Brokers' as View,
                                        icon: Handshake,
                                        text:
                                            pendingBrokers > 0
                                                ? `${pendingBrokers} broker ${pendingBrokers === 1 ? 'application' : 'applications'} to answer`
                                                : 'Brokers reselling your products',
                                        alert: pendingBrokers > 0,
                                    },
                                    {
                                        view: 'Messages' as View,
                                        icon: MessageSquare,
                                        text:
                                            received > 0
                                                ? `${received} ${received === 1 ? 'message' : 'messages'} from shoppers`
                                                : 'Messages from shoppers',
                                        alert: false,
                                    },
                                ].map((row) => {
                                    const Icon = row.icon;
                                    return (
                                        <li key={row.view}>
                                            <button
                                                type="button"
                                                onClick={() => open(row.view)}
                                                className="group flex min-h-12 w-full items-center gap-3 py-2 text-left text-sm"
                                            >
                                                <Icon
                                                    aria-hidden="true"
                                                    className={`h-5 w-5 shrink-0 ${row.alert ? 'text-amber-600' : 'text-muted-ink'}`}
                                                />
                                                <span
                                                    className={`flex-1 ${row.alert ? 'font-semibold' : ''}`}
                                                >
                                                    {row.text}
                                                </span>
                                                <ArrowRight
                                                    aria-hidden="true"
                                                    className="h-4 w-4 text-muted-ink"
                                                />
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    </div>

                    <section className={`${panel} min-w-0`}>
                        <SectionHead
                            title="Latest orders"
                            action={
                                orders.length > 0 ? (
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
                        {orders.length === 0 ? (
                            <div className="flex flex-col items-center px-5 pb-8 text-center">
                                <ShoppingBag
                                    aria-hidden="true"
                                    className="h-10 w-10 text-line"
                                />
                                <p className="mt-2 font-semibold">
                                    No orders yet
                                </p>
                                <p className="text-sm text-muted-ink">
                                    Orders appear here as soon as shoppers buy
                                    from you.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-line">
                                {orders.slice(0, 5).map((order) => {
                                    const [state, tone] = orderState(order);
                                    return (
                                        <li
                                            key={order.id}
                                            className="flex items-center gap-3 px-5 py-3"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-semibold">
                                                    {order.productName} ×{' '}
                                                    {order.quantity}
                                                </p>
                                                <p className="truncate text-xs text-muted-ink">
                                                    {order.buyerName} ·{' '}
                                                    {formatDate(
                                                        order.createdAt,
                                                    )}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 flex-col items-end gap-1">
                                                <span className="text-sm font-semibold whitespace-nowrap">
                                                    {money(
                                                        order.sellerNetAmount,
                                                    )}
                                                </span>
                                                <Badge tone={tone}>
                                                    {state}
                                                </Badge>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    <Notice>
                        Earnings are from paid orders. Payouts are paused while
                        we set up verified balances.
                    </Notice>
                    {props.payouts.length > 0 && (
                        <section className={`${panel} min-w-0`}>
                            <SectionHead title="Payout requests" />
                            <ul className="divide-y divide-line">
                                {props.payouts.map((payout) => (
                                    <li
                                        key={payout.id}
                                        className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                                    >
                                        <span>
                                            <span className="font-semibold">
                                                {money(payout.amount)}
                                            </span>
                                            <span className="text-muted-ink">
                                                {' '}
                                                · {payout.method}
                                            </span>
                                        </span>
                                        <Badge
                                            tone={
                                                payout.status === 'approved'
                                                    ? 'green'
                                                    : payout.status ===
                                                        'on_hold'
                                                      ? 'grey'
                                                      : 'amber'
                                            }
                                        >
                                            {label(payout.status)}
                                        </Badge>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            )}

            {view === 'Orders' && (
                <div className="space-y-4">
                    <Chips
                        value={filter}
                        onChange={setFilter}
                        options={orderFilters.map((option) => ({
                            ...option,
                            count: orders.filter((order) =>
                                inFilter(order, option.value),
                            ).length,
                        }))}
                    />
                    {orders.filter((order) => inFilter(order, filter))
                        .length === 0 ? (
                        <EmptyState
                            title={
                                orders.length === 0
                                    ? 'No orders yet'
                                    : 'Nothing here'
                            }
                        >
                            {orders.length === 0
                                ? 'Orders appear here as soon as shoppers buy from you.'
                                : 'No orders match this filter.'}
                        </EmptyState>
                    ) : (
                        <ul className="space-y-3 md:hidden">
                            {orders
                                .filter((order) => inFilter(order, filter))
                                .map(orderCard)}
                        </ul>
                    )}
                    <div className="hidden md:block">
                        <OrdersDataTable
                            orders={orders.filter((order) =>
                                inFilter(order, filter),
                            )}
                            renderAction={(order) => {
                                const step = nextStep(order);
                                return step ? (
                                    <button
                                        type="button"
                                        disabled={action.processing}
                                        onClick={() => advance(order, step[0])}
                                        className={buttonClass}
                                    >
                                        {step[1]}
                                    </button>
                                ) : null;
                            }}
                        />
                    </div>
                </div>
            )}

            {view === 'Brokers' && (
                <div className="space-y-3">
                    {props.brokerApplications.length === 0 && (
                        <EmptyState title="No brokers have applied yet">
                            Turn on broker applications under Shop settings.
                        </EmptyState>
                    )}
                    {props.brokerApplications.map((application) => (
                        <div key={application.id} className={card}>
                            <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold">
                                    {application.brokerName}
                                </p>
                                <Badge
                                    tone={
                                        application.status === 'approved'
                                            ? 'green'
                                            : application.status === 'pending'
                                              ? 'amber'
                                              : 'grey'
                                    }
                                >
                                    {label(application.status)}
                                </Badge>
                            </div>
                            <p className="mt-0.5 text-sm text-muted-ink">
                                {application.brokerEmail}
                                {application.pricingModel === 'commission'
                                    ? ' · Old commission terms (paused)'
                                    : application.maxMarkupPercent &&
                                      ` · Markup up to ${application.maxMarkupPercent}%`}
                            </p>
                            {application.pitchNote && (
                                <p className="mt-2 rounded-lg bg-page px-3 py-2 text-sm">
                                    “{application.pitchNote}”
                                </p>
                            )}
                            <div className="mt-3 flex gap-2">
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
                <div className="space-y-4">
                    {rating !== null && (
                        <div className={`${card} flex items-center gap-4`}>
                            <p className="text-4xl font-bold">
                                {rating.toFixed(1)}
                            </p>
                            <div>
                                <Stars rating={rating} />
                                <p className="mt-1 text-sm text-muted-ink">
                                    From {props.reviews.length}{' '}
                                    {props.reviews.length === 1
                                        ? 'review'
                                        : 'reviews'}
                                </p>
                            </div>
                        </div>
                    )}
                    {props.reviews.length === 0 && (
                        <EmptyState title="No reviews yet">
                            Shoppers can review a product after it is delivered.
                        </EmptyState>
                    )}
                    <ul className="space-y-3">
                        {props.reviews.map((review) => (
                            <li key={review.id} className={card}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Stars rating={review.rating} />
                                    <span className="text-xs text-muted-ink">
                                        {review.productName}
                                    </span>
                                </div>
                                {review.comment && (
                                    <p className="mt-2 text-sm">
                                        {review.comment}
                                    </p>
                                )}
                                <p className="mt-1 text-xs font-medium text-muted-ink">
                                    {review.author}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {view === 'Settings' && <Settings {...props} />}
        </SellerShell>
    );
}

function Stars({ rating }: { rating: number }) {
    return (
        <span
            className="flex items-center gap-0.5"
            aria-label={`${rating.toFixed(1)} out of 5 stars`}
            role="img"
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    aria-hidden="true"
                    className={`h-4 w-4 ${rating >= star - 0.25 ? 'fill-amber-400 text-amber-400' : 'text-line'}`}
                />
            ))}
        </span>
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
