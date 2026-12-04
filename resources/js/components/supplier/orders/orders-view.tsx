import {
    AlertTriangle,
    CheckCircle2,
    ClipboardList,
    PackageCheck,
    PackageSearch,
    Search,
    ShoppingBag,
    Sparkles,
    Truck,
    XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    CopyButton,
    dateTime,
    EmptyPanel,
    Metric,
    MoreButton,
    Panel,
    SearchField,
    SelectField,
    useMore,
} from '@/components/supplier/kit';
import OrderDetail from '@/components/supplier/orders/order-detail';
import {
    brokerOf,
    ChannelBadge,
    customerOf,
    DeliveryBadge,
    PaymentBadge,
    StatusBadge,
    summaryOf,
    totalOf,
} from '@/components/supplier/orders/order-parts';
import {
    addDays,
    createdOf,
    figures,
    orderByNumber,
    productById,
    sampleOrders,
    TODAY,
} from '@/data/supplier/business';
import type { OrderStatus } from '@/data/supplier/business';
import { money } from '@/lib/shop';

type Filters = {
    status: 'all' | OrderStatus;
    date: 'today' | '7d' | '30d' | '90d' | 'all';
    payment: string;
    channel: string;
    delivery: string;
};

const initial: Filters = {
    status: 'all',
    date: '30d',
    payment: 'all',
    channel: 'all',
    delivery: 'all',
};

const deliveryGroups: Record<string, OrderStatus[]> = {
    notstarted: ['new'],
    preparing: ['processing', 'ready'],
    way: ['in_transit'],
    done: ['delivered'],
    failed: ['attention'],
};

