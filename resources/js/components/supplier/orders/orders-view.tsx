import { router } from '@inertiajs/react';
import {
    Banknote,
    MapPin,
    Navigation,
    PackageCheck,
    Undo2,
} from 'lucide-react';
import { useState } from 'react';
import DeliveryDestination from '@/components/delivery-destination';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { Destination } from '@/components/delivery-destination';
import {
    Badge,
    Chips,
    formatDate,
    paymentTone,
    Table,
} from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import { buttonClass, EmptyState, label, money } from '@/lib/shop';

export type Order = {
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

export const orderFilters = [
    { value: 'all', label: 'All' },
    { value: 'todo', label: 'To do' },
    { value: 'unpaid', label: 'Waiting for payment' },
    { value: 'cash', label: 'Cash to collect' },
    { value: 'shipped', label: 'On the way' },
    { value: 'delivered', label: 'Delivered' },
] as const;
export type OrderFilter = (typeof orderFilters)[number]['value'];

/** The one step a seller may take next, if any. */
export const nextStep = (order: Order): [string, string] | null => {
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
export const orderState = (order: Order): [string, Tone] => {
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

/** How the order is paid, and whether the money has come in. */
const paymentOf = (
    order: Order,
): { method: string; state: string; tone: Tone } => {
    const cash = order.paymentMethod === 'cod';
    const done = order.paymentStatus === 'successful';

    return {
        method: cash ? 'Cash on delivery' : 'Paid online',
        state: done
            ? 'Paid'
            : cash
              ? 'Pay on delivery'
              : label(order.paymentStatus),
        tone: done
            ? 'green'
            : cash
              ? 'amber'
              : paymentTone(order.paymentStatus),
    };
};

/** Things the shop must know about this order, only when they apply. */
const notesOf = (order: Order): string[] => [
    ...(order.cashDue !== null
        ? [
              order.status === 'shipped'
                  ? `Collect ${money(order.cashDue)} cash, then record it.`
                  : `Collect ${money(order.cashDue)} cash on delivery.`,
          ]
        : []),
    ...(order.stockReturn === 'awaiting_return'
        ? ['Cancelled after dispatch. Confirm the parcel is back to restock.']
        : []),
];

type Handlers = {
    busy: boolean;
    onShip: (order: Order) => void;
    onAdvance: (order: Order, status: string) => void;
};

/** The buttons an order offers, only the ones that apply. The main step comes first. */
function Actions({
    order,
    busy,
    onShip,
    onAdvance,
    full = false,
}: Handlers & { order: Order; full?: boolean }) {
    const step = nextStep(order);
    const size = `${full ? 'flex-1' : ''} min-h-11 whitespace-nowrap py-2 sm:min-h-10`;
    const secondary = `${full ? 'flex-1' : ''} inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-ink hover:bg-gray-50 sm:min-h-10`;

    return (
        <div className={`flex flex-wrap gap-2 ${full ? '' : 'md:justify-end'}`}>
            {step && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                        step[0] === 'shipped'
                            ? onShip(order)
                            : onAdvance(order, step[0])
                    }
                    className={`${buttonClass} ${size} inline-flex items-center justify-center gap-1.5`}
                >
                    <PackageCheck aria-hidden="true" className="h-4 w-4" />
                    {step[1]}
                </button>
            )}
            {order.canRecordCash && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                        router.post(
                            `/seller/orders/${order.id}/cash-collected`,
                            {},
                            { preserveScroll: true },
                        )
                    }
                    className={`${buttonClass} ${size} inline-flex items-center justify-center gap-1.5`}
                >
                    <Banknote aria-hidden="true" className="h-4 w-4" />
                    Record cash
                </button>
            )}
            {order.canConfirmReturn && (
                <button
                    type="button"
                    disabled={busy}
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
                    className={`${buttonClass} ${size} inline-flex items-center justify-center gap-1.5`}
                >
                    <Undo2 aria-hidden="true" className="h-4 w-4" />
                    Parcel is back
                </button>
            )}
            {order.canCancel && (
                <button
                    type="button"
                    disabled={busy}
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
                    className={secondary}
                >
                    Cancel
                </button>
            )}
        </div>
    );
}

/** The delivery address, and the pin the customer left, opened only when wanted. */
function Delivery({ order }: { order: Order }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="min-w-0">
            <p className="flex items-start gap-1.5 text-sm">
                <MapPin
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted-ink"
                />
                <span className="line-clamp-3 break-words">
                    {order.delivery || 'No delivery details given'}
                </span>
            </p>
            {order.destination && (
                <>
                    <button
                        type="button"
                        onClick={() => setOpen(true)}
                        className="mt-1 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                        <Navigation
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                        />
                        {order.destination.kind === 'gps'
                            ? 'Pinned location'
                            : 'Directions'}
                    </button>
                    {/* A small window, so the table stays exactly as it is. */}
                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogContent className="rounded-2xl bg-white sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>Delivery location</DialogTitle>
                                <DialogDescription>
                                    Order {order.orderNumber} for{' '}
                                    {order.buyerName}
                                </DialogDescription>
                            </DialogHeader>
                            <p className="text-sm break-words">
                                {order.delivery || 'No delivery details given'}
                            </p>
                            <DeliveryDestination
                                destination={order.destination}
                            />
                        </DialogContent>
                    </Dialog>
                </>
            )}
        </div>
    );
}

