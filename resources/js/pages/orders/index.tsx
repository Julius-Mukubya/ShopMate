import { Head, Link, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    ClipboardList,
    CreditCard,
    ShoppingBag,
    Truck,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type CustomerOrder = {
    id: number;
    orderNumber: string;
    productName: string;
    productSlug: string | null;
    image: string | null;
    sellerName: string;
    brokerName: string | null;
    traderName: string;
    confirmation: string | null;
    quantity: number;
    grossAmount: string;
    currency: string;
    status: string;
    paymentStatus: string;
    createdAt: string | null;
};

type Props = {
    orders: CustomerOrder[];
};

/** The ordered product's photo, linking back to the product when it still exists. */
function OrderThumb({
    order,
    className,
}: {
    order: CustomerOrder;
    className: string;
}) {
    const picture = order.image ? (
        <img
            src={order.image}
            alt=""
            width={96}
            height={96}
            loading="lazy"
            className="h-full w-full object-cover"
        />
    ) : (
        <ShoppingBag aria-hidden="true" className="h-5 w-5 text-gray-400" />
    );
    const box = `flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 ${className}`;

    return order.productSlug ? (
        <Link
            href={`/products/${order.productSlug}`}
            aria-label={`View ${order.productName}`}
            className={box}
        >
            {picture}
        </Link>
    ) : (
        <span className={box}>{picture}</span>
    );
}

export default function OrdersIndexPage({ orders }: Props) {
    const [showSupport, setShowSupport] = useState(false);
    const supportForm = useForm({
        order_id: null as number | null,
        subject: '',
        message: '',
        priority: 'normal',
    });

    const pendingPaymentCount = orders.filter(
        (o) => o.paymentStatus === 'pending',
    ).length;
    const inProgressCount = orders.filter(
        (o) => o.status === 'processing' || o.status === 'shipped',
    ).length;
    const deliveredCount = orders.filter(
        (o) => o.status === 'delivered',
    ).length;

    const submitSupport = (event: FormEvent) => {
        event.preventDefault();
        supportForm.post('/support-cases', {
            preserveScroll: true,
            onSuccess: () => {
                setShowSupport(false);
                supportForm.reset();
            },
        });
    };

    return (
        <>
            <Head title="My Orders — Aire" />
            <AccountSidebarLayout
                breadcrumbLabel="My Orders"
                orderCount={orders.length}
            >
                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                    <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 sm:h-11 sm:w-11">
                            <CreditCard className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {pendingPaymentCount}
                            </p>
                            <p className="truncate text-[10px] font-semibold tracking-wider text-gray-500 uppercase sm:text-[11px]">
                                Needs Payment
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 sm:h-11 sm:w-11">
                            <Truck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {inProgressCount}
                            </p>
                            <p className="truncate text-[10px] font-semibold tracking-wider text-gray-500 uppercase sm:text-[11px]">
                                In Progress
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:h-11 sm:w-11">
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {deliveredCount}
                            </p>
                            <p className="truncate text-[10px] font-semibold tracking-wider text-gray-500 uppercase sm:text-[11px]">
                                Delivered
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm sm:gap-4 sm:p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 sm:h-11 sm:w-11">
                            <ClipboardList className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {orders.length}
                            </p>
                            <p className="truncate text-[10px] font-semibold tracking-wider text-gray-500 uppercase sm:text-[11px]">
                                Total Orders
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">
                            Order History
                        </h1>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Track your purchases, Flutterwave payments, and
                            delivery progress.
                        </p>
                    </div>
                    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                        <button
                            type="button"
                            onClick={() => setShowSupport((open) => !open)}
                            className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-center text-sm font-semibold text-gray-900 hover:bg-gray-50 sm:flex-none"
                        >
                            {showSupport ? 'Close Support' : 'Need Help?'}
                        </button>
                        <Link
                            href="/products"
                            className="flex-1 rounded-lg bg-primary px-4 py-2 text-center text-sm font-semibold text-white hover:bg-primary/90 sm:flex-none"
                        >
                            Browse Products
                        </Link>
                    </div>
                </div>

                {showSupport && (
                    <form
                        onSubmit={submitSupport}
                        className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
                    >
                        <h2 className="text-lg font-bold text-gray-900">
                            Open a Support Case
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block text-sm font-medium text-gray-700">
                                Subject
                                <input
                                    required
                                    value={supportForm.data.subject}
                                    onChange={(e) =>
                                        supportForm.setData(
                                            'subject',
                                            e.target.value,
                                        )
                                    }
                                    className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                />
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                                Related Order (optional)
                                <select
                                    value={supportForm.data.order_id ?? ''}
                                    onChange={(e) =>
                                        supportForm.setData(
                                            'order_id',
                                            e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                        )
                                    }
                                    className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                >
                                    <option value="">None</option>
                                    {orders.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.orderNumber} — {o.productName}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <label className="block text-sm font-medium text-gray-700">
                            Message
                            <textarea
                                required
                                value={supportForm.data.message}
                                onChange={(e) =>
                                    supportForm.setData(
                                        'message',
                                        e.target.value,
                                    )
                                }
                                className="mt-1 block min-h-24 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                            />
                        </label>
                        <button
                            disabled={supportForm.processing}
                            className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                        >
                            Submit Support Case
                        </button>
                    </form>
                )}

                {orders.length > 0 ? (
                    <>
                        <div className="space-y-3 md:hidden">
                            {orders.map((order) => (
                                <div
                                    key={order.id}
                                    className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <OrderThumb
                                            order={order}
                                            className="h-14 w-14"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <Link
                                                href={`/orders/${order.id}`}
                                                className="text-xs font-semibold text-primary hover:underline"
                                            >
                                                {order.orderNumber}
                                            </Link>
                                            <p className="font-semibold text-gray-900">
                                                {order.productName} (×
                                                {order.quantity})
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-sm font-bold text-gray-900">
                                            {order.currency}{' '}
                                            {Number(
                                                order.grossAmount,
                                            ).toLocaleString()}
                                        </p>
                                    </div>
                                    <p className="text-xs text-gray-600">
                                        {order.confirmation ??
                                            `Bought from ${order.traderName}. Delivery by ${order.sellerName}.`}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2.5 text-xs">
                                        <div className="flex items-center gap-2">
                                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-800 capitalize">
                                                Payment: {order.paymentStatus}
                                            </span>
                                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-800 capitalize">
                                                {order.status.replace(
                                                    /_/g,
                                                    ' ',
                                                )}
                                            </span>
                                        </div>
                                        {order.createdAt && (
                                            <span className="text-gray-500">
                                                {order.createdAt}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="hidden overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm md:block">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Order</th>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-4 py-3">Sold via</th>
                                        <th className="px-4 py-3">Total</th>
                                        <th className="px-4 py-3">Payment</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {orders.map((order) => (
                                        <tr key={order.id}>
                                            <td className="px-4 py-3 font-medium">
                                                <Link
                                                    href={`/orders/${order.id}`}
                                                    className="text-primary hover:underline"
                                                >
                                                    {order.orderNumber}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <OrderThumb
                                                        order={order}
                                                        className="h-10 w-10"
                                                    />
                                                    <span>
                                                        {order.productName} (×
                                                        {order.quantity})
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-gray-600">
                                                {order.traderName ===
                                                order.sellerName
                                                    ? order.sellerName
                                                    : `${order.traderName} · delivered by ${order.sellerName}`}
                                            </td>
                                            <td className="px-4 py-3 font-semibold">
                                                {order.currency}{' '}
                                                {Number(
                                                    order.grossAmount,
                                                ).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3 capitalize">
                                                {order.paymentStatus}
                                            </td>
                                            <td className="px-4 py-3 capitalize">
                                                {order.status.replace(
                                                    /_/g,
                                                    ' ',
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-gray-500">
                                                {order.createdAt}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                ) : (
                    <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                        <p className="text-sm text-gray-600">
                            You haven&apos;t placed any orders yet.
                        </p>
                        <Link
                            href="/products"
                            className="mt-4 inline-flex rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                        >
                            Start Shopping
                        </Link>
                    </div>
                )}
            </AccountSidebarLayout>
        </>
    );
}
