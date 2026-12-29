import { Head, Link } from '@inertiajs/react';
import { ShoppingBag } from 'lucide-react';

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

/** The shopper's orders, straight away: the tag on "My orders" in the menu carries the count. */
export default function OrdersIndexPage({ orders }: Props) {
    return (
        <>
            <Head title="My Orders — Aire" />
            <div className="space-y-4">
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
            </div>
        </>
    );
}