export default function SampleOrders({
    selected,
    onSelect,
    openView,
    initialStatus = 'all',
}: {
    selected: string | null;
    onSelect: (number: string | null) => void;
    openView: (view: 'Messages' | 'Brokers' | 'Finances') => void;
    initialStatus?: Filters['status'];
}) {
    const [filters, setFilters] = useState<Filters>({
        ...initial,
        status: initialStatus,
    });
    const [search, setSearch] = useState('');
    const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
        setFilters((current) => ({ ...current, [key]: value }));

    const inDate = useMemo(() => {
        const days = { today: 1, '7d': 7, '30d': 30, '90d': 90, all: 9999 }[
            filters.date
        ];
        const from = addDays(TODAY, 1 - days);

        return sampleOrders.filter((order) => createdOf(order) >= from);
    }, [filters.date]);

    const counts = useMemo(() => {
        const base = {
            total: inDate.length,
            new: 0,
            processing: 0,
            ready: 0,
            in_transit: 0,
            delivered: 0,
            cancelled: 0,
            attention: 0,
        };

        for (const order of inDate) {
            base[order.status]++;
        }

        return base;
    }, [inDate]);

    const results = useMemo(() => {
        const needle = search.trim().toLowerCase();

        return inDate.filter((order) => {
            if (filters.status !== 'all' && order.status !== filters.status) {
                return false;
            }

            if (
                filters.payment !== 'all' &&
                order.payment !== filters.payment
            ) {
                return false;
            }

            if (
                filters.channel !== 'all' &&
                order.channel !== filters.channel
            ) {
                return false;
            }

            if (
                filters.delivery !== 'all' &&
                !deliveryGroups[filters.delivery]?.includes(order.status)
            ) {
                return false;
            }

            if (!needle) {
                return true;
            }

            return [
                order.number,
                customerOf(order).name,
                brokerOf(order)?.name ?? '',
                brokerOf(order)?.shop ?? '',
                ...order.items.map((item) => productById[item.productId].name),
            ].some((text) => text.toLowerCase().includes(needle));
        });
    }, [inDate, filters, search]);

    const more = useMore(results, 15);

    if (selected && orderByNumber[selected]) {
        return (
            <OrderDetail
                order={orderByNumber[selected]}
                onBack={() => onSelect(null)}
                openView={openView}
            />
        );
    }

    const cards: {
        id: 'all' | OrderStatus;
        label: string;
        value: number;
        icon: typeof ShoppingBag;
        tone: string;
    }[] = [
        {
            id: 'all',
            label: 'Total orders',
            value: counts.total,
            icon: ShoppingBag,
            tone: 'bg-brand-light text-brand',
        },
        {
            id: 'new',
            label: 'New',
            value: counts.new,
            icon: Sparkles,
            tone: 'bg-amber-50 text-amber-700',
        },
        {
            id: 'processing',
            label: 'Awaiting processing',
            value: counts.processing,
            icon: ClipboardList,
            tone: 'bg-sky-50 text-sky-700',
        },
        {
            id: 'ready',
            label: 'Ready for dispatch',
            value: counts.ready,
            icon: PackageCheck,
            tone: 'bg-indigo-50 text-indigo-700',
        },
        {
            id: 'in_transit',
            label: 'In transit',
            value: counts.in_transit,
            icon: Truck,
            tone: 'bg-brand-light text-brand',
        },
        {
            id: 'delivered',
            label: 'Delivered',
            value: counts.delivered,
            icon: CheckCircle2,
            tone: 'bg-green-50 text-green-700',
        },
        {
            id: 'cancelled',
            label: 'Cancelled',
            value: counts.cancelled,
            icon: XCircle,
            tone: 'bg-gray-100 text-gray-700',
        },
        {
            id: 'attention',
            label: 'Needs attention',
            value: counts.attention,
            icon: AlertTriangle,
            tone: 'bg-red-50 text-red-700',
        },
    ];

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {cards.map((entry) => (
                    <Metric
                        key={entry.id}
                        icon={entry.icon}
                        tone={entry.tone}
                        label={entry.label}
                        value={entry.value}
                        onClick={() =>
                            set(
                                'status',
                                filters.status === entry.id ? 'all' : entry.id,
                            )
                        }
                    >
                        {filters.status === entry.id && entry.id !== 'all' && (
                            <span className="text-xs font-semibold text-brand">
                                Filtered
                            </span>
                        )}
                    </Metric>
                ))}
            </div>

            <Panel>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <SelectField
                        label="Status"
                        value={filters.status}
                        onChange={(value) =>
                            set('status', value as Filters['status'])
                        }
                        options={[
                            { value: 'all', label: 'All statuses' },
                            { value: 'new', label: 'New' },
                            {
                                value: 'processing',
                                label: 'Awaiting processing',
                            },
                            { value: 'ready', label: 'Ready for dispatch' },
                            { value: 'in_transit', label: 'In transit' },
                            { value: 'delivered', label: 'Delivered' },
                            { value: 'cancelled', label: 'Cancelled' },
                            { value: 'attention', label: 'Needs attention' },
                        ]}
                    />
                    <SelectField
                        label="Date"
                        value={filters.date}
                        onChange={(value) =>
                            set('date', value as Filters['date'])
                        }
                        options={[
                            { value: 'today', label: 'Today' },
                            { value: '7d', label: 'Last 7 days' },
                            { value: '30d', label: 'Last 30 days' },
                            { value: '90d', label: 'Last 90 days' },
                            { value: 'all', label: 'Last 12 months' },
                        ]}
                    />
                    <SelectField
                        label="Payment"
                        value={filters.payment}
                        onChange={(value) => set('payment', value)}
                        options={[
                            { value: 'all', label: 'Any payment' },
                            { value: 'paid', label: 'Paid' },
                            { value: 'pending', label: 'Awaiting payment' },
                            { value: 'failed', label: 'Failed' },
                            { value: 'refunded', label: 'Refunded' },
                        ]}
                    />
                    <SelectField
                        label="Channel"
                        value={filters.channel}
                        onChange={(value) => set('channel', value)}
                        options={[
                            { value: 'all', label: 'All channels' },
                            { value: 'direct', label: 'Direct' },
                            { value: 'broker', label: 'Via a broker' },
                        ]}
                    />
                    <SelectField
                        label="Delivery"
                        value={filters.delivery}
                        onChange={(value) => set('delivery', value)}
                        options={[
                            { value: 'all', label: 'Any delivery' },
                            { value: 'notstarted', label: 'Not started' },
                            { value: 'preparing', label: 'Being prepared' },
                            { value: 'way', label: 'On the way' },
                            { value: 'done', label: 'Delivered' },
                            { value: 'failed', label: 'Failed' },
                        ]}
                    />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                    <SearchField
                        value={search}
                        onChange={setSearch}
                        placeholder="Search order, customer, product or broker"
                        className="sm:max-w-md"
                    />
                    {(filters.status !== 'all' ||
                        filters.payment !== 'all' ||
                        filters.channel !== 'all' ||
                        filters.delivery !== 'all' ||
                        search) && (
                        <button
                            type="button"
                            onClick={() => {
                                setFilters({ ...initial, date: filters.date });
                                setSearch('');
                            }}
                            className="min-h-11 text-sm font-semibold text-brand hover:underline"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </Panel>

            {results.length === 0 ? (
                <EmptyPanel icon={PackageSearch} title="No orders match">
                    Try another date range or clear the filters.
                </EmptyPanel>
            ) : (
                <>
                    <div className="hidden overflow-hidden rounded-2xl border border-line bg-white lg:block">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                <tr>
                                    <th className="px-4 py-3">Order</th>
                                    <th className="px-3 py-3">
                                        Customer and items
                                    </th>
                                    <th className="px-3 py-3 text-right">
                                        Amount
                                    </th>
                                    <th className="px-3 py-3">Payment</th>
                                    <th className="px-3 py-3">Status</th>
                                    <th className="px-3 py-3">Channel</th>
                                    <th className="px-3 py-3">Delivery</th>
                                    <th className="px-4 py-3">
                                        <span className="sr-only">Actions</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {more.visible.map((order) => (
                                    <tr
                                        key={order.number}
                                        className="hover:bg-page/50"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onSelect(order.number)
                                                    }
                                                    className="font-semibold whitespace-nowrap text-brand hover:underline"
                                                >
                                                    {order.number}
                                                </button>
                                                <CopyButton
                                                    text={order.number}
                                                    label="Copy order number"
                                                    iconOnly
                                                />
                                            </div>
                                            <p className="text-xs text-muted-ink">
                                                {dateTime.format(
                                                    createdOf(order),
                                                )}
                                            </p>
                                        </td>
                                        <td className="max-w-[17rem] px-3 py-3">
                                            <p className="font-medium">
                                                {customerOf(order).name}
                                            </p>
                                            <p className="truncate text-xs text-muted-ink">
                                                {summaryOf(order)} ·{' '}
                                                {figures(order).units}{' '}
                                                {figures(order).units === 1
                                                    ? 'item'
                                                    : 'items'}
                                            </p>
                                        </td>
                                        <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                                            {money(totalOf(order))}
                                        </td>
                                        <td className="px-3 py-3">
                                            <PaymentBadge
                                                status={order.payment}
                                            />
                                        </td>
                                        <td className="px-3 py-3">
                                            <StatusBadge
                                                status={order.status}
                                            />
                                        </td>
                                        <td className="px-3 py-3">
                                            <ChannelBadge order={order} />
                                        </td>
                                        <td className="px-3 py-3">
                                            <DeliveryBadge order={order} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onSelect(order.number)
                                                }
                                                className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-light"
                                            >
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <ul className="space-y-3 lg:hidden">
                        {more.visible.map((order) => (
                            <li
                                key={order.number}
                                className="rounded-2xl border border-line bg-white p-4"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onSelect(order.number)
                                                }
                                                className="min-h-8 text-left text-sm font-bold break-all text-brand"
                                            >
                                                {order.number}
                                            </button>
                                            <CopyButton
                                                text={order.number}
                                                label="Copy order number"
                                                iconOnly
                                            />
                                        </div>
                                        <p className="text-xs text-muted-ink">
                                            {dateTime.format(createdOf(order))}
                                        </p>
                                    </div>
                                    <p className="shrink-0 font-bold">
                                        {money(totalOf(order))}
                                    </p>
                                </div>
                                <p className="mt-2 text-sm font-medium">
                                    {customerOf(order).name}
                                </p>
                                <p className="text-sm text-muted-ink">
                                    {summaryOf(order)}
                                </p>
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    <StatusBadge status={order.status} />
                                    <PaymentBadge status={order.payment} />
                                    <ChannelBadge order={order} />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onSelect(order.number)}
                                    className="mt-2 flex min-h-11 w-full items-center justify-center rounded-lg border border-line text-sm font-semibold text-brand"
                                >
                                    View order
                                </button>
                            </li>
                        ))}
                    </ul>
                    <MoreButton more={more} />
                </>
            )}
            <p className="flex items-center gap-1.5 text-xs text-muted-ink">
                <Search aria-hidden="true" className="h-3.5 w-3.5" />
                Amounts show what the customer paid. Open an order to see your
                own share.
            </p>
        </div>
    );
}
