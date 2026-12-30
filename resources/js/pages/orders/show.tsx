import DeliveryDestination, {
    type Destination,
} from '@/components/delivery-destination';
import { Form, Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Props = {
    order: {
        id: number;
        number: string;
        product: string | null;
        productId: number | null;
        variant: string | null;
        quantity: number;
        unitPrice: number;
        total: number;
        discount: number;
        shop: string | null;
        trader: string;
        fulfilledBy: string;
        confirmation: string | null;
        status: string;
        statusLabel: string;
        paymentStatus: string;
        paymentMethod: string;
        canCancel: boolean;
        placedAt: string | null;
        shipping: {
            name: string | null;
            phone: string | null;
            address: string | null;
            city: string | null;
            destination: Destination | null;
        } | null;
        earning: number | null;
    };
    rate: {
        productUrl: string | null;
        productRated: boolean;
        brokerUrl: string | null;
        brokerName: string | null;
        brokerRated: boolean;
    } | null;
    role: 'buyer' | 'seller' | 'broker' | 'staff';
    timeline: {
        at: string | null;
        type: string;
        to: string | null;
        note: string | null;
    }[];
    delivery: {
        status: string;
        carrier: string | null;
        tracking: string | null;
        dispatchedAt: string | null;
        deliveredAt: string | null;
    } | null;
    returns: {
        id: number;
        quantity: number;
        reason: string;
        status: string;
        note: string | null;
        at: string | null;
    }[];
    dispute: {
        id: number;
        reason: string;
        description: string;
        status: string;
        resolution: string | null;
        resolutionNote: string | null;
        evidence: { by: string; body: string; at: string | null }[];
    } | null;
    refunds: { amount: number; status: string }[];
    can: {
        return: boolean;
        dispute: boolean;
        addEvidence: boolean;
        decideReturn: boolean;
    };
    reasons: Record<string, string>;
};

const ugx = (amount: number) =>
    `UGX ${Math.round(amount).toLocaleString('en-UG')}`;
const at = (iso: string | null) =>
    iso
        ? new Intl.DateTimeFormat('en-UG', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(iso))
        : '—';
const words = (value: string) =>
    value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const fieldClass =
    'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';

function Box({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold">{title}</h2>
            {children}
        </section>
    );
}

export default function OrderShow({
    order,
    role,
    timeline,
    delivery,
    returns,
    dispute,
    refunds,
    can,
    reasons,
    rate,
}: Props) {
    return (
        <>
            <Head title={`Order ${order.number}`} />
            <AccountSidebarLayout breadcrumbLabel={`Order ${order.number}`}>
                <div className="space-y-5">
                    <Link
                        href="/orders"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                    >
                        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                        All orders
                    </Link>

                    <Box title={`Order ${order.number}`}>
                        {order.confirmation && (
                            <p className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">
                                {order.confirmation}
                            </p>
                        )}
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-gray-500">Product</dt>
                                <dd className="font-medium">
                                    {order.product ?? '—'}
                                    {order.variant
                                        ? ` (${order.variant})`
                                        : ''}{' '}
                                    × {order.quantity}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Bought from</dt>
                                <dd>{order.trader}</dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Delivered by</dt>
                                <dd>{order.fulfilledBy}</dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Price each</dt>
                                <dd>{ugx(order.unitPrice)}</dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Total</dt>
                                <dd className="font-semibold">
                                    {ugx(order.total)}
                                    {order.discount > 0 && (
                                        <span className="block text-xs font-normal text-green-700">
                                            Promo code saved you{' '}
                                            {ugx(order.discount)}
                                        </span>
                                    )}
                                </dd>
                            </div>
                            {order.earning !== null && (
                                <div>
                                    <dt className="text-gray-500">
                                        Your share
                                    </dt>
                                    <dd>{ugx(order.earning)}</dd>
                                </div>
                            )}
                            <div>
                                <dt className="text-gray-500">Status</dt>
                                <dd>
                                    {order.statusLabel} ·{' '}
                                    {order.status === 'cancelled' &&
                                    order.paymentStatus !== 'successful'
                                        ? 'Nothing to pay'
                                        : order.paymentMethod === 'cod' &&
                                            order.paymentStatus !== 'successful'
                                          ? `Pay ${ugx(order.total)} on delivery`
                                          : `Payment ${words(order.paymentStatus).toLowerCase()}`}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Placed</dt>
                                <dd>{at(order.placedAt)}</dd>
                            </div>
                            {order.shipping && (
                                <div>
                                    <dt className="text-gray-500">
                                        Deliver to
                                    </dt>
                                    <dd>
                                        {[
                                            order.shipping.name,
                                            order.shipping.address,
                                            order.shipping.city,
                                        ]
                                            .filter(Boolean)
                                            .join(', ')}
                                        {order.shipping.phone
                                            ? ` · ${order.shipping.phone}`
                                            : ''}
                                        {order.shipping.destination && (
                                            <DeliveryDestination
                                                destination={
                                                    order.shipping.destination
                                                }
                                            />
                                        )}
                                    </dd>
                                </div>
                            )}
                        </dl>
                        {order.canCancel && (
                            <Form
                                action={`/orders/${order.id}/cancel`}
                                method="post"
                                className="mt-4"
                                onBefore={() =>
                                    window.confirm(
                                        'Cancel this order? You will not need to pay anything.',
                                    )
                                }
                            >
                                <button
                                    type="submit"
                                    className="min-h-10 rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50"
                                >
                                    Cancel order
                                </button>
                            </Form>
                        )}
                        <p className="text-xs text-gray-500">
                            Prices and charges are kept as they were when you
                            ordered, even if the shop changes them later.
                        </p>
                    </Box>

                    {rate && (rate.productUrl || rate.brokerUrl) && (
                        <Box title="Rate your purchase">
                            <p className="text-sm text-gray-600">
                                Your order was delivered. Tell other shoppers
                                how it went.
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {rate.productUrl && (
                                    <a
                                        href={rate.productUrl}
                                        className="inline-flex min-h-11 items-center rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/5"
                                    >
                                        {rate.productRated
                                            ? 'Edit your product review'
                                            : 'Rate this product'}
                                    </a>
                                )}
                                {rate.brokerUrl && !rate.brokerRated && (
                                    <a
                                        href={rate.brokerUrl}
                                        className="inline-flex min-h-11 items-center rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/5"
                                    >
                                        Rate {rate.brokerName ?? 'the broker'}
                                    </a>
                                )}
                            </div>
                        </Box>
                    )}

                    {delivery && (
                        <Box title="Delivery">
                            <p className="text-sm">
                                {words(delivery.status)}
                                {delivery.carrier
                                    ? ` · ${delivery.carrier}`
                                    : ''}
                                {delivery.tracking
                                    ? ` · Reference ${delivery.tracking}`
                                    : ''}
                            </p>
                            <p className="text-xs text-gray-500">
                                Sent {at(delivery.dispatchedAt)} · Delivered{' '}
                                {at(delivery.deliveredAt)}
                            </p>
                        </Box>
                    )}

                    <Box title="History">
                        {timeline.length === 0 ? (
                            <p className="text-sm text-gray-500">
                                Nothing recorded yet.
                            </p>
                        ) : (
                            <ol className="space-y-3 border-l border-gray-200 pl-4">
                                {timeline.map((event, index) => (
                                    <li key={index} className="text-sm">
                                        <p className="font-medium">
                                            {words(event.type)}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {at(event.at)}
                                            {event.to
                                                ? ` · now ${words(event.to).toLowerCase()}`
                                                : ''}
                                        </p>
                                        {event.note && (
                                            <p className="mt-1 rounded bg-gray-50 px-2 py-1">
                                                {event.note}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Box>

                    {(returns.length > 0 || can.return) && (
                        <Box title="Returns">
                            {returns.map((item) => (
                                <div
                                    key={item.id}
                                    className="rounded-lg bg-gray-50 p-3 text-sm"
                                >
                                    <p className="font-medium">
                                        {item.quantity} item(s) ·{' '}
                                        {words(item.status)}
                                    </p>
                                    <p>{item.reason}</p>
                                    {item.note && (
                                        <p className="text-gray-600">
                                            Supplier: {item.note}
                                        </p>
                                    )}
                                    {can.decideReturn &&
                                        item.status === 'requested' && (
                                            <DecideReturn id={item.id} />
                                        )}
                                </div>
                            ))}
                            {can.return && (
                                <Form
                                    action={`/orders/${order.id}/returns`}
                                    method="post"
                                    options={{ preserveScroll: true }}
                                    resetOnSuccess
                                    className="space-y-3"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <label className="block text-sm font-medium">
                                                How many to return
                                                <input
                                                    type="number"
                                                    name="quantity"
                                                    min={1}
                                                    max={order.quantity}
                                                    defaultValue={1}
                                                    className={`${fieldClass} mt-1 max-w-32`}
                                                />
                                            </label>
                                            <label className="block text-sm font-medium">
                                                What is wrong
                                                <textarea
                                                    name="reason"
                                                    rows={3}
                                                    required
                                                    minLength={5}
                                                    maxLength={1000}
                                                    className={`${fieldClass} mt-1`}
                                                />
                                            </label>
                                            <InputError
                                                message={
                                                    errors.reason ??
                                                    errors.quantity ??
                                                    errors.return
                                                }
                                            />
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                            >
                                                Ask to return
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            )}
                        </Box>
                    )}

                    {(dispute || can.dispute) && (
                        <Box title="Dispute">
                            {dispute && (
                                <div className="space-y-2 text-sm">
                                    <p className="font-medium">
                                        {dispute.reason} ·{' '}
                                        {words(dispute.status)}
                                    </p>
                                    <p>{dispute.description}</p>
                                    {dispute.resolution && (
                                        <p className="rounded bg-green-50 px-3 py-2">
                                            Decision: {dispute.resolution}
                                            {dispute.resolutionNote
                                                ? `. ${dispute.resolutionNote}`
                                                : ''}
                                        </p>
                                    )}
                                    {dispute.evidence.map((item, index) => (
                                        <div
                                            key={index}
                                            className="rounded bg-gray-50 px-3 py-2"
                                        >
                                            <p className="text-xs text-gray-500">
                                                {item.by} · {at(item.at)}
                                            </p>
                                            <p>{item.body}</p>
                                        </div>
                                    ))}
                                    {can.addEvidence && (
                                        <Form
                                            action={`/disputes/${dispute.id}/evidence`}
                                            method="post"
                                            options={{ preserveScroll: true }}
                                            resetOnSuccess
                                            className="space-y-2"
                                        >
                                            {({ processing, errors }) => (
                                                <>
                                                    <textarea
                                                        name="body"
                                                        rows={3}
                                                        required
                                                        maxLength={5000}
                                                        aria-label="Add to the dispute"
                                                        className={fieldClass}
                                                    />
                                                    <InputError
                                                        message={errors.body}
                                                    />
                                                    <Button
                                                        type="submit"
                                                        variant="secondary"
                                                        disabled={processing}
                                                    >
                                                        Add to the dispute
                                                    </Button>
                                                </>
                                            )}
                                        </Form>
                                    )}
                                </div>
                            )}
                            {can.dispute && role === 'buyer' && (
                                <Form
                                    action={`/orders/${order.id}/disputes`}
                                    method="post"
                                    options={{ preserveScroll: true }}
                                    className="space-y-3"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <p className="text-sm text-gray-600">
                                                If something went wrong and the
                                                shop has not put it right, Aire
                                                support will look into it.
                                            </p>
                                            <label className="block text-sm font-medium">
                                                Reason
                                                <select
                                                    name="reason"
                                                    required
                                                    className={`${fieldClass} mt-1`}
                                                >
                                                    {Object.entries(
                                                        reasons,
                                                    ).map(([value, label]) => (
                                                        <option
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label className="block text-sm font-medium">
                                                What happened
                                                <textarea
                                                    name="description"
                                                    rows={4}
                                                    required
                                                    minLength={10}
                                                    maxLength={5000}
                                                    className={`${fieldClass} mt-1`}
                                                />
                                            </label>
                                            <InputError
                                                message={
                                                    errors.description ??
                                                    errors.reason ??
                                                    errors.dispute
                                                }
                                            />
                                            <Button
                                                type="submit"
                                                variant="destructive"
                                                disabled={processing}
                                            >
                                                Open a dispute
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            )}
                        </Box>
                    )}

                    {refunds.length > 0 && (
                        <Box title="Refunds">
                            <ul className="text-sm">
                                {refunds.map((refund, index) => (
                                    <li key={index}>
                                        {ugx(refund.amount)} ·{' '}
                                        {words(refund.status)}
                                    </li>
                                ))}
                            </ul>
                        </Box>
                    )}
                </div>
            </AccountSidebarLayout>
        </>
    );
}

function DecideReturn({ id }: { id: number }) {
    const form = useForm({ note: '', approve: true });
    const send = (approve: boolean) => {
        form.transform((data) => ({ ...data, approve }));
        form.post(`/seller/returns/${id}/decide`, { preserveScroll: true });
    };

    return (
        <div className="mt-2 space-y-2">
            <textarea
                value={form.data.note}
                onChange={(event) => form.setData('note', event.target.value)}
                rows={2}
                maxLength={1000}
                aria-label="Your answer to the customer"
                placeholder="Your answer to the customer"
                className={fieldClass}
            />
            <InputError
                message={
                    form.errors.note ??
                    (form.errors as Record<string, string>).return
                }
            />
            <div className="flex gap-2">
                <Button
                    type="button"
                    disabled={form.processing}
                    onClick={() => send(true)}
                >
                    Accept the return
                </Button>
                <Button
                    type="button"
                    variant="secondary"
                    disabled={form.processing}
                    onClick={() => send(false)}
                >
                    Refuse
                </Button>
            </div>
        </div>
    );
}
