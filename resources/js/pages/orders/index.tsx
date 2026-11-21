import { Head, Link, useForm } from '@inertiajs/react';
import { CheckCircle2, ClipboardList, CreditCard, Truck } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type CustomerOrder = {
    id: number;
    orderNumber: string;
    productName: string;
    sellerName: string;
    brokerName: string | null;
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
            <Head title="My Orders — ShopMate" />
            <AccountSidebarLayout
                breadcrumbLabel="My Orders"
                orderCount={orders.length}
            >
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                            <CreditCard className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {pendingPaymentCount}
                            </p>
                            <p className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                                Needs Payment
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                            <Truck className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {inProgressCount}
                            </p>
                            <p className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                                Orders In Progress
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {deliveredCount}
                            </p>
                            <p className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                                Delivered
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                            <ClipboardList className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-gray-900">
                                {orders.length}
                            </p>
                            <p className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                                Total Orders
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">
                            Order History
                        </h1>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Track your purchases, Flutterwave payments, and
                            delivery progress.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setShowSupport((open) => !open)}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50"
                        >
                            {showSupport ? 'Close Support' : 'Need Help?'}
                        </button>
                        <Link
                            href="/products"
                            className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800"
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
                            className="rounded-lg bg-black px-5 py-2 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                            Submit Support Case
                        </button>
                    </form>
                )}

                {orders.length > 0 ? (
                    <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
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
                                            {order.orderNumber}
                                        </td>
                                        <td className="px-4 py-3">
                                            {order.productName} (×
                                            {order.quantity})
                                        </td>
                                        <td className="px-4 py-3 text-xs text-gray-600">
                                            {order.brokerName
                                                ? `${order.brokerName} (via ${order.sellerName})`
                                                : order.sellerName}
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
                                            {order.status.replace(/_/g, ' ')}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-gray-500">
                                            {order.createdAt}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                        <p className="text-sm text-gray-600">
                            You haven&apos;t placed any orders yet.
                        </p>
                        <Link
                            href="/products"
                            className="mt-4 inline-flex rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
                        >
                            Start Shopping
                        </Link>
                    </div>
                )}
            </AccountSidebarLayout>
        </>
    );
}
