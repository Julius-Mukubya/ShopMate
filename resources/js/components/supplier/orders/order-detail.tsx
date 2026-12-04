import {
    AlertTriangle,
    ArrowLeft,
    Check,
    CircleDashed,
    FileText,
    Handshake,
    MessageSquare,
    Phone,
    Printer,
    Truck,
    User,
} from 'lucide-react';
import { useState } from 'react';
import {
    ConfirmDialog,
    CopyButton,
    dateTime,
    fieldClass,
    Panel,
    Pill,
    previewToast,
    primaryButton,
    outlineButton,
    Tabs,
} from '@/components/supplier/kit';
import { LocationCard } from '@/components/supplier/orders/location-map';
import {
    brokerOf,
    ChannelBadge,
    customerOf,
    DeliveryBadge,
    PaymentBadge,
    StatusBadge,
} from '@/components/supplier/orders/order-parts';
import {
    createdOf,
    deliveredAtOf,
    dispatchedAtOf,
    figures,
    payoutDestination,
    productById,
    riders,
    samplePayouts,
    settlementOf,
} from '@/data/supplier/business';
import type { SampleOrder, Settlement } from '@/data/supplier/business';
import { money } from '@/lib/shop';

type Track = 'Payment' | 'Fulfilment' | 'Settlement' | 'Exception';
type Step = {
    track: Track;
    title: string;
    detail: string;
    at?: Date;
    state: 'done' | 'current' | 'pending' | 'problem';
    actor: string;
};

const minutes = (date: Date, count: number) =>
    new Date(date.getTime() + count * 60_000);

/** Everything that happened to an order, and what is still to come. */
export function timelineFor(order: SampleOrder): Step[] {
    const placed = createdOf(order);
    const paid = order.payment === 'paid' || order.payment === 'refunded';
    const steps: Step[] = [
        {
            track: 'Fulfilment',
            title: 'Order placed',
            detail:
                order.channel === 'broker'
                    ? 'The customer ordered through a broker’s shop.'
                    : 'The customer ordered from your shop.',
            at: placed,
            state: 'done',
            actor: 'Customer',
        },
        {
            track: 'Payment',
            title: paid
                ? 'Payment confirmed'
                : order.payment === 'failed'
                  ? 'Payment failed'
                  : 'Waiting for payment',
            detail: paid
                ? `${order.paymentMethod}, reference ${order.paymentRef}.`
                : order.payment === 'failed'
                  ? 'The payment was declined. The customer can try again.'
                  : 'The order is held until the customer pays.',
            at: paid ? minutes(placed, 3) : undefined,
            state: paid
                ? 'done'
                : order.payment === 'failed'
                  ? 'problem'
                  : 'current',
            actor: 'Payment provider',
        },
    ];

    if (order.status === 'cancelled') {
        steps.push({
            track: 'Exception',
            title: 'Order cancelled',
            detail:
                order.payment === 'refunded'
                    ? 'Cancelled before dispatch. The customer was refunded.'
                    : 'Cancelled before dispatch. Nothing was charged to you.',
            at: minutes(placed, 55),
            state: 'problem',
            actor: 'You',
        });

        if (order.payment === 'refunded') {
            steps.push({
                track: 'Settlement',
                title: 'Refund completed',
                detail: 'The customer’s money was returned. No earnings were created.',
                at: minutes(placed, 140),
                state: 'done',
                actor: 'Payment provider',
            });
        }

        return steps;
    }

    const stage = {
        new: 0,
        processing: 1,
        ready: 2,
        in_transit: 3,
        delivered: 4,
        attention: 3,
    }[order.status];
    const marks: [string, string, Date, number][] = [
        [
            'Order accepted',
            'You confirmed the stock and accepted the order.',
            minutes(placed, 25),
            1,
        ],
        [
            'Packed and ready',
            'Packed and waiting for the rider.',
            minutes(placed, 120),
            2,
        ],
        [
            'Dispatched',
            order.rider
                ? `Handed to ${order.rider.name} (${order.rider.kind}).`
                : 'Handed to the delivery person.',
            dispatchedAtOf(order),
            3,
        ],
    ];
    let currentGiven = false;

    for (const [title, detail, at, need] of marks) {
        const done = stage >= need;
        const current: boolean = !done && !currentGiven && paid;

        currentGiven ||= current;
        steps.push({
            track: 'Fulfilment',
            title,
            detail,
            at: done ? at : undefined,
            state: done ? 'done' : current ? 'current' : 'pending',
            actor: need === 3 ? 'You' : 'You',
        });
    }

    if (order.status === 'attention') {
        steps.push({
            track: 'Exception',
            title: 'Delivery failed',
            detail: 'The customer could not be reached at the address. The goods are back with you. Arrange a new delivery or cancel.',
            at: minutes(dispatchedAtOf(order), 150),
            state: 'problem',
            actor: 'Rider',
        });

        return steps;
    }

    steps.push({
        track: 'Fulfilment',
        title: 'Delivered',
        detail: 'The customer received the goods. This is reported by the rider.',
        at: stage >= 4 ? deliveredAtOf(order) : undefined,
        state: stage >= 4 ? 'done' : stage === 3 ? 'current' : 'pending',
        actor: 'Rider',
    });

    const settlement = settlementOf(order);
    const settleDate = new Date(
        deliveredAtOf(order).getTime() + 2 * 86_400_000,
    );
    const payout = samplePayouts.find(
        (entry) => new Date(entry.completedAt) >= settleDate,
    );

    steps.push(
        {
            track: 'Settlement',
            title: 'Earnings released',
            detail: 'Your share becomes available to withdraw two days after delivery.',
            at:
                settlement === 'settled' || settlement === 'paid_out'
                    ? settleDate
                    : undefined,
            state:
                settlement === 'settled' || settlement === 'paid_out'
                    ? 'done'
                    : stage >= 4
                      ? 'current'
                      : 'pending',
            actor: 'ShopMate',
        },
        {
            track: 'Settlement',
            title: 'Paid out',
            detail:
                settlement === 'paid_out' && payout
                    ? `Sent to ${payoutDestination} in payout ${payout.ref}.`
                    : 'Included in your next Friday payout once it is available.',
            at:
                settlement === 'paid_out' && payout
                    ? new Date(payout.completedAt)
                    : undefined,
            state: settlement === 'paid_out' ? 'done' : 'pending',
            actor: 'ShopMate',
        },
    );

    return steps;
}

