import {
    Check,
    Circle,
    CircleAlert,
    Clock,
    CreditCard,
    Package,
    ReceiptText,
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    ChevronLeft,
    ChevronRight,
    Search,
    Truck,
    Wallet,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { productPhoto } from '@/components/broker/catalogue';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import {
    brokerCard,
    DemoNotice,
    fieldClass,
    Panel,
    PhotoThumb,
    SearchField,
    SummaryCard,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogClose,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Badge,
    formatDate,
    orderTone,
    paymentTone,
    SalesChart,
} from '@/components/workspace/ui';
import { support } from '@/data/footer-content';
import { exampleShop } from '@/components/broker/demo';
import {
    earningsByCurrency,
    formatBrokerMoney as money,
    parseDecimal,
} from '@/lib/broker';
import { EmptyState } from '@/lib/shop';
import type { BrokerOrderItem } from '@/types/broker';
import { sampleBrokerOrders } from '@/data/sampleBrokerOrders';
import type { SampleBrokerOrder } from '@/data/sampleBrokerOrders';

export const orderLabels: Record<BrokerOrderItem['status'], string> = {
    pending_payment: 'Waiting for payment',
    processing: 'Being prepared',
    shipped: 'On the way',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    disputed: 'Disputed',
    needs_attention: 'Needs attention',
};

const paymentLabel = (order: BrokerOrderItem) =>
    order.paymentStatus === 'successful'
        ? 'Paid'
        : order.paymentStatus === 'failed'
          ? 'Payment failed'
          : 'Payment pending';
export const orderNeedsAttention = (order: BrokerOrderItem) =>
    order.status === 'needs_attention' ||
    order.status === 'disputed' ||
    order.paymentStatus === 'failed';

function orderImage(order: BrokerOrderItem, catalogue: BrokerCatalogue) {
    const matching = catalogue.listings.filter(
        (listing) =>
            listing.sellerName === order.sellerName &&
            listing.productName === order.productName,
    );
    const listing = matching.length === 1 ? matching[0] : undefined;
    const id = order.productId ?? listing?.productId;
    return (
        order.image ??
        listing?.image ??
        (id === undefined ? null : productPhoto(id, catalogue.discoverShops))
    );
}

export function OrderCard({
    order,
    catalogue,
    onOpen,
}: {
    order: BrokerOrderItem;
    catalogue: BrokerCatalogue;
    onOpen: () => void;
}) {
    return (
        <article className={`${brokerCard} space-y-3`}>
            <div className="flex items-start gap-3">
                <PhotoThumb
                    src={orderImage(order, catalogue)}
                    className="size-14"
                />
                <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-600">
                        {order.orderNumber} · {formatDate(order.createdAt)}
                    </p>
                    <h3 className="mt-1 font-bold break-words">
                        {order.productName}
                    </h3>
                    <p className="text-sm text-slate-600">
                        {order.quantity}{' '}
                        {order.quantity === 1 ? 'item' : 'items'} ·{' '}
                        {order.sellerName}
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                <Badge tone={orderTone(order.status)}>
                    {orderLabels[order.status]}
                </Badge>
                <Badge tone={paymentTone(order.paymentStatus)}>
                    {paymentLabel(order)}
                </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-sm">
                <div>
                    <dt className="text-slate-600">Order total</dt>
                    <dd className="font-semibold">
                        {money(order.grossAmount, order.currency)}
                    </dd>
                </div>
                <div>
                    <dt className="text-slate-600">
                        {order.paymentStatus === 'successful'
                            ? 'Gross earnings'
                            : 'Estimated gross earnings'}
                    </dt>
                    <dd className="font-semibold text-sky-900">
                        {money(order.brokerEarningAmount, order.currency)}
                    </dd>
                </div>
            </dl>
            <Button variant="outline" className="min-h-11" onClick={onOpen}>
                View order
            </Button>
        </article>
    );
}

function OrderAmounts({ order }: { order: BrokerOrderItem }) {
    return (
        <dl className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-950">
            <div className="flex justify-between gap-3">
                <dt>
                    {order.paymentStatus === 'successful'
                        ? 'Customer paid'
                        : 'Customer order total'}
                </dt>
                <dd className="font-semibold">
                    {money(order.grossAmount, order.currency)}
                </dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>
                    Your{' '}
                    {order.paymentStatus === 'successful' ? '' : 'estimated '}
                    gross earnings
                </dt>
                <dd className="font-semibold">
                    {money(order.brokerEarningAmount, order.currency)}
                </dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>Supplier entitlement</dt>
                <dd>Not available</dd>
            </div>
            <div className="flex justify-between gap-3">
                <dt>Deductions and net earnings</dt>
                <dd>Not available</dd>
            </div>
            <p className="text-xs">
                These amounts do not show what can be withdrawn.
            </p>
        </dl>
    );
}

export function OrderDetails({
    order,
    catalogue,
    onClose,
}: {
    order: BrokerOrderItem;
    catalogue: BrokerCatalogue;
    onClose: () => void;
}) {
    const paid = order.paymentStatus === 'successful';
    const preparing = ['processing', 'shipped', 'delivered'].includes(
        order.status,
    );
    const timeline = [
        {
            label: 'Order received',
            done: true,
            detail: formatDate(order.createdAt),
        },
        { label: 'Customer paid', done: paid, detail: paymentLabel(order) },
        { label: 'Supplier preparing order', done: preparing },
        {
            label: 'Order on the way',
            done: ['shipped', 'delivered'].includes(order.status),
        },
        { label: 'Order delivered', done: order.status === 'delivered' },
        {
            label: 'Earnings available for withdrawal',
            done: false,
            detail: 'Withdrawals are paused',
        },
    ];

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Order {order.orderNumber}</DialogTitle>
                    <DialogDescription>
                        {formatDate(order.createdAt)} ·{' '}
                        {orderLabels[order.status]}
                    </DialogDescription>
                </DialogHeader>
                <div className="flex items-start gap-3">
                    <PhotoThumb
                        src={orderImage(order, catalogue)}
                        className="size-16"
                    />
                    <div>
                        <h3 className="font-bold">{order.productName}</h3>
                        <p className="text-sm text-slate-600">
                            Quantity {order.quantity} · Customer{' '}
                            {order.buyerName}
                        </p>
                        <p className="mt-1 text-sm">
                            Fulfilled by <strong>{order.sellerName}</strong>
                        </p>
                    </div>
                </div>
                <ol
                    className="space-y-3 rounded-xl border border-line p-3"
                    aria-label="Order timeline"
                >
                    {timeline.map((step) => (
                        <li key={step.label} className="flex gap-2 text-sm">
                            {step.done ? (
                                <Check
                                    aria-hidden="true"
                                    className="size-5 text-green-700"
                                />
                            ) : (
                                <Circle
                                    aria-hidden="true"
                                    className="size-5 text-slate-400"
                                />
                            )}
                            <div>
                                <span
                                    className={
                                        step.done
                                            ? 'font-semibold'
                                            : 'text-slate-600'
                                    }
                                >
                                    {step.label}
                                </span>
                                {step.detail && (
                                    <p className="text-xs text-slate-600">
                                        {step.detail}
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
                <OrderAmounts order={order} />
                <p className="text-sm text-slate-600">
                    The supplier manages delivery. For help with a delay,
                    cancellation, return or refund, contact support with this
                    order number.
                </p>
                <Button asChild variant="outline" className="min-h-11">
                    <a href={support(`Help with order ${order.orderNumber}`)}>
                        Contact support about this order
                    </a>
                </Button>
            </DialogContent>
        </Dialog>
    );
}

type SampleOrderStatus = SampleBrokerOrder['status'];
type SampleSort = 'date' | 'amount';
const sampleOrderColumns =
    'grid grid-cols-[minmax(9rem,auto)_minmax(9rem,auto)_minmax(15rem,1fr)_8.5rem_9rem_7rem_9rem]';

const sampleStatuses: {
    status: SampleOrderStatus;
    label: string;
    cardLabel: string;
    icon: typeof Clock;
    badge: string;
}[] = [
    {
        status: 'new',
        label: 'New',
        cardLabel: 'New orders',
        icon: Clock,
        badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    },
    {
        status: 'preparing',
        label: 'Being prepared',
        cardLabel: 'Being prepared',
        icon: Package,
        badge: 'bg-blue-50 text-blue-800 ring-blue-600/20',
    },
    {
        status: 'on_the_way',
        label: 'On the way',
        cardLabel: 'On the way',
        icon: Truck,
        badge: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
    },
    {
        status: 'delivered',
        label: 'Delivered',
        cardLabel: 'Delivered',
        icon: Check,
        badge: 'bg-green-50 text-green-800 ring-green-600/20',
    },
    {
        status: 'needs_attention',
        label: 'Needs attention',
        cardLabel: 'Needs attention',
        icon: CircleAlert,
        badge: 'bg-red-50 text-red-800 ring-red-600/20',
    },
];

const sampleStatus = (status: SampleOrderStatus) =>
    sampleStatuses.find((item) => item.status === status)!;

const sampleMoney = (amount: number) => money(amount, 'UGX');

function SampleStatusBadge({ status }: { status: SampleOrderStatus }) {
    const meta = sampleStatus(status);
    return (
        <span
            className={`inline-flex min-h-6 items-center rounded-full px-2 py-0.5 text-xs leading-tight font-semibold whitespace-nowrap ring-1 ring-inset ${meta.badge}`}
        >
            {meta.label}
        </span>
    );
}

function SampleProductImage({
    image,
    product,
    className,
}: {
    image?: string;
    product: string;
    className: string;
}) {
    const [failed, setFailed] = useState(false);

    if (!image || failed) {
        return (
            <span
                aria-hidden="true"
                className={`grid shrink-0 place-items-center rounded-[10px] border border-slate-200 bg-slate-100 text-slate-400 ${className}`}
            >
                <Package className="size-5" />
            </span>
        );
    }

    return (
        <img
            src={image}
            alt={product}
            loading="lazy"
            onError={() => setFailed(true)}
            className={`shrink-0 rounded-[10px] border border-slate-200 bg-slate-100 object-cover ${className}`}
        />
    );
}

function SampleOrderDetails({
    order,
    onClose,
}: {
    order: SampleBrokerOrder | null;
    onClose: () => void;
}) {
    return (
        <Dialog
            open={Boolean(order)}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="!fixed !inset-x-0 !top-auto !right-0 !bottom-0 !left-0 !max-h-[85dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 overflow-y-auto rounded-t-2xl border-x-0 border-b-0 p-5 md:!inset-y-0 md:!top-0 md:!right-0 md:!left-auto md:!h-dvh md:!max-h-none md:!w-[28rem] md:!rounded-none md:!border-y-0 md:!border-r-0 md:!border-l md:!p-6">
                {order && (
                    <>
                        <DialogHeader className="pr-10 text-left">
                            <div className="flex flex-wrap items-center gap-2">
                                <DialogTitle className="font-mono text-sm sm:text-base">
                                    {order.id}
                                </DialogTitle>
                                <SampleStatusBadge status={order.status} />
                            </div>
                            <DialogDescription>
                                Sample order details for design review.
                            </DialogDescription>
                        </DialogHeader>
                        <SampleProductImage
                            image={order.image}
                            product={order.product}
                            className="size-24"
                        />
                        <dl className="divide-y divide-line rounded-xl border border-line px-3">
                            {[
                                ['Customer', order.customer],
                                ['Product', order.product],
                                ['Supplier', order.supplier],
                                ['Amount', sampleMoney(order.amount)],
                                [
                                    'My commission',
                                    sampleMoney(order.commission),
                                ],
                                ['Date', order.date],
                            ].map(([label, value]) => (
                                <div
                                    key={label}
                                    className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-3 text-sm"
                                >
                                    <dt className="text-slate-600">{label}</dt>
                                    <dd
                                        className={`min-w-0 text-right font-medium ${label === 'My commission' ? 'text-emerald-700' : ''}`}
                                    >
                                        {value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        {order.attentionReason && (
                            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                                {order.attentionReason}
                            </p>
                        )}
                        <DialogClose asChild>
                            <Button
                                variant="outline"
                                className="min-h-11 w-full"
                            >
                                Close order details
                            </Button>
                        </DialogClose>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

export function OrdersView() {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<SampleOrderStatus | null>(null);
    const [sort, setSort] = useState<SampleSort>('date');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [page, setPage] = useState(1);
    const [selectedOrder, setSelectedOrder] =
        useState<SampleBrokerOrder | null>(null);
    const [showSampleNotice, setShowSampleNotice] = useState(true);
    const pageSize = 10;

    useEffect(() => {
        setShowSampleNotice(
            window.sessionStorage.getItem(
                'aire.broker.orders.sample-notice',
            ) !== 'dismissed',
        );
    }, []);

    const activeFilters = Boolean(query.trim() || status);
    const filtered = sampleBrokerOrders
        .filter((order) => !status || order.status === status)
        .filter((order) => {
            const needle = query.trim().toLocaleLowerCase();
            return (
                !needle ||
                [order.id, order.customer, order.product, order.supplier].some(
                    (value) => value.toLocaleLowerCase().includes(needle),
                )
            );
        })
        .sort((a, b) => {
            const comparison =
                sort === 'date'
                    ? a.sortDate.localeCompare(b.sortDate)
                    : a.amount - b.amount;
            return sortDirection === 'asc' ? comparison : -comparison;
        });
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, pageCount);
    const startIndex = (currentPage - 1) * pageSize;
    const visible = filtered.slice(startIndex, startIndex + pageSize);
    const startLabel = filtered.length ? startIndex + 1 : 0;
    const endLabel = Math.min(startIndex + pageSize, filtered.length);

    function clearFilters() {
        setQuery('');
        setStatus(null);
        setPage(1);
    }

    function changeSort(next: SampleSort) {
        if (sort === next)
            setSortDirection((current) =>
                current === 'desc' ? 'asc' : 'desc',
            );
        else {
            setSort(next);
            setSortDirection('desc');
        }
    }

    function sortButton(
        label: string,
        key: SampleSort,
        align: 'left' | 'right' = 'left',
    ) {
        const Icon =
            sort === key
                ? sortDirection === 'asc'
                    ? ArrowUp
                    : ArrowDown
                : ArrowUpDown;
        return (
            <button
                type="button"
                onClick={() => changeSort(key)}
                className={`flex w-full items-center gap-1 rounded-sm font-semibold hover:text-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${align === 'right' ? 'justify-end' : 'justify-start'}`}
            >
                {label}
                <Icon aria-hidden="true" className="size-3.5" />
            </button>
        );
    }

    return (
        <div className="space-y-4 md:space-y-5">
            {showSampleNotice && (
                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950">
                    <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-900">
                        Sample
                    </span>
                    <p
                        title="Sample data. Everything marked Sample is made-up example data for design review."
                        className="min-w-0 flex-1 truncate whitespace-nowrap"
                    >
                        <span aria-hidden="true" className="hidden sm:inline">
                            Sample data. Everything marked Sample is made-up
                            example data for design review.
                        </span>
                        <span aria-hidden="true" className="sm:hidden">
                            Made-up design review data.
                        </span>
                        <span className="sr-only">
                            Sample data. Everything marked Sample is made-up
                            example data for design review.
                        </span>
                    </p>
                    <button
                        type="button"
                        aria-label="Dismiss sample data notice"
                        onClick={() => {
                            setShowSampleNotice(false);
                            window.sessionStorage.setItem(
                                'aire.broker.orders.sample-notice',
                                'dismissed',
                            );
                        }}
                        className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </div>
            )}

            <div className="-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-1 md:mx-0 md:snap-none md:overflow-visible md:px-0 md:pb-0">
                <div className="flex w-max gap-2 md:grid md:w-auto md:grid-cols-5 md:gap-3">
                    {sampleStatuses.map(
                        ({ status: itemStatus, cardLabel, icon: Icon }) => {
                            const selected = status === itemStatus;
                            const count = sampleBrokerOrders.filter(
                                (order) => order.status === itemStatus,
                            ).length;
                            return (
                                <button
                                    key={itemStatus}
                                    type="button"
                                    role="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                        setStatus(selected ? null : itemStatus);
                                        setPage(1);
                                    }}
                                    className={`flex w-[132px] snap-start flex-col rounded-xl border bg-white p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 md:w-auto ${selected ? 'border-sky-400 bg-sky-50 ring-1 ring-sky-100' : 'border-line hover:border-sky-200 hover:bg-slate-50'}`}
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-800">
                                            <Icon
                                                aria-hidden="true"
                                                className="size-3.5"
                                            />
                                        </span>
                                        <span className="truncate text-xs leading-tight font-medium text-slate-600">
                                            {cardLabel}
                                        </span>
                                    </span>
                                    <span className="mt-1 block text-2xl leading-none font-semibold text-slate-950 tabular-nums">
                                        {count}
                                    </span>
                                </button>
                            );
                        },
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-2 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                    <SearchField
                        label="Search order number, product or supplier"
                        value={query}
                        onChange={(value) => {
                            setQuery(value);
                            setPage(1);
                        }}
                    />
                </div>
                <select
                    aria-label="Order status"
                    value={status ?? ''}
                    className={`${fieldClass} md:w-[180px] md:shrink-0`}
                    onChange={(event) => {
                        setStatus(
                            (event.target.value ||
                                null) as SampleOrderStatus | null,
                        );
                        setPage(1);
                    }}
                >
                    <option value="">All orders</option>
                    {sampleStatuses.map((item) => (
                        <option key={item.status} value={item.status}>
                            {item.label}
                        </option>
                    ))}
                </select>
                {activeFilters && (
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="min-h-10 self-start px-1 text-sm font-semibold text-sky-800 underline-offset-2 hover:underline md:shrink-0 md:self-center"
                    >
                        Clear filters
                    </button>
                )}
            </div>

            {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-7 text-center">
                    {sampleBrokerOrders.length === 0 ? (
                        <>
                            <ReceiptText
                                aria-hidden="true"
                                className="size-5 text-slate-500"
                            />
                            <p className="text-sm text-slate-600">
                                No orders yet. Orders made through your broker
                                offers appear here.
                            </p>
                        </>
                    ) : (
                        <>
                            <Search
                                aria-hidden="true"
                                className="size-5 text-slate-500"
                            />
                            <p className="text-sm text-slate-600">
                                No orders match your filters
                            </p>
                            <Button
                                variant="outline"
                                className="min-h-10"
                                onClick={clearFilters}
                            >
                                Clear filters
                            </Button>
                        </>
                    )}
                </div>
            ) : (
                <>
                    <div className="hidden overflow-hidden rounded-2xl border border-line bg-white md:block">
                        <div className="overflow-x-auto">
                            <div
                                role="table"
                                aria-label="Broker orders"
                                className="w-full min-w-[1064px] text-left text-xs"
                            >
                                <div
                                    role="rowgroup"
                                    className="sticky top-0 z-10 border-b border-line bg-slate-50 text-slate-600"
                                >
                                    <div
                                        role="row"
                                        className={`${sampleOrderColumns} h-11 items-center`}
                                    >
                                        <div
                                            role="columnheader"
                                            className="px-3 py-2"
                                        >
                                            Order
                                        </div>
                                        <div
                                            role="columnheader"
                                            className="px-3 py-2"
                                        >
                                            Customer
                                        </div>
                                        <div
                                            role="columnheader"
                                            className="px-3 py-2"
                                        >
                                            Product
                                        </div>
                                        <div
                                            role="columnheader"
                                            aria-sort={
                                                sort === 'amount'
                                                    ? sortDirection === 'asc'
                                                        ? 'ascending'
                                                        : 'descending'
                                                    : 'none'
                                            }
                                            className="px-3 py-2 text-right"
                                        >
                                            {sortButton(
                                                'Amount',
                                                'amount',
                                                'right',
                                            )}
                                        </div>
                                        <div
                                            role="columnheader"
                                            className="px-3 py-2 text-right"
                                        >
                                            My commission
                                        </div>
                                        <div
                                            role="columnheader"
                                            aria-sort={
                                                sort === 'date'
                                                    ? sortDirection === 'asc'
                                                        ? 'ascending'
                                                        : 'descending'
                                                    : 'none'
                                            }
                                            className="px-3 py-2"
                                        >
                                            {sortButton('Date', 'date')}
                                        </div>
                                        <div
                                            role="columnheader"
                                            className="px-3 py-2"
                                        >
                                            Status
                                        </div>
                                    </div>
                                </div>
                                <div
                                    role="rowgroup"
                                    className="divide-y divide-line"
                                >
                                    {visible.map((order) => (
                                        <div
                                            key={order.id}
                                            role="row"
                                            tabIndex={0}
                                            aria-label={`Open order ${order.id}`}
                                            onClick={() =>
                                                setSelectedOrder(order)
                                            }
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key === 'Enter' ||
                                                    event.key === ' '
                                                ) {
                                                    event.preventDefault();
                                                    setSelectedOrder(order);
                                                }
                                            }}
                                            className={`${sampleOrderColumns} focus-visible:outline-inset h-16 cursor-pointer items-center hover:bg-sky-50/60 focus-visible:bg-sky-50 focus-visible:outline-2 focus-visible:outline-sky-600`}
                                        >
                                            <div
                                                role="cell"
                                                className="px-3 py-2 font-mono text-[11px] whitespace-nowrap"
                                            >
                                                {order.id}
                                            </div>
                                            <div
                                                role="cell"
                                                className="px-3 py-2 whitespace-nowrap"
                                            >
                                                {order.customer}
                                            </div>
                                            <div
                                                role="cell"
                                                className="min-w-0 px-3 py-2"
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <SampleProductImage
                                                        image={order.image}
                                                        product={order.product}
                                                        className="size-11"
                                                    />
                                                    <span className="min-w-0 flex-1">
                                                        <span
                                                            className="block truncate text-sm font-medium text-slate-900"
                                                            title={
                                                                order.product
                                                            }
                                                        >
                                                            {order.product}
                                                        </span>
                                                        <span className="block truncate text-xs text-slate-500">
                                                            {order.supplier} ·
                                                            Qty 1
                                                        </span>
                                                    </span>
                                                </div>
                                            </div>
                                            <div
                                                role="cell"
                                                className="px-3 py-2 text-right font-medium whitespace-nowrap tabular-nums"
                                            >
                                                {sampleMoney(order.amount)}
                                            </div>
                                            <div
                                                role="cell"
                                                className="px-3 py-2 text-right font-semibold whitespace-nowrap text-emerald-700 tabular-nums"
                                            >
                                                {sampleMoney(order.commission)}
                                            </div>
                                            <div
                                                role="cell"
                                                className="px-3 py-2 whitespace-nowrap text-slate-500"
                                            >
                                                {order.date}
                                            </div>
                                            <div
                                                role="cell"
                                                className="px-3 py-1"
                                            >
                                                <SampleStatusBadge
                                                    status={order.status}
                                                />
                                                {order.attentionReason && (
                                                    <p
                                                        className="mt-0.5 max-w-48 truncate text-[11px] leading-tight text-slate-500"
                                                        title={
                                                            order.attentionReason
                                                        }
                                                    >
                                                        {order.attentionReason}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <ul className="space-y-2 md:hidden">
                        {visible.map((order) => (
                            <li key={order.id}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedOrder(order)}
                                    aria-label={`Open order ${order.id}, ${order.customer}, ${order.product}`}
                                    className="block min-h-24 w-full rounded-xl border border-line bg-white p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                                >
                                    <span className="flex min-w-0 items-center justify-between gap-2">
                                        <span className="truncate font-mono text-xs">
                                            {order.id}
                                        </span>
                                        <SampleStatusBadge
                                            status={order.status}
                                        />
                                    </span>
                                    <span className="mt-1.5 flex min-w-0 items-center gap-2.5">
                                        <SampleProductImage
                                            image={order.image}
                                            product={order.product}
                                            className="size-14"
                                        />
                                        <span className="flex min-h-14 min-w-0 flex-1 flex-col justify-between">
                                            <span
                                                className="block truncate text-sm font-semibold"
                                                title={order.product}
                                            >
                                                {order.product}
                                            </span>
                                            <span className="block truncate text-xs text-slate-500">
                                                {order.customer} ·{' '}
                                                {order.supplier}
                                            </span>
                                            <span className="flex min-w-0 items-center justify-between gap-2 text-xs">
                                                <span className="shrink-0 font-semibold tabular-nums">
                                                    {sampleMoney(order.amount)}
                                                </span>
                                                <span className="min-w-0 text-right">
                                                    <span className="block truncate font-medium text-emerald-700 tabular-nums">
                                                        +{' '}
                                                        {sampleMoney(
                                                            order.commission,
                                                        )}
                                                    </span>
                                                    <span className="block truncate text-[10px] leading-tight text-slate-500">
                                                        {order.date}
                                                    </span>
                                                </span>
                                            </span>
                                        </span>
                                    </span>
                                    {order.attentionReason && (
                                        <span
                                            className="mt-1 block truncate text-[11px] leading-tight text-red-800"
                                            title={order.attentionReason}
                                        >
                                            {order.attentionReason}
                                        </span>
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2">
                        <p className="text-xs text-slate-600">
                            Showing {startLabel}-{endLabel} of {filtered.length}
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={currentPage === 1}
                                onClick={() =>
                                    setPage((value) => Math.max(1, value - 1))
                                }
                                className="flex min-h-9 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <ChevronLeft
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                <span className="hidden min-[380px]:inline">
                                    Previous
                                </span>
                            </button>
                            <span className="text-xs text-slate-600 tabular-nums">
                                {currentPage} / {pageCount}
                            </span>
                            <button
                                type="button"
                                disabled={currentPage >= pageCount}
                                onClick={() =>
                                    setPage((value) =>
                                        Math.min(pageCount, value + 1),
                                    )
                                }
                                className="flex min-h-9 items-center gap-1 rounded-lg border border-line px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <span className="hidden min-[380px]:inline">
                                    Next
                                </span>
                                <ChevronRight
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </button>
                        </div>
                    </div>
                </>
            )}
            <SampleOrderDetails
                order={selectedOrder}
                onClose={() => setSelectedOrder(null)}
            />
        </div>
    );
}

const periods = ['Today', 'This Week', 'This Month', 'Last Month'] as const;
type Period = (typeof periods)[number];
const utcDay = (date: Date) => date.toISOString().slice(0, 10);

const kampalaDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

function dateRange(period: Period) {
    const parts = Object.fromEntries(
        kampalaDate
            .formatToParts(new Date())
            .map(({ type, value }) => [type, value]),
    );
    const today = new Date(
        `${parts.year}-${parts.month}-${parts.day}T00:00:00Z`,
    );
    const start = new Date(today);
    const end = new Date(today);
    if (period === 'This Week')
        start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    if (period === 'This Month' || period === 'Last Month') start.setUTCDate(1);
    if (period === 'Last Month') {
        start.setUTCMonth(start.getUTCMonth() - 1);
        end.setUTCDate(0);
    }
    return { start, end };
}

function periodOrders(orders: BrokerOrderItem[], period: Period) {
    const { start, end } = dateRange(period);
    const first = utcDay(start);
    const last = utcDay(end);
    return orders.filter(
        (order) =>
            order.createdAt !== null &&
            order.createdAt.slice(0, 10) >= first &&
            order.createdAt.slice(0, 10) <= last,
    );
}

export function EarningsTrend({
    orders,
    period,
    action,
}: {
    orders: BrokerOrderItem[];
    period: Period;
    action?: ReactNode;
}) {
    const { start, end } = dateRange(period);
    const totals = new Map<string, number>();
    for (const order of orders) {
        if (
            order.currency === 'UGX' &&
            order.paymentStatus === 'successful' &&
            order.createdAt
        ) {
            const day = order.createdAt.slice(0, 10);
            totals.set(
                day,
                (totals.get(day) ?? 0) +
                    (parseDecimal(order.brokerEarningAmount) ?? 0),
            );
        }
    }
    const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
    const step = days > 14 ? 7 : 1;
    const trend = [];
    for (let offset = 0; offset < days; offset += step) {
        const first = new Date(start);
        first.setUTCDate(start.getUTCDate() + offset);
        let amount = 0;
        for (let day = offset; day < Math.min(offset + step, days); day++) {
            const current = new Date(start);
            current.setUTCDate(start.getUTCDate() + day);
            amount += totals.get(utcDay(current)) ?? 0;
        }
        trend.push({ date: utcDay(first), amount });
    }
    return (
        <SalesChart
            trend={trend}
            title="Gross earnings from paid orders"
            compact={Boolean(action)}
            action={action}
            note={
                step > 1
                    ? 'By week, using the date each order was placed'
                    : 'By day, using the date each order was placed'
            }
        />
    );
}

export function PeriodSelect({
    value,
    onChange,
    compact = false,
}: {
    value: Period;
    onChange: (value: Period) => void;
    compact?: boolean;
}) {
    return (
        <select
            aria-label="Earnings reporting period"
            className={`${fieldClass} min-h-10 ${compact ? 'w-32 shrink-0 text-xs sm:w-36 sm:text-sm' : 'sm:w-44'}`}
            value={value}
            onChange={(event) => onChange(event.target.value as Period)}
        >
            {periods.map((period) => (
                <option key={period}>{period}</option>
            ))}
        </select>
    );
}

function sumLabel(orders: BrokerOrderItem[], kind: 'paid' | 'pending') {
    return (
        earningsByCurrency(orders)
            .map((total) => money(total[kind], total.currency))
            .join(' · ') || money(0)
    );
}

export function EarningsView({
    orders,
    onOpen,
}: {
    orders: BrokerOrderItem[];
    onOpen: (id: number) => void;
}) {
    const [period, setPeriod] = useState<Period>('This Month');
    const [all, setAll] = useState(true);
    const scoped = all ? orders : periodOrders(orders, period);
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600">
                    See what you earned from sales and what is still waiting for
                    payment.
                </p>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <Button
                        className="min-h-11"
                        aria-pressed={all}
                        variant={all ? 'default' : 'outline'}
                        onClick={() => setAll(true)}
                    >
                        All time
                    </Button>
                    <PeriodSelect
                        value={period}
                        onChange={(value) => {
                            setPeriod(value);
                            setAll(false);
                        }}
                    />
                    {all && (
                        <Button
                            variant="outline"
                            className="min-h-11"
                            onClick={() => setAll(false)}
                        >
                            Use period
                        </Button>
                    )}
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <SummaryCard
                    icon={Wallet}
                    title="Money available"
                    value="Unavailable"
                    hint="A withdrawal balance is not available yet."
                />
                <SummaryCard
                    icon={Clock}
                    title="Money pending"
                    value={sumLabel(scoped, 'pending')}
                    hint="Estimated gross earnings from orders awaiting payment."
                />
                <SummaryCard
                    icon={CreditCard}
                    title="Gross earnings from paid orders"
                    value={sumLabel(scoped, 'paid')}
                    hint="Before any applicable deductions."
                />
                <SummaryCard
                    icon={ReceiptText}
                    title="Money withdrawn"
                    value="Unavailable"
                    hint="No withdrawal history is available here."
                />
            </div>
            <Panel
                title="Withdrawals"
                action={<Badge tone="amber">Coming soon</Badge>}
            >
                <p className="text-sm text-slate-600">
                    Withdrawals are paused. Delivery and payment do not by
                    themselves make an order’s earnings available to withdraw.
                    Payment destinations and payout history will appear when
                    withdrawals are supported.
                </p>
                <Button className="mt-3 min-h-11" disabled>
                    Request withdrawal
                </Button>
            </Panel>
            <Panel title="Earnings history">
                {!scoped.length ? (
                    <EmptyState title="No order earnings for this period" />
                ) : (
                    <div className="space-y-2">
                        {scoped.map((order) => (
                            <details
                                className="rounded-xl border border-line p-3"
                                key={order.id}
                            >
                                <summary className="min-h-11 cursor-pointer">
                                    <strong>{order.productName}</strong>
                                    <span className="ml-2 text-sm text-slate-600">
                                        {order.orderNumber} ·{' '}
                                        {formatDate(order.createdAt)} ·{' '}
                                        {paymentLabel(order)}
                                    </span>
                                </summary>
                                <div className="space-y-3 pt-2">
                                    <OrderAmounts order={order} />
                                    <Button
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={() => onOpen(order.id)}
                                    >
                                        View order
                                    </Button>
                                </div>
                            </details>
                        ))}
                    </div>
                )}
            </Panel>
        </div>
    );
}

export function Performance({
    orders,
    onShare,
    onSuppliers,
}: {
    orders: BrokerOrderItem[];
    onShare: () => void;
    onSuppliers: () => void;
}) {
    const [period, setPeriod] = useState<Period>('This Month');
    const scoped = periodOrders(orders, period);
    const topBy = (field: 'productName' | 'sellerName') => {
        const counts = new Map<string, BrokerOrderItem[]>();
        for (const order of scoped) {
            const bucket = counts.get(order[field]) ?? [];
            bucket.push(order);
            counts.set(order[field], bucket);
        }
        return [...counts]
            .sort((a, b) => b[1].length - a[1].length)
            .slice(0, 4);
    };
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                    Find the products and suppliers that brought you the most
                    orders.
                </p>
                <PeriodSelect value={period} onChange={setPeriod} />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <SummaryCard
                    title="Orders received"
                    icon={ReceiptText}
                    value={String(scoped.length)}
                />
                <SummaryCard
                    icon={Wallet}
                    title="Gross earnings from paid orders"
                    value={sumLabel(scoped, 'paid')}
                />
            </div>
            <EarningsTrend orders={scoped} period={period} />
            <div className="grid gap-3 xl:grid-cols-2">
                {(['productName', 'sellerName'] as const).map((field) => (
                    <Panel
                        key={field}
                        title={
                            field === 'productName'
                                ? 'Products with the most orders'
                                : 'Suppliers with the most orders'
                        }
                    >
                        {topBy(field).length ? (
                            <ul className="divide-y divide-line">
                                {topBy(field).map(([name, sales]) => (
                                    <li
                                        key={name}
                                        className="flex flex-wrap justify-between gap-2 py-2 text-sm"
                                    >
                                        <strong>{name}</strong>
                                        <span>
                                            {sales.length}{' '}
                                            {sales.length === 1
                                                ? 'order'
                                                : 'orders'}{' '}
                                            · {sumLabel(sales, 'paid')}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-slate-600">
                                No orders in this period.
                            </p>
                        )}
                        <Button
                            variant="outline"
                            className="mt-3 min-h-11"
                            onClick={
                                field === 'productName' ? onShare : onSuppliers
                            }
                        >
                            {field === 'productName'
                                ? 'Share another product'
                                : 'See my suppliers'}
                        </Button>
                    </Panel>
                ))}
            </div>
            <Panel title="Shop and link activity">
                <p className="text-sm text-slate-600">
                    Product views, shop visitors, repeat customers and sales
                    from specific links require tracking. Those figures are not
                    available yet.
                </p>
                <details className="mt-4 rounded-xl border border-line p-3">
                    <summary className="min-h-10 cursor-pointer font-semibold">
                        See a sample marketing report
                    </summary>
                    <div className="space-y-3">
                        <DemoNotice>
                            Example only. These figures do not come from your
                            shop or links.
                        </DemoNotice>
                        <ul className="divide-y divide-line text-sm">
                            <li className="flex justify-between gap-2 py-2">
                                <span>Shop visits</span>
                                <strong>24</strong>
                            </li>
                            <li className="flex justify-between gap-2 py-2">
                                <span>Opens of the cookware link</span>
                                <strong>12</strong>
                            </li>
                            <li className="flex justify-between gap-2 py-2">
                                <span>
                                    Paid order from the link (
                                    {exampleShop.order})
                                </span>
                                <strong>1</strong>
                            </li>
                            <li className="flex justify-between gap-2 py-2">
                                <span>Gross earnings on that order</span>
                                <strong>{money(exampleShop.gross)}</strong>
                            </li>
                        </ul>
                    </div>
                </details>
            </Panel>
        </div>
    );
}

export function HomeEarningsChart({ orders }: { orders: BrokerOrderItem[] }) {
    const [period, setPeriod] = useState<Period>('This Week');
    return (
        <EarningsTrend
            orders={periodOrders(orders, period)}
            period={period}
            action={
                <PeriodSelect value={period} onChange={setPeriod} compact />
            }
        />
    );
}
