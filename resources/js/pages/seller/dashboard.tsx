import { router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Star, Truck } from 'lucide-react';
import { useState } from 'react';
import { sampleConversations } from '@/data/supplier/business';
import type { FormEvent } from 'react';
import OrdersDataTable from '@/components/seller/orders-data-table';
import SellerShell, { sellerSectionOf } from '@/components/seller/seller-shell';
import type { SellerView } from '@/components/seller/seller-shell';
import AnalyticsView from '@/components/supplier/analytics/analytics-view';
import BrokersView from '@/components/supplier/brokers/brokers-view';
import FinancesView from '@/components/supplier/finances/finances-view';
import HelpView from '@/components/supplier/help/help-view';
import InventoryView from '@/components/supplier/inventory/inventory-view';
import { SourceSwitch, useDataSource } from '@/components/supplier/kit';
import MessagesView from '@/components/supplier/messages/messages-view';
import NotificationsView from '@/components/supplier/notifications/notifications-view';
import SampleOrders from '@/components/supplier/orders/orders-view';
import RequestsView from '@/components/supplier/requests/requests-view';
import ReviewsView from '@/components/supplier/reviews/reviews-view';
import PreferencesView from '@/components/supplier/settings/preferences-view';
import SettingsTabs from '@/components/supplier/settings/settings-tabs';
import ShopView from '@/components/supplier/shop/shop-view';
import SupplierOverview from '@/components/supplier/overview';
import {
    Badge,
    card as panel,
    Chips,
    formatDate,
} from '@/components/workspace/ui';
import type { Tone, Trend } from '@/components/workspace/ui';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    label,
    money,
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

/** Views that exist only in the browser, so the server does not name them. */
const browserViews: Record<string, View> = {
    inventory: 'Inventory',
    finances: 'Finances',
    analytics: 'Analytics',
    requests: 'Requests',
    notifications: 'Notifications',
    help: 'Help',
    orders: 'Orders',
    brokers: 'Brokers',
    messages: 'Messages',
    reviews: 'Reviews',
    settings: 'Settings',
    preferences: 'Preferences',
};

export default function SellerDashboard(props: Props) {
    const page = usePage();
    const query = new URL(page.url, 'http://localhost').searchParams;
    const [view, setView] = useState<View>(
        () => browserViews[query.get('view') ?? ''] ?? props.initialView,
    );
    const [orderNumber, setOrderNumber] = useState<string | null>(() =>
        query.get('order'),
    );
    const [source, setSource] = useDataSource();
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const [filter, setFilter] = useState<OrderFilter>('all');
    const { summary, orders } = props;
    const action = useForm({ status: '' });

    const open = (next: View, order: string | null = null) => {
        setView(next);
        setOrderNumber(order);
        const url = new URL(window.location.href);
        const key = viewKey(next);
        if (key) {
            url.searchParams.set('view', key);
        } else {
            url.searchParams.delete('view');
        }
        if (order) {
            url.searchParams.set('order', order);
        } else {
            url.searchParams.delete('order');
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
        Settings: 'My Shop',
        Inventory: 'Inventory',
        Finances: 'Finances',
        Analytics: 'Analytics',
        Requests: 'Buyer Requests',
        Notifications: 'Notifications',
        Help: 'Help and Support',
        Preferences: 'Settings',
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
                    ? `Seller Centre · ${new Intl.DateTimeFormat('en-UG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}`
                    : undefined
            }
            active={sellerSectionOf(view)}
            badges={{ orders: todo, brokers: pendingBrokers }}
            shop={{
                name: props.settings.businessName,
                logo: props.settings.logo,
            }}
            unreadMessages={
                source === 'sample'
                    ? sampleConversations.reduce(
                          (sum, entry) => sum + entry.unread,
                          0,
                      )
                    : undefined
            }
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

                    <SupplierOverview
                        shopName={props.settings.businessName}
                        live={{
                            earnings: summary.earnings,
                            grossSales: summary.grossSales,
                            paidOrders: summary.paidOrders,
                            products: summary.products,
                            pendingProducts: summary.pendingProducts,
                            rating,
                            reviews: props.reviews.length,
                        }}
                        open={open}
                    />
                </div>
            )}

            {view === 'Inventory' && <InventoryView />}

            {view === 'Analytics' && <AnalyticsView />}

            {view === 'Finances' && (
                <FinancesView
                    livePayouts={props.payouts}
                    liveEarnings={{
                        earnings: summary.earnings,
                        paidOrders: summary.paidOrders,
                    }}
                    openOrder={(number) => {
                        setSource('sample');
                        open('Orders', number);
                    }}
                />
            )}

            {view === 'Requests' && <RequestsView />}

            {view === 'Notifications' && (
                <NotificationsView
                    go={(target) => {
                        const next = browserViews[target];

                        if (next) {
                            open(next);
                        }
                    }}
                />
            )}

            {view === 'Help' && <HelpView />}

            {view === 'Preferences' && (
                <>
                    <SettingsTabs active="preferences" />
                    <PreferencesView />
                </>
            )}

            {view === 'Orders' && (
                <div className="space-y-4">
                    <SourceSwitch
                        value={source}
                        onChange={setSource}
                        liveLabel="My orders"
                    />
                    {source === 'sample' ? (
                        <SampleOrders
                            selected={orderNumber}
                            onSelect={(number) => open('Orders', number)}
                            openView={(next) => open(next)}
                        />
                    ) : (
                        <>
                            <div className="overflow-x-clip">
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
                            </div>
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
                                <>
                                    <ul className="space-y-3 md:hidden">
                                        {orders
                                            .filter((order) =>
                                                inFilter(order, filter),
                                            )
                                            .map(orderCard)}
                                    </ul>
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
                                                        disabled={
                                                            action.processing
                                                        }
                                                        onClick={() =>
                                                            advance(
                                                                order,
                                                                step[0],
                                                            )
                                                        }
                                                        className={buttonClass}
                                                    >
                                                        {step[1]}
                                                    </button>
                                                ) : null;
                                            }}
                                        />
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </div>
            )}

            {view === 'Brokers' && (
                <BrokersView
                    applications={props.brokerApplications}
                    decide={decide}
                />
            )}

            {view === 'Messages' && (
                <MessagesView
                    live={<Messages messages={props.messages} />}
                    openOrder={(number) => open('Orders', number)}
                />
            )}

            {view === 'Reviews' && (
                <ReviewsView
                    live={
                        <div className="space-y-4">
                            {rating !== null && (
                                <div
                                    className={`${card} flex items-center gap-4`}
                                >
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
                                    Shoppers can review a product after it is
                                    delivered.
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
                    }
                />
            )}

            {view === 'Settings' && (
                <ShopView
                    live={<Settings {...props} />}
                    shopId={auth?.user?.id ?? null}
                    shopName={props.settings.businessName}
                />
            )}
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