const trackTone: Record<Track, 'blue' | 'green' | 'amber' | 'red'> = {
    Payment: 'green',
    Fulfilment: 'blue',
    Settlement: 'amber',
    Exception: 'red',
};

function Timeline({ order }: { order: SampleOrder }) {
    const steps = timelineFor(order);

    return (
        <ol className="space-y-0">
            {steps.map((step, index) => (
                <li key={index} className="relative flex gap-3 pb-5 last:pb-0">
                    {index < steps.length - 1 && (
                        <span
                            aria-hidden="true"
                            className={`absolute top-8 bottom-0 left-[15px] w-0.5 ${step.state === 'done' ? 'bg-brand/40' : 'bg-line'}`}
                        />
                    )}
                    <span
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            step.state === 'done'
                                ? 'bg-brand text-white'
                                : step.state === 'problem'
                                  ? 'bg-red-100 text-red-700'
                                  : step.state === 'current'
                                    ? 'bg-white text-brand ring-2 ring-brand'
                                    : 'bg-page text-slate-400 ring-1 ring-line'
                        }`}
                    >
                        {step.state === 'done' ? (
                            <Check aria-hidden="true" className="h-4 w-4" />
                        ) : step.state === 'problem' ? (
                            <AlertTriangle
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        ) : (
                            <CircleDashed
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        )}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p
                                className={`font-semibold ${step.state === 'pending' ? 'text-slate-500' : ''}`}
                            >
                                {step.title}
                            </p>
                            <Pill tone={trackTone[step.track]}>
                                {step.track}
                            </Pill>
                            {step.state === 'current' && (
                                <span className="text-xs font-semibold text-brand">
                                    Now
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-muted-ink">{step.detail}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                            {step.at ? dateTime.format(step.at) : 'Not yet'}
                        </p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

function Row({
    label,
    value,
    strong = false,
    note,
}: {
    label: string;
    value: string;
    strong?: boolean;
    note?: string;
}) {
    return (
        <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
            <dt className={strong ? 'font-semibold' : 'text-muted-ink'}>
                {label}
                {note && (
                    <span className="block text-xs font-normal text-slate-500">
                        {note}
                    </span>
                )}
            </dt>
            <dd className={`shrink-0 text-right ${strong ? 'font-bold' : ''}`}>
                {value}
            </dd>
        </div>
    );
}

const settlementText: Record<Settlement, string> = {
    none: 'Nothing to settle',
    pending: 'Pending until delivery is confirmed',
    settled: 'Available to withdraw',
    paid_out: 'Paid out to you',
    refunded: 'Refunded to the customer',
};

export default function OrderDetail({
    order,
    onBack,
    openView,
}: {
    order: SampleOrder;
    onBack: () => void;
    openView: (view: 'Messages' | 'Brokers' | 'Finances') => void;
}) {
    const customer = customerOf(order);
    const broker = brokerOf(order);
    const money_ = figures(order);
    const settlement = settlementOf(order);
    const [tab, setTab] = useState<
        'timeline' | 'notes' | 'documents' | 'activity'
    >('timeline');
    const [notes, setNotes] = useState('');
    const [rider, setRider] = useState(order.rider?.name ?? '');
    const [cancel, setCancel] = useState(false);
    const [fail, setFail] = useState(false);
    const steps = timelineFor(order);
    const recipient = customer.recipient ?? {
        name: customer.name,
        phone: customer.phone,
    };
    const instructions = customer.place.pin
        ? 'Call when you reach the gate. Hand over only after the customer confirms the order number.'
        : 'No exact pin. Call the customer to confirm the spot before leaving.';
    const open = ['new', 'processing', 'ready'].includes(order.status);

    const nextAction: Record<string, [string, string] | undefined> = {
        new: ['Accept order', 'Order accepted'],
        processing: ['Mark as packed', 'Marked as packed'],
        ready: ['Dispatch to rider', 'Order dispatched'],
        in_transit: ['Mark as delivered', 'Marked as delivered'],
        attention: ['Arrange new delivery', 'New delivery arranged'],
    };
    const next = nextAction[order.status];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={onBack}
                    className={outlineButton}
                >
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                    All orders
                </button>
                <div className="ml-auto flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => previewToast('Packing slip')}
                        className={outlineButton}
                    >
                        <Printer aria-hidden="true" className="h-4 w-4" />
                        Packing slip
                    </button>
                    <button
                        type="button"
                        onClick={() => previewToast('Receipt')}
                        className={outlineButton}
                    >
                        <FileText aria-hidden="true" className="h-4 w-4" />
                        Receipt
                    </button>
                </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-3 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1">
                            <h2 className="text-xl font-bold tracking-tight break-all">
                                {order.number}
                            </h2>
                            <CopyButton
                                text={order.number}
                                label="Copy order number"
                                iconOnly
                            />
                        </div>
                        <p className="mt-0.5 text-sm text-muted-ink">
                            Placed {dateTime.format(createdOf(order))} ·{' '}
                            {money_.units}{' '}
                            {money_.units === 1 ? 'item' : 'items'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={order.status} />
                        <PaymentBadge status={order.payment} />
                        <DeliveryBadge order={order} />
                        <ChannelBadge order={order} />
                    </div>
                </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
                <div className="min-w-0 space-y-4 xl:col-span-2">
                    <Panel title="Ordered products" flush>
                        <ul className="divide-y divide-line">
                            {order.items.map((item, index) => {
                                const product = productById[item.productId];

                                return (
                                    <li
                                        key={index}
                                        className="flex items-center gap-3 px-4 py-3 sm:px-5"
                                    >
                                        <img
                                            src={product.image}
                                            alt=""
                                            className="h-14 w-14 shrink-0 rounded-lg bg-page object-contain p-1"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold">
                                                {product.name}
                                            </p>
                                            <p className="text-xs text-muted-ink">
                                                SKU{' '}
                                                {item.variant
                                                    ? product.variants.find(
                                                          (entry) =>
                                                              entry.label ===
                                                              item.variant,
                                                      )?.sku
                                                    : product.sku}
                                                {item.variant &&
                                                    ` · ${item.variant}`}
                                            </p>
                                            <p className="mt-0.5 text-sm text-muted-ink">
                                                {item.qty} ×{' '}
                                                {money(item.unitPrice)}
                                            </p>
                                        </div>
                                        <p className="shrink-0 font-semibold">
                                            {money(item.unitPrice * item.qty)}
                                        </p>
                                    </li>
                                );
                            })}
                        </ul>
                        <dl className="border-t border-line bg-page/50 px-4 py-3 sm:px-5">
                            <Row
                                label="Products"
                                value={money(money_.products)}
                            />
                            {order.discount > 0 && (
                                <Row
                                    label="Discount"
                                    note={order.discountNote}
                                    value={`− ${money(order.discount)}`}
                                />
                            )}
                            <Row
                                label="Delivery fee"
                                value={money(order.deliveryFee)}
                            />
                            <div className="mt-1 border-t border-line pt-1.5">
                                <Row
                                    label="Customer paid"
                                    strong
                                    value={money(money_.customerTotal)}
                                />
                            </div>
                        </dl>
                    </Panel>

                    <Panel title="Delivery address and location">
                        <LocationCard
                            place={customer.place}
                            orderNumber={order.number}
                            recipientFirstName={recipient.name.split(' ')[0]}
                            phone={recipient.phone}
                            instructions={instructions}
                        />
                    </Panel>

                    <Panel
                        title="Delivery and fulfilment"
                        action={<Pill tone="amber">Preview</Pill>}
                    >
                        <div className="grid gap-4 md:grid-cols-2">
                            <dl className="space-y-0.5 text-sm">
                                <Row label="Method" value={order.fulfilment} />
                                <Row
                                    label="Delivery stage"
                                    value={
                                        order.status === 'new'
                                            ? 'Not started'
                                            : order.status === 'attention'
                                              ? 'Failed'
                                              : (steps
                                                    .filter(
                                                        (step) =>
                                                            step.state ===
                                                                'done' &&
                                                            step.track ===
                                                                'Fulfilment',
                                                    )
                                                    .slice(-1)[0]?.title ?? '—')
                                    }
                                />
                                <Row
                                    label="Delivery fee"
                                    value={money(order.deliveryFee)}
                                />
                                <Row
                                    label="Expected"
                                    value={
                                        order.status === 'delivered'
                                            ? 'Delivered'
                                            : 'Within 1–2 days'
                                    }
                                />
                            </dl>
                            <div className="space-y-3">
                                <label className="block text-xs font-medium text-muted-ink">
                                    Rider or courier
                                    <select
                                        value={rider}
                                        onChange={(event) => {
                                            setRider(event.target.value);
                                            previewToast('Assigning a rider');
                                        }}
                                        className={`${fieldClass} mt-1`}
                                    >
                                        <option value="">Not assigned</option>
                                        {riders.map((entry) => (
                                            <option
                                                key={entry.name}
                                                value={entry.name}
                                            >
                                                {entry.name} · {entry.kind}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                {order.rider && (
                                    <a
                                        href={`tel:${order.rider.phone.replaceAll(' ', '')}`}
                                        className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand"
                                    >
                                        <Phone
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        Call {order.rider.name}
                                    </a>
                                )}
                            </div>
                        </div>
                        <p className="mt-3 flex items-start gap-2 rounded-lg bg-page px-3 py-2 text-xs text-slate-600">
                            <Truck
                                aria-hidden="true"
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            />
                            Progress comes from the steps you and the rider
                            confirm. ShopMate does not track the rider’s live
                            position.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {next && (
                                <button
                                    type="button"
                                    onClick={() => previewToast(next[1])}
                                    className={primaryButton}
                                >
                                    {next[0]}
                                </button>
                            )}
                            {order.status === 'in_transit' && (
                                <button
                                    type="button"
                                    onClick={() => setFail(true)}
                                    className={outlineButton}
                                >
                                    Report failed delivery
                                </button>
                            )}
                            {open && (
                                <button
                                    type="button"
                                    onClick={() => setCancel(true)}
                                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
                                >
                                    Cancel order
                                </button>
                            )}
                        </div>
                    </Panel>

                    <Panel>
                        <Tabs
                            label="Order records"
                            value={tab}
                            onChange={setTab}
                            tabs={[
                                { id: 'timeline', label: 'Timeline' },
                                { id: 'notes', label: 'Notes and messages' },
                                {
                                    id: 'documents',
                                    label: 'Documents and returns',
                                },
                                { id: 'activity', label: 'Activity' },
                            ]}
                        />
                        <div className="pt-4">
                            {tab === 'timeline' && <Timeline order={order} />}
                            {tab === 'notes' && (
                                <div className="space-y-4">
                                    <label className="block text-sm font-medium">
                                        Internal note
                                        <span className="block text-xs font-normal text-muted-ink">
                                            Only you and your team see this.
                                            Notes typed here are kept only while
                                            this page is open.
                                        </span>
                                        <textarea
                                            value={notes}
                                            onChange={(event) =>
                                                setNotes(event.target.value)
                                            }
                                            rows={3}
                                            className={`${fieldClass} mt-1 py-2`}
                                            placeholder="For example: customer prefers delivery after 5pm"
                                        />
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openView('Messages')}
                                            className={outlineButton}
                                        >
                                            <MessageSquare
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />
                                            Message the customer
                                        </button>
                                        {broker && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openView('Messages')
                                                }
                                                className={outlineButton}
                                            >
                                                <Handshake
                                                    aria-hidden="true"
                                                    className="h-4 w-4"
                                                />
                                                Message{' '}
                                                {broker.name.split(' ')[0]}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                            {tab === 'documents' && (
                                <div className="space-y-3 text-sm">
                                    <ul className="divide-y divide-line rounded-xl border border-line">
                                        {[
                                            'Receipt',
                                            'Packing slip',
                                            'Delivery confirmation',
                                        ].map((name) => (
                                            <li
                                                key={name}
                                                className="flex items-center justify-between gap-3 px-4 py-3"
                                            >
                                                <span className="flex items-center gap-2 font-medium">
                                                    <FileText
                                                        aria-hidden="true"
                                                        className="h-4 w-4 text-muted-ink"
                                                    />
                                                    {name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        previewToast(name)
                                                    }
                                                    className="min-h-11 px-2 font-semibold text-brand"
                                                >
                                                    {name ===
                                                        'Delivery confirmation' &&
                                                    order.status !== 'delivered'
                                                        ? 'Not yet'
                                                        : 'View'}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="rounded-xl bg-page p-4">
                                        <p className="font-semibold">
                                            Returns and refunds
                                        </p>
                                        <p className="mt-1 text-muted-ink">
                                            {order.payment === 'refunded'
                                                ? `Refunded ${money(money_.customerTotal)} to the customer. Your earnings for this order were removed.`
                                                : order.status === 'delivered'
                                                  ? 'No return or refund has been requested for this order.'
                                                  : 'Returns open once the order is delivered.'}
                                        </p>
                                    </div>
                                </div>
                            )}
                            {tab === 'activity' && (
                                <ul className="divide-y divide-line text-sm">
                                    {steps
                                        .filter((step) => step.at)
                                        .reverse()
                                        .map((step, index) => (
                                            <li
                                                key={index}
                                                className="flex items-start justify-between gap-3 py-2.5"
                                            >
                                                <span>
                                                    <span className="font-medium">
                                                        {step.title}
                                                    </span>
                                                    <span className="block text-xs text-muted-ink">
                                                        By {step.actor}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-xs text-muted-ink">
                                                    {step.at &&
                                                        dateTime.format(
                                                            step.at,
                                                        )}
                                                </span>
                                            </li>
                                        ))}
                                </ul>
                            )}
                        </div>
                    </Panel>
                </div>

                <div className="min-w-0 space-y-4">
                    <Panel title="Customer">
                        <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-light font-bold text-brand">
                                <User aria-hidden="true" className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                                <p className="font-semibold">{customer.name}</p>
                                <p className="text-xs text-muted-ink">
                                    {customer.returning
                                        ? 'Returning customer'
                                        : 'First order with you'}
                                </p>
                            </div>
                        </div>
                        <a
                            href={`tel:${customer.phone.replaceAll(' ', '')}`}
                            className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-brand"
                        >
                            <Phone aria-hidden="true" className="h-4 w-4" />
                            {customer.phone}
                        </a>
                        {customer.recipient && (
                            <p className="rounded-lg bg-page px-3 py-2 text-xs text-slate-600">
                                Deliver to {customer.recipient.name},{' '}
                                {customer.recipient.phone}
                            </p>
                        )}
                    </Panel>

                    <Panel title="Broker">
                        {broker ? (
                            <div className="space-y-3 text-sm">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-100 font-bold text-sky-800">
                                        {broker.shop.charAt(0)}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="font-semibold">
                                            {broker.name}
                                        </p>
                                        <p className="truncate text-xs text-muted-ink">
                                            {broker.shop} · {broker.ref}
                                        </p>
                                    </div>
                                </div>
                                <dl>
                                    <Row
                                        label="Relationship"
                                        value={`Partner since ${new Date(broker.since).getFullYear()}`}
                                    />
                                    <Row
                                        label="Products promoted"
                                        value={String(broker.promotes.length)}
                                    />
                                    <Row
                                        label="Your earnings from this order"
                                        value={money(money_.entitlement)}
                                    />
                                </dl>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => openView('Messages')}
                                        className={`${outlineButton} flex-1`}
                                    >
                                        <MessageSquare
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        Message
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openView('Brokers')}
                                        className={`${outlineButton} flex-1`}
                                    >
                                        View broker
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-ink">
                                This was a direct order. No broker was involved,
                                so you receive the whole product price, less the
                                platform charge.
                            </p>
                        )}
                    </Panel>

                    <Panel title="Payment and your earnings">
                        <dl className="text-sm">
                            <Row label="Method" value={order.paymentMethod} />
                            <Row
                                label="Reference"
                                value={
                                    order.payment === 'pending'
                                        ? '—'
                                        : order.paymentRef
                                }
                            />
                            <Row
                                label="Payment status"
                                value={
                                    order.payment === 'paid'
                                        ? 'Paid'
                                        : order.payment === 'refunded'
                                          ? 'Refunded'
                                          : order.payment === 'failed'
                                            ? 'Failed'
                                            : 'Waiting'
                                }
                            />
                        </dl>
                        <div className="mt-3 rounded-xl bg-page p-3">
                            <p className="text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                Your share
                            </p>
                            <dl className="mt-1">
                                <Row
                                    label="Your price for the goods"
                                    value={money(money_.base)}
                                />
                                {order.discount > 0 && (
                                    <Row
                                        label="Discount you funded"
                                        value={`− ${money(order.discount)}`}
                                    />
                                )}
                                <Row
                                    label="Platform charge (5%)"
                                    value={`− ${money(money_.platformFee)}`}
                                />
                                <div className="mt-1 border-t border-line pt-1.5">
                                    <Row
                                        label="You receive"
                                        strong
                                        value={money(money_.entitlement)}
                                    />
                                </div>
                            </dl>
                        </div>
                        <div className="mt-3 space-y-0.5 text-sm">
                            {broker && (
                                <Row
                                    label="Broker’s markup"
                                    note="Goes to the broker. Not part of your earnings."
                                    value={money(money_.brokerMarkup)}
                                />
                            )}
                            <Row
                                label="Delivery fee"
                                note="Paid for delivery, not part of your earnings."
                                value={money(order.deliveryFee)}
                            />
                            <Row
                                label="Customer paid in total"
                                value={money(money_.customerTotal)}
                            />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                            <span className="text-muted-ink">Settlement</span>
                            <span className="font-semibold">
                                {settlementText[settlement]}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => openView('Finances')}
                            className="mt-1 min-h-11 text-sm font-semibold text-brand hover:underline"
                        >
                            Open finances
                        </button>
                    </Panel>
                </div>
            </div>

            <ConfirmDialog
                open={cancel}
                onClose={() => setCancel(false)}
                title="Cancel this order?"
                description="This is a preview, so nothing will change. In the live version, cancelling stops the delivery and refunds the customer."
                confirm="Cancel order"
                danger
                onConfirm={() => previewToast('Cancelling the order')}
            />
            <ConfirmDialog
                open={fail}
                onClose={() => setFail(false)}
                title="Report a failed delivery?"
                description="This is a preview, so nothing will change. In the live version the order would move to Needs attention."
                confirm="Report failed delivery"
                onConfirm={() => previewToast('Reporting a failed delivery')}
            />
        </div>
    );
}
