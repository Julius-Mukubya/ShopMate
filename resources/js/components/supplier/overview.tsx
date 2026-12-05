import { Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Banknote,
    Boxes,
    Handshake,
    PackageX,
    Plus,
    ShoppingBag,
    Star,
    Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SellerView } from '@/components/seller/seller-shell';
import { EmptyPanel, Metric, Panel } from '@/components/supplier/kit';
import { Badge, SalesChart } from '@/components/workspace/ui';
import type { Trend } from '@/components/workspace/ui';
import { buttonClass, label, money } from '@/lib/shop';

/** Real figures from the seller's own shop. */
export type LiveFigures = {
    earnings: number;
    grossSales: number;
    paidOrders: number;
    products: number;
    pendingProducts: number;
    rating: number | null;
    reviews: number;
};

export type Attention = {
    rejectedProducts: number;
    lowStock: number;
    returnsToDecide: number;
    ordersToSend: number;
    brokersWaiting: number;
};

type RecentOrder = {
    id: number;
    orderNumber: string;
    productName: string;
    buyerName: string;
    sellerNetAmount: number;
    status: string;
    paymentStatus: string;
};

/** The shop at a glance: real figures, what needs doing, and the latest orders. */
export default function SupplierOverview({
    shopName,
    live,
    attention,
    trend,
    recent,
    open,
}: {
    shopName: string;
    live: LiveFigures;
    attention: Attention;
    trend: Trend;
    recent: RecentOrder[];
    open: (view: SellerView) => void;
}) {
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const shopHref = auth?.user ? `/suppliers/${auth.user.id}` : '/suppliers';

    const todo: {
        icon: LucideIcon;
        text: string;
        count: number;
        go: () => void;
    }[] = [
        {
            icon: ShoppingBag,
            text: 'Paid orders to send',
            count: attention.ordersToSend,
            go: () => open('Orders'),
        },
        {
            icon: Undo2,
            text: 'Returns to decide',
            count: attention.returnsToDecide,
            go: () => open('Orders'),
        },
        {
            icon: PackageX,
            text: 'Products that were not approved',
            count: attention.rejectedProducts,
            go: () => window.location.assign('/seller/products'),
        },
        {
            icon: Boxes,
            text: 'Products running low',
            count: attention.lowStock,
            go: () => open('Inventory'),
        },
        {
            icon: Handshake,
            text: 'Broker requests waiting',
            count: attention.brokersWaiting,
            go: () => open('Brokers'),
        },
    ].filter((item) => item.count > 0);

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="sr-only">{shopName}</h2>
                <div className="flex flex-wrap gap-2">
                    <Link
                        href="/seller/products/create"
                        className={`${buttonClass} inline-flex items-center gap-2`}
                    >
                        <Plus aria-hidden="true" className="h-4 w-4" />
                        Add product
                    </Link>
                    <Link
                        href={shopHref}
                        className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-page"
                    >
                        View my shop
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric
                    icon={Banknote}
                    tone="bg-green-50 text-green-700"
                    label="Your earnings"
                    value={money(live.earnings)}
                    hint="From the earnings ledger"
                    onClick={() => open('Finances')}
                />
                <Metric
                    icon={ShoppingBag}
                    label="Paid orders"
                    value={live.paidOrders}
                    hint={`${money(live.grossSales)} in sales`}
                    onClick={() => open('Orders')}
                />
                <Metric
                    icon={Boxes}
                    label="Products"
                    value={live.products}
                    hint={
                        live.pendingProducts > 0
                            ? `${live.pendingProducts} waiting for review`
                            : 'All reviewed'
                    }
                />
                <Metric
                    icon={Star}
                    tone="bg-amber-50 text-amber-700"
                    label="Rating"
                    value={live.rating === null ? '—' : live.rating.toFixed(1)}
                    hint={
                        live.reviews === 0
                            ? 'No reviews yet'
                            : `${live.reviews} ${live.reviews === 1 ? 'review' : 'reviews'}`
                    }
                    onClick={() => open('Reviews')}
                />
            </div>

            <Panel title="Needs your attention">
                {todo.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                        Nothing needs doing right now.
                    </p>
                ) : (
                    <ul className="divide-y divide-line">
                        {todo.map((item) => (
                            <li key={item.text}>
                                <button
                                    type="button"
                                    onClick={item.go}
                                    className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-sm"
                                >
                                    <item.icon
                                        aria-hidden="true"
                                        className="h-5 w-5 shrink-0 text-brand"
                                    />
                                    <span className="flex-1">{item.text}</span>
                                    <span className="font-bold">
                                        {item.count}
                                    </span>
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="h-4 w-4 text-muted-ink"
                                    />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            <SalesChart
                trend={trend}
                title="Your earnings, last 14 days"
                note="Earnings from paid orders"
            />

            <Panel title="Latest orders" flush>
                {recent.length === 0 ? (
                    <div className="p-3">
                        <EmptyPanel icon={AlertTriangle} title="No orders yet">
                            Orders appear here as soon as shoppers buy from you.
                        </EmptyPanel>
                    </div>
                ) : (
                    <ul className="divide-y divide-line">
                        {recent.map((order) => (
                            <li
                                key={order.id}
                                className="flex items-center gap-3 px-3 py-3 text-sm sm:px-5"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold">
                                        {order.productName}
                                    </p>
                                    <p className="text-xs text-muted-ink">
                                        {order.buyerName} · {order.orderNumber}
                                    </p>
                                </div>
                                <Badge
                                    tone={
                                        order.paymentStatus !== 'successful'
                                            ? 'amber'
                                            : order.status === 'delivered'
                                              ? 'green'
                                              : 'blue'
                                    }
                                >
                                    {order.paymentStatus !== 'successful'
                                        ? 'Waiting for payment'
                                        : label(order.status)}
                                </Badge>
                                <span className="w-28 text-right font-bold">
                                    {money(order.sellerNetAmount)}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
}
