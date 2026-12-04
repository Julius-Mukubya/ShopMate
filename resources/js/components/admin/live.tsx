import { useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Badge,
    card,
    Chips,
    formatDate,
    orderTone,
    paymentTone,
    SearchBox,
    Table,
} from '@/components/workspace/ui';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';

/* Admin pieces that work on real records, shared by every admin workspace. */

export type LiveSubmission = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    sellerName: string;
    sellerEmail: string;
    createdAt: string | null;
    images: string[];
};

export type LiveOrder = {
    id: string;
    buyer: string;
    seller: string;
    total: number;
    status: string;
    statusKey: string;
    paymentStatus: string;
    createdAt: string | null;
};

export type LiveSettings = {
    commission: string;
    brokerCap: string;
    payoutSchedule: string;
    supportEmail: string;
};

const orderFilters = [
    { value: 'all', label: 'All' },
    { value: 'pending_payment', label: 'Waiting for payment' },
    { value: 'processing', label: 'Processing' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'problem', label: 'Problems' },
] as const;
type OrderFilter = (typeof orderFilters)[number]['value'];

export function OrdersSection({ orders }: { orders: LiveOrder[] }) {
    const [filter, setFilter] = useState<OrderFilter>('all');
    const [query, setQuery] = useState('');
    const matches = (order: LiveOrder, value: OrderFilter) =>
        value === 'all' ||
        (value === 'problem'
            ? ['needs_attention', 'disputed', 'cancelled'].includes(
                  order.statusKey,
              )
            : order.statusKey === value);
    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return orders.filter(
            (order) =>
                matches(order, filter) &&
                (q === '' ||
                    `${order.id} ${order.buyer} ${order.seller}`
                        .toLowerCase()
                        .includes(q)),
        );
    }, [orders, filter, query]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Chips
                    value={filter}
                    onChange={setFilter}
                    options={orderFilters.map((option) => ({
                        ...option,
                        count: orders.filter((order) =>
                            matches(order, option.value),
                        ).length,
                    }))}
                />
                <SearchBox
                    value={query}
                    onChange={setQuery}
                    label="Search orders"
                />
            </div>
            <p className="text-xs text-muted-ink">
                The latest {orders.length} orders.
            </p>
            {shown.length === 0 ? (
                <EmptyState title="No orders match" />
            ) : (
                <Table
                    head={[
                        'Order',
                        'Buyer',
                        'Shop',
                        'Total',
                        'Payment',
                        'Status',
                        'Date',
                    ]}
                    rows={shown.map((order) => [
                        <span
                            key="id"
                            className="font-medium whitespace-nowrap"
                        >
                            {order.id}
                        </span>,
                        order.buyer,
                        <span key="s" className="text-muted-ink">
                            {order.seller}
                        </span>,
                        <span
                            key="t"
                            className="font-semibold whitespace-nowrap"
                        >
                            {money(order.total)}
                        </span>,
                        <Badge key="p" tone={paymentTone(order.paymentStatus)}>
                            {order.paymentStatus.charAt(0).toUpperCase() +
                                order.paymentStatus.slice(1)}
                        </Badge>,
                        <Badge key="st" tone={orderTone(order.statusKey)}>
                            {order.status}
                        </Badge>,
                        <span
                            key="d"
                            className="whitespace-nowrap text-muted-ink"
                        >
                            {formatDate(order.createdAt)}
                        </span>,
                    ])}
                    phone={shown.map((order) => (
                        <div key={order.id} className="space-y-2">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="truncate font-semibold">
                                        {order.buyer}
                                    </p>
                                    <p className="truncate text-xs text-muted-ink">
                                        {order.id} · {order.seller}
                                    </p>
                                </div>
                                <span className="shrink-0 font-bold">
                                    {money(order.total)}
                                </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <Badge tone={orderTone(order.statusKey)}>
                                    {order.status}
                                </Badge>
                                {order.statusKey !== 'pending_payment' && (
                                    <Badge
                                        tone={paymentTone(order.paymentStatus)}
                                    >
                                        Payment {order.paymentStatus}
                                    </Badge>
                                )}
                                <span className="ml-auto text-xs text-muted-ink">
                                    {formatDate(order.createdAt)}
                                </span>
                            </div>
                        </div>
                    ))}
                />
            )}
        </div>
    );
}

export function Review({ product }: { product: LiveSubmission }) {
    const form = useForm({ note: '' });
    const base = `/admin/operations/dashboard/products/${product.id}`;
    const images = product.images.length ? product.images : [null];

    return (
        <article className={`${card} p-4 sm:p-5`}>
            <div className="flex gap-4">
                <Photo
                    src={images[0]}
                    alt={product.name}
                    className="h-28 w-28 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                    <p className="font-bold">{product.name}</p>
                    <p className="mt-0.5 text-lg font-bold text-brand">
                        {money(product.price)}
                    </p>
                    <p className="mt-1 truncate text-sm text-muted-ink">
                        {product.sellerName} · {product.sellerEmail}
                    </p>
                    <p className="text-xs text-muted-ink">
                        Sent {formatDate(product.createdAt)}
                    </p>
                </div>
            </div>
            {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto">
                    {images.slice(1).map((image, index) => (
                        <Photo
                            key={image ?? index}
                            src={image}
                            alt={product.name}
                            className="h-16 w-16 shrink-0 rounded-lg"
                        />
                    ))}
                </div>
            )}
            {product.description && (
                <p className="mt-3 line-clamp-4 text-sm whitespace-pre-line text-ink/80">
                    {product.description}
                </p>
            )}
            <textarea
                aria-label={`Reason for rejecting ${product.name}`}
                placeholder="Reason, if you reject it (the seller sees this)"
                rows={2}
                value={form.data.note}
                onChange={(event) => form.setData('note', event.target.value)}
                className={`${inputClass} mt-3`}
            />
            <Errors errors={form.errors} />
            <div className="mt-3 grid grid-cols-2 gap-2">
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

export function PlatformSettings({ settings }: { settings: LiveSettings }) {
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
        [
            'platform_fee_percent',
            'Platform fee (%)',
            'number',
            'Taken from each paid order.',
        ],
        [
            'broker_markup_cap',
            'Highest broker markup (%)',
            'number',
            'Brokers cannot add more than this.',
        ],
        [
            'payout_schedule',
            'Payout schedule',
            'text',
            'Shown to sellers and brokers.',
        ],
        [
            'support_email',
            'Support email',
            'email',
            'Where shoppers can write to you.',
        ],
    ] as const;

    return (
        <form onSubmit={save} className={`${card} max-w-2xl p-5 sm:p-6`}>
            <h2 className="font-bold">Marketplace settings</h2>
            <p className="text-sm text-muted-ink">
                These apply to every shop on ShopMate.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {fields.map(([field, text, type, hint]) => (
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
                            className={`${inputClass} mt-1.5`}
                        />
                        <span className="mt-1 block text-xs font-normal text-muted-ink">
                            {hint}
                        </span>
                    </label>
                ))}
            </div>
            <Errors errors={form.errors} />
            <div className="mt-6 flex items-center gap-3">
                <button disabled={form.processing} className={buttonClass}>
                    Save settings
                </button>
                {form.recentlySuccessful && (
                    <p
                        role="status"
                        className="text-sm font-medium text-green-700"
                    >
                        Saved.
                    </p>
                )}
            </div>
        </form>
    );
}
