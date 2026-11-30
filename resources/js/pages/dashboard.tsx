import { Head, Link } from '@inertiajs/react';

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
    role: string;
    orders?: CustomerOrder[];
};

const destinations: Record<
    string,
    { title: string; href: string; description: string } | null
> = {
    seller: {
        title: 'Manage products',
        href: '/seller/products',
        description: 'Submit products and follow their moderation status.',
    },
    broker: {
        title: 'Broker workspace',
        href: '/broker/dashboard',
        description: 'Browse suppliers, manage listings, and track earnings.',
    },
    operations: {
        title: 'Product moderation',
        href: '/admin/operations/moderation',
        description: 'Review marketplace product submissions.',
    },
    superadmin: {
        title: 'Product moderation',
        href: '/admin/operations/moderation',
        description: 'Review marketplace product submissions.',
    },
    customer: null,
    support: null,
    finance: null,
};

export default function Dashboard({ role, orders = [] }: Props) {
    const destination = destinations[role] ?? null;

    return (
        <>
            <Head title="Dashboard" />
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 text-neutral-900 sm:p-6 dark:text-neutral-100">
                <header className="space-y-2">
                    <p className="text-sm font-medium tracking-wide text-neutral-500 uppercase">
                        ShopMate workspace
                    </p>
                    <h1 className="text-3xl font-semibold">Dashboard</h1>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
                        Your account is assigned the {role.replace(/_/g, ' ')}{' '}
                        role.
                    </p>
                </header>

                {destination ? (
                    <Link
                        href={destination.href}
                        className="rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-neutral-600"
                    >
                        <h2 className="text-lg font-semibold">
                            {destination.title}
                        </h2>
                        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                            {destination.description}
                        </p>
                        <span className="mt-5 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                            Open workspace
                        </span>
                    </Link>
                ) : (
                    <section className="space-y-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-semibold">
                                    My Orders ({orders.length})
                                </h2>
                                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                                    Track your marketplace purchases and
                                    Flutterwave payment confirmations.
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Link
                                    href="/products"
                                    className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                                >
                                    Browse products
                                </Link>
                                <Link
                                    href="/requests"
                                    className="rounded-md border border-neutral-200 px-4 py-2 text-sm font-medium dark:border-neutral-700"
                                >
                                    Sourcing requests
                                </Link>
                            </div>
                        </div>

                        {orders.length > 0 ? (
                            <>
                                <div className="space-y-3 md:hidden">
                                    {orders.map((order) => (
                                        <div
                                            key={order.id}
                                            className="space-y-2 rounded-lg border border-neutral-200 p-3.5 text-sm dark:border-neutral-800"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className="text-xs font-semibold text-neutral-500">
                                                        {order.orderNumber}
                                                    </p>
                                                    <p className="font-medium">
                                                        {order.productName} (×
                                                        {order.quantity})
                                                    </p>
                                                </div>
                                                <p className="shrink-0 font-semibold">
                                                    {order.currency}{' '}
                                                    {Number(
                                                        order.grossAmount,
                                                    ).toLocaleString()}
                                                </p>
                                            </div>
                                            <p className="text-xs text-neutral-600 dark:text-neutral-400">
                                                {order.brokerName
                                                    ? `${order.brokerName} (via ${order.sellerName})`
                                                    : order.sellerName}
                                            </p>
                                            <div className="flex flex-wrap gap-2 text-xs capitalize">
                                                <span className="rounded bg-neutral-100 px-2 py-0.5 dark:bg-neutral-900">
                                                    Payment:{' '}
                                                    {order.paymentStatus}
                                                </span>
                                                <span className="rounded bg-neutral-100 px-2 py-0.5 dark:bg-neutral-900">
                                                    {order.status.replace(
                                                        /_/g,
                                                        ' ',
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="hidden overflow-x-auto md:block">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b border-neutral-200 text-xs text-neutral-500 uppercase dark:border-neutral-800">
                                            <tr>
                                                <th className="py-2 pr-4">
                                                    Order
                                                </th>
                                                <th className="py-2 pr-4">
                                                    Product
                                                </th>
                                                <th className="py-2 pr-4">
                                                    Sold via
                                                </th>
                                                <th className="py-2 pr-4">
                                                    Total
                                                </th>
                                                <th className="py-2 pr-4">
                                                    Payment
                                                </th>
                                                <th className="py-2">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                                            {orders.map((order) => (
                                                <tr key={order.id}>
                                                    <td className="py-3 pr-4 font-medium">
                                                        {order.orderNumber}
                                                    </td>
                                                    <td className="py-3 pr-4">
                                                        {order.productName} (×
                                                        {order.quantity})
                                                    </td>
                                                    <td className="py-3 pr-4 text-xs text-neutral-600 dark:text-neutral-400">
                                                        {order.brokerName
                                                            ? `${order.brokerName} (via ${order.sellerName})`
                                                            : order.sellerName}
                                                    </td>
                                                    <td className="py-3 pr-4 font-semibold">
                                                        {order.currency}{' '}
                                                        {Number(
                                                            order.grossAmount,
                                                        ).toLocaleString()}
                                                    </td>
                                                    <td className="py-3 pr-4 capitalize">
                                                        {order.paymentStatus}
                                                    </td>
                                                    <td className="py-3 capitalize">
                                                        {order.status.replace(
                                                            /_/g,
                                                            ' ',
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <p className="text-sm text-neutral-500">
                                You haven&apos;t placed any orders yet.
                            </p>
                        )}
                    </section>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: '/dashboard',
        },
    ],
};
