import DeliveryDestination, {
    type Destination,
} from '@/components/delivery-destination';
import { router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import SellerShell, { sellerSectionOf } from '@/components/seller/seller-shell';
import type { SellerView } from '@/components/seller/seller-shell';
import { centreRequest } from '@/components/supplier/centre-api';
import AnalyticsView from '@/components/supplier/analytics/analytics-view';
import BrokersView from '@/components/supplier/brokers/brokers-view';
import FinancesView from '@/components/supplier/finances/finances-view';
import HelpView from '@/components/supplier/help/help-view';
import InventoryView from '@/components/supplier/inventory/inventory-view';
import { fieldClass } from '@/components/supplier/kit';
import MessagesView from '@/components/supplier/messages/messages-view';
import NotificationsView from '@/components/supplier/notifications/notifications-view';
import RequestsView from '@/components/supplier/requests/requests-view';
import ReviewsView from '@/components/supplier/reviews/reviews-view';
import PreferencesView from '@/components/supplier/settings/preferences-view';
import type { NotificationTopic } from '@/components/supplier/settings/preferences-view';
import SettingsTabs from '@/components/supplier/settings/settings-tabs';
import ShopView from '@/components/supplier/shop/shop-view';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
    destination: Destination | null;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    /** Cash to collect from the customer on delivery, until it is recorded. */
    cashDue: number | null;
    canRecordCash: boolean;
    /** An unpaid cash order can be cancelled; after dispatch its stock waits for the parcel. */
    canCancel: boolean;
    stockReturn: string | null;
    canConfirmReturn: boolean;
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
    attention: {
        rejectedProducts: number;
        lowStock: number;
        returnsToDecide: number;
    };
    orderTotals: { all: number; toSend: number };
    shopStatus: { status: string; reason: string | null };
    notificationTopics: NotificationTopic[];
    reviewSummary: { count: number; average: number | null };
    platformMarkupCap: number;
    settings: {
        phone: string;
        email: string;
        district: string;
        town: string;
        deliveryPolicy: string;
        returnsPolicy: string;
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
};

const card = `${panel} p-4 sm:p-5`;

/** The one step a seller may take next, if any. */
const nextStep = (order: Order): [string, string] | null => {
    // Cash on delivery is confirmed when placed, so the shop can act before the cash is recorded.
    if (order.paymentStatus !== 'successful' && order.paymentMethod !== 'cod') {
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
    if (order.paymentStatus !== 'successful' && order.paymentMethod !== 'cod') {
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
    { value: 'cash', label: 'Cash to collect' },
    { value: 'shipped', label: 'On the way' },
    { value: 'delivered', label: 'Delivered' },
] as const;
type OrderFilter = (typeof orderFilters)[number]['value'];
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
    const [shipping, setShipping] = useState<Order | null>(null);
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const [filter, setFilter] = useState<OrderFilter>('all');
    const [list, setList] = useState<Order[]>([]);
    const [listPage, setListPage] = useState({ page: 0, lastPage: 1 });
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [listError, setListError] = useState<string | null>(null);
    const [listLoading, setListLoading] = useState(false);
    const { summary, orders } = props;
    const action = useForm({ status: '' });

    // The Orders page reads twenty at a time from the server; this appends one page.
    const loadOrders = useCallback(async (next: OrderFilter, page: number) => {
        setListLoading(true);
        try {
            const data = await centreRequest<{
                orders: Order[];
                counts: Record<string, number>;
                page: number;
                lastPage: number;
            }>(`/seller/centre/orders?filter=${next}&page=${page}`);
            setList((current) =>
                page === 1 ? data.orders : [...current, ...data.orders],
            );
            setCounts(data.counts);
            setListPage({ page: data.page, lastPage: data.lastPage });
            setListError(null);
        } catch (caught) {
            setListError(
                caught instanceof Error
                    ? caught.message
                    : 'Orders could not be loaded.',
            );
        } finally {
            setListLoading(false);
        }
    }, []);

    // Reload from the first page when the filter changes or an order moves on.
    useEffect(() => {
        if (view === 'Orders') {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            void loadOrders(filter, 1);
        }
    }, [view, filter, orders, loadOrders]);

    const open = (next: View, order: string | null = null) => {
        setView(next);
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

    const advance = (
        order: Order,
        status: string,
        extra: Record<string, string> = {},
        onDone?: () => void,
    ) => {
        action.transform(() => ({ status, ...extra }));
        action.patch(`/seller/orders/${order.id}`, {
            preserveScroll: true,
            onSuccess: onDone,
        });
    };

    const decide = (id: number, decision: 'approve' | 'reject' | 'revoke') =>
        router.post(
            `/seller/brokers/${id}/${decision}`,
            {},
            { preserveScroll: true },
        );

    // Counted by the server over every order, not only the latest ones listed.
    const todo = props.orderTotals.toSend;
    const pendingBrokers = props.brokerApplications.filter(
        (application) => application.status === 'pending',
    ).length;
    const rating = props.reviewSummary.average;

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
                    {order.cashDue !== null && (
                        <p className="mt-1 text-sm font-medium text-amber-700">
                            Pay on delivery: collect {money(order.cashDue)} in
                            cash
                        </p>
                    )}
                    {order.stockReturn === 'awaiting_return' && (
                        <p className="mt-1 text-sm font-medium text-amber-700">
                            Cancelled after dispatch. Its stock is put back once
                            you confirm the parcel is back.
                        </p>
                    )}
                    {order.paymentMethod === 'cod' &&
                        order.status === 'shipped' &&
                        order.cashDue !== null && (
                            <p className="mt-1 text-sm text-muted-ink">
                                Record the cash once the order is delivered.
                            </p>
                        )}
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-ink/80">
                        <Truck
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted-ink"
                        />
                        {order.delivery || 'No delivery details given'}
                    </p>
                    {order.destination && (
                        <DeliveryDestination destination={order.destination} />
                    )}
                </div>
                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="text-sm">
                        <span className="text-muted-ink">You earn </span>
                        <span className="font-bold">
                            {money(order.sellerNetAmount)}
                        </span>
                    </p>
                    {order.canRecordCash && (
                        <button
                            type="button"
                            disabled={action.processing}
                            onClick={() =>
                                router.post(
                                    `/seller/orders/${order.id}/cash-collected`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                            className={`${buttonClass} min-h-10 py-2`}
                        >
                            Record cash collected
                        </button>
                    )}
                    {order.canConfirmReturn && (
                        <button
                            type="button"
                            disabled={action.processing}
                            onClick={() => {
                                if (
                                    window.confirm(
                                        'Is the parcel physically back with you? Its stock will be put back.',
                                    )
                                ) {
                                    router.post(
                                        `/seller/orders/${order.id}/return-confirmed`,
                                        {},
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                            className={`${buttonClass} min-h-10 py-2`}
                        >
                            Confirm parcel returned
                        </button>
                    )}
                    {order.canCancel && (
                        <button
                            type="button"
                            disabled={action.processing}
                            onClick={() => {
                                const reason = window.prompt(
                                    order.status === 'shipped'
                                        ? 'Why is this dispatched order being cancelled? (required)'
                                        : 'Cancel this order? You can add a reason (optional).',
                                );

                                if (reason !== null) {
                                    router.post(
                                        `/seller/orders/${order.id}/cancel`,
                                        { reason },
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                            className="min-h-10 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-ink hover:bg-gray-50"
                        >
                            Cancel order
                        </button>
                    )}
                    {step && (
                        <button
                            type="button"
                            disabled={action.processing}
                            onClick={() =>
                                step[0] === 'shipped'
                                    ? setShipping(order)
                                    : advance(order, step[0])
                            }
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
                    ? `Supplier Centre · ${new Intl.DateTimeFormat('en-UG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}`
                    : undefined
            }
            active={sellerSectionOf(view)}
            badges={{ orders: todo, brokers: pendingBrokers }}
            shop={{
                name: props.settings.businessName,
                logo: props.settings.logo,
            }}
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
                            reviews: props.reviewSummary.count,
                        }}
                        attention={{
                            ...props.attention,
                            ordersToSend: todo,
                            brokersWaiting: pendingBrokers,
                        }}
                        trend={props.earningsTrend}
                        recent={orders.slice(0, 5)}
                        open={open}
                    />
                </div>
            )}

            {view === 'Inventory' && <InventoryView />}

            {view === 'Analytics' && <AnalyticsView />}

            {view === 'Finances' && <FinancesView />}

            {view === 'Requests' && <RequestsView />}

            {view === 'Notifications' && <NotificationsView />}

            {view === 'Help' && <HelpView />}

            {view === 'Preferences' && (
                <>
                    <SettingsTabs active="preferences" />
                    <PreferencesView topics={props.notificationTopics} />
                </>
            )}

            {view === 'Orders' && (
                <div className="space-y-4">
                    <div className="overflow-x-clip">
                        <Chips
                            value={filter}
                            onChange={setFilter}
                            options={orderFilters.map((option) => ({
                                ...option,
                                count: counts[option.value] ?? 0,
                            }))}
                        />
                    </div>
                    {listError ? (
                        <EmptyState title="Orders could not be loaded">
                            {listError}
                        </EmptyState>
                    ) : list.length === 0 ? (
                        <EmptyState
                            title={
                                listLoading
                                    ? 'Loading orders'
                                    : filter === 'all'
                                      ? 'No orders yet'
                                      : 'Nothing here'
                            }
                        >
                            {listLoading
                                ? 'One moment.'
                                : filter === 'all'
                                  ? 'Orders appear here as soon as shoppers buy from you.'
                                  : 'No orders match this filter.'}
                        </EmptyState>
                    ) : (
                        <ul className="space-y-3">{list.map(orderCard)}</ul>
                    )}
                    {listPage.page < listPage.lastPage && (
                        <div className="text-center">
                            <button
                                type="button"
                                disabled={listLoading}
                                onClick={() =>
                                    void loadOrders(filter, listPage.page + 1)
                                }
                                className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-page"
                            >
                                {listLoading ? 'Loading…' : 'Show more orders'}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {view === 'Brokers' && (
                <BrokersView
                    applications={props.brokerApplications}
                    decide={decide}
                />
            )}

            {view === 'Messages' && <MessagesView />}

            {view === 'Reviews' && <ReviewsView />}

            {view === 'Settings' && (
                <ShopView
                    live={<Settings {...props} />}
                    shopId={auth?.user?.id ?? null}
                    shopName={props.settings.businessName}
                    details={{
                        phone: props.settings.phone,
                        email: props.settings.email,
                        district: props.settings.district,
                        town: props.settings.town,
                        deliveryPolicy: props.settings.deliveryPolicy,
                        returnsPolicy: props.settings.returnsPolicy,
                    }}
                    status={props.shopStatus}
                />
            )}

            {shipping && (
                <ShipDialog
                    order={shipping}
                    busy={action.processing}
                    onClose={() => setShipping(null)}
                    onSend={(extra) =>
                        advance(shipping, 'shipped', extra, () =>
                            setShipping(null),
                        )
                    }
                />
            )}
        </SellerShell>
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

/** Asks how the order is being sent, so the customer and Aire can follow it. */
function ShipDialog({
    order,
    busy,
    onClose,
    onSend,
}: {
    order: Order;
    busy: boolean;
    onClose: () => void;
    onSend: (extra: Record<string, string>) => void;
}) {
    const [carrier, setCarrier] = useState('');
    const [tracking, setTracking] = useState('');
    const [note, setNote] = useState('');

    return (
        <Dialog open onOpenChange={(next) => !next && onClose()}>
            <DialogContent>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        onSend({
                            carrier,
                            tracking_reference: tracking,
                            note,
                        });
                    }}
                    className="space-y-4"
                >
                    <DialogHeader>
                        <DialogTitle>Mark as shipped</DialogTitle>
                        <DialogDescription>
                            {order.orderNumber} · {order.productName}. How is it
                            being delivered? You can leave these empty.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="block text-sm font-medium">
                        Rider or courier
                        <input
                            maxLength={80}
                            value={carrier}
                            onChange={(event) => setCarrier(event.target.value)}
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Tracking or reference
                        <input
                            maxLength={120}
                            value={tracking}
                            onChange={(event) =>
                                setTracking(event.target.value)
                            }
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Note for the customer
                        <textarea
                            rows={2}
                            maxLength={1000}
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            className={`${fieldClass} mt-1 py-2`}
                        />
                    </label>
                    <DialogFooter>
                        <button
                            type="button"
                            onClick={onClose}
                            className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold"
                        >
                            Cancel
                        </button>
                        <button
                            disabled={busy}
                            className={`${buttonClass} disabled:opacity-50`}
                        >
                            {busy ? 'Saving…' : 'Mark as shipped'}
                        </button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