function Notes({ order }: { order: Order }) {
    const notes = notesOf(order);

    return notes.length === 0 ? null : (
        <ul className="mt-1.5 space-y-1">
            {notes.map((note) => (
                <li
                    key={note}
                    className="text-xs leading-snug font-medium text-amber-700"
                >
                    {note}
                </li>
            ))}
        </ul>
    );
}

/**
 * The shop's orders as a table: one row an order on a wide screen, one compact card an order on a phone. Filters sit
 * above it as chips with their counts, and the orders arrive twenty at a time.
 */
export default function OrdersView({
    orders,
    counts,
    filter,
    onFilter,
    loading,
    error,
    hasMore,
    onMore,
    busy,
    onShip,
    onAdvance,
}: Handlers & {
    orders: Order[];
    counts: Record<string, number>;
    filter: OrderFilter;
    onFilter: (filter: OrderFilter) => void;
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    onMore: () => void;
}) {
    const handlers = { busy, onShip, onAdvance };
    const total = counts[filter] ?? orders.length;

    const rows = orders.map((order) => {
        const [state, tone] = orderState(order);
        const payment = paymentOf(order);

        return [
            <div key="order" className="whitespace-nowrap">
                <p className="font-semibold">{order.orderNumber}</p>
                <p className="text-xs text-muted-ink">
                    {formatDate(order.createdAt)}
                </p>
            </div>,
            <div key="product" className="max-w-60 min-w-40">
                <p className="font-medium">
                    {order.productName}
                    {order.variantLabel && (
                        <span className="font-normal text-muted-ink">
                            {' '}
                            ({order.variantLabel})
                        </span>
                    )}
                    <span className="font-normal text-muted-ink">
                        {' '}
                        × {order.quantity}
                    </span>
                </p>
                <p className="mt-0.5 text-xs text-muted-ink">
                    {order.buyerName}
                    {order.brokerName && ` via ${order.brokerName}`}
                </p>
            </div>,
            <div key="delivery" className="max-w-60 min-w-40">
                <Delivery order={order} />
            </div>,
            <div key="earn" className="space-y-1 whitespace-nowrap">
                <p className="font-bold">{money(order.sellerNetAmount)}</p>
                <p className="text-xs text-muted-ink">{payment.method}</p>
                <Badge tone={payment.tone}>{payment.state}</Badge>
            </div>,
            <div key="status" className="max-w-48 min-w-32">
                <Badge tone={tone}>{state}</Badge>
                <Notes order={order} />
            </div>,
            <Actions key="actions" order={order} {...handlers} />,
        ];
    });

    const phone = orders.map((order) => {
        const [state, tone] = orderState(order);
        const payment = paymentOf(order);

        return (
            <div key={order.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="font-semibold">{order.orderNumber}</p>
                        <p className="text-xs text-muted-ink">
                            {formatDate(order.createdAt)}
                        </p>
                    </div>
                    <Badge tone={tone}>{state}</Badge>
                </div>

                <div>
                    <p className="font-medium">
                        {order.productName}
                        {order.variantLabel && (
                            <span className="font-normal text-muted-ink">
                                {' '}
                                ({order.variantLabel})
                            </span>
                        )}
                        <span className="font-normal text-muted-ink">
                            {' '}
                            × {order.quantity}
                        </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-ink">
                        {order.buyerName}
                        {order.brokerName && ` via ${order.brokerName}`}
                    </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-page/70 p-3">
                    <div>
                        <dt className="text-[11px] tracking-wide text-muted-ink uppercase">
                            You earn
                        </dt>
                        <dd className="font-bold">
                            {money(order.sellerNetAmount)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-[11px] tracking-wide text-muted-ink uppercase">
                            {payment.method}
                        </dt>
                        <dd>
                            <Badge tone={payment.tone}>{payment.state}</Badge>
                        </dd>
                    </div>
                </dl>

                <Delivery order={order} />
                <Notes order={order} />
                <Actions order={order} {...handlers} full />
            </div>
        );
    });

    return (
        <div className="space-y-4">
            <div className="overflow-x-clip">
                <Chips
                    value={filter}
                    onChange={onFilter}
                    options={orderFilters.map((option) => ({
                        ...option,
                        count: counts[option.value] ?? 0,
                    }))}
                />
            </div>

            {error ? (
                <EmptyState title="Orders could not be loaded">
                    {error}
                </EmptyState>
            ) : orders.length === 0 ? (
                <EmptyState
                    title={
                        loading
                            ? 'Loading orders'
                            : filter === 'all'
                              ? 'No orders yet'
                              : 'Nothing here'
                    }
                >
                    {loading
                        ? 'One moment.'
                        : filter === 'all'
                          ? 'Orders appear here as soon as shoppers buy from you.'
                          : 'No orders match this filter.'}
                </EmptyState>
            ) : (
                <Table
                    head={[
                        'Order',
                        'Product and buyer',
                        'Delivery',
                        'You earn',
                        'Status',
                        'Action',
                    ]}
                    rows={rows}
                    phone={phone}
                    dense
                />
            )}

            {orders.length > 0 && (
                <div className="flex flex-col items-center gap-2">
                    <p className="text-xs text-muted-ink">
                        Showing {orders.length} of {total}
                    </p>
                    {hasMore && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={onMore}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-page sm:w-auto"
                        >
                            {loading ? 'Loading…' : 'Show more orders'}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
