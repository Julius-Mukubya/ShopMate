import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

type SellerView =
    | 'Overview'
    | 'Inbox'
    | 'Customer Orders'
    | 'Products'
    | 'Brokers'
    | 'Analytics'
    | 'Payments'
    | 'Feedback'
    | 'Reviews'
    | 'Store Settings';
type OrderStatus = 'Processing' | 'Shipped' | 'Delivered';

type SellerOrder = {
    id: string;
    customer: string;
    product: string;
    qty: number;
    total: number;
    status: OrderStatus;
    image: string;
    date: string;
};

type SellerProduct = {
    id: number;
    name: string;
    price: string;
    description: string | null;
    status: 'pending_review' | 'approved' | 'rejected';
    moderationNote: string | null;
    createdAt: string | null;
};

type BrokerSettings = {
    businessName: string;
    category: string;
    location: string;
    description: string;
    isAcceptingBrokers: boolean;
    brokerPricingModel: 'commission' | 'markup' | 'both';
    defaultCommissionRate: string;
    maxMarkupPercent: string;
    minOrderValue: string;
};

type SellerBrokerApplication = {
    id: number;
    brokerId: number;
    brokerName: string;
    brokerEmail: string;
    status: 'pending' | 'approved' | 'rejected' | 'revoked';
    pricingModel: 'commission' | 'markup' | 'both' | null;
    commissionRate: string | null;
    maxMarkupPercent: string | null;
    pitchNote: string | null;
    reviewNote: string | null;
    createdAt: string | null;
};

type SellerDbOrder = {
    id: number;
    orderNumber: string;
    productName: string;
    buyerName: string;
    brokerName: string | null;
    quantity: number;
    grossAmount: string;
    brokerEarningAmount: string;
    sellerNetAmount: string;
    currency: string;
    status: string;
    paymentStatus: string;
    createdAt: string | null;
};

type Props = {
    sellerName: string;
    sellerEmail: string;
    initialView: SellerView;
    products: SellerProduct[];
    platformMarkupCap?: number;
    brokerSettings?: BrokerSettings;
    brokerApplications?: SellerBrokerApplication[];
    sellerOrders?: SellerDbOrder[];
};

const initialOrders: SellerOrder[] = [
    {
        id: '#19231',
        customer: 'Nadine L.',
        product: 'Fleur Blanche Delicate',
        qty: 1,
        total: 1125000,
        status: 'Shipped',
        image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=120&h=120&fit=crop',
        date: 'Today, 10:42 AM',
    },
    {
        id: '#19230',
        customer: 'Daniel K.',
        product: 'Aqua Tonic Fresh Eau',
        qty: 1,
        total: 710000,
        status: 'Processing',
        image: 'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?w=120&h=120&fit=crop',
        date: 'Today, 9:18 AM',
    },
    {
        id: '#19229',
        customer: 'Nadine L.',
        product: 'Velvet Musk Intimate',
        qty: 1,
        total: 1140000,
        status: 'Delivered',
        image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=120&h=120&fit=crop',
        date: 'Yesterday',
    },
    {
        id: '#19228',
        customer: 'Nadine L.',
        product: 'Noire Intense Signature',
        qty: 1,
        total: 1350000,
        status: 'Shipped',
        image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=120&h=120&fit=crop',
        date: 'Yesterday',
    },
    {
        id: '#19227',
        customer: 'Nadine L.',
        product: 'Rose Élégance Classic',
        qty: 1,
        total: 1230000,
        status: 'Shipped',
        image: 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=120&h=120&fit=crop',
        date: 'Nov 12, 2026',
    },
];

const conversations = [
    {
        id: 'nadine',
        name: 'Nadine L.',
        subject: 'Order #19231',
        preview: 'Thank you! When should it arrive?',
        initials: 'NL',
        time: '10:24 AM',
    },
    {
        id: 'daniel',
        name: 'Daniel K.',
        subject: 'Aqua Tonic Fresh Eau',
        preview: 'Is this available in 100ml?',
        initials: 'DK',
        time: 'Yesterday',
    },
    {
        id: 'sarah',
        name: 'Sarah M.',
        subject: 'Delivery question',
        preview: 'Can I change my delivery address?',
        initials: 'SM',
        time: 'Nov 12',
    },
];

const initialMessages: Record<string, string[]> = {
    nadine: [
        'Hi, I just placed an order for Fleur Blanche.',
        'Thank you! When should it arrive?',
    ],
    daniel: [
        'Hello, I am interested in Aqua Tonic.',
        'Is this available in 100ml?',
    ],
    sarah: [
        'I have a question about my delivery.',
        'Can I change my delivery address?',
    ],
};

const formatMoney = (amount: number) => `UGX ${amount.toLocaleString('en-UG')}`;

function StatusBadge({
    status,
}: {
    status: OrderStatus | SellerProduct['status'];
}) {
    const styles: Record<string, string> = {
        Processing: 'bg-amber-50 text-amber-700',
        Shipped: 'bg-gray-100 text-gray-700',
        Delivered: 'bg-green-50 text-green-700',
        approved: 'bg-green-50 text-green-700',
        pending_review: 'bg-amber-50 text-amber-700',
        rejected: 'bg-gray-100 text-gray-700',
    };
    const labels: Record<string, string> = {
        pending_review: 'Pending review',
        approved: 'Approved',
        rejected: 'Rejected',
    };
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
        >
            {labels[status] ?? status}
        </span>
    );
}

function SectionHeading({
    title,
    description,
    action,
}: {
    title: string;
    description: string;
    action?: React.ReactNode;
}) {
    return (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
                <h2 className="text-xl font-bold text-gray-900">{title}</h2>
                <p className="mt-1 text-sm text-gray-500">{description}</p>
            </div>
            {action}
        </div>
    );
}

function SummaryCard({
    label,
    value,
    detail,
}: {
    label: string;
    value: string;
    detail: string;
}) {
    return (
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">
                {label}
            </p>
            <p className="mt-2 text-xl font-bold text-gray-900">{value}</p>
            <p className="mt-1 text-xs text-gray-500">{detail}</p>
        </div>
    );
}

function SalesChart({ timeRange }: { timeRange: string }) {
    const labels =
        timeRange === '30 Days'
            ? ['Week 1', 'Week 2', 'Week 3', 'Week 4']
            : timeRange === '3 Months'
              ? ['Sep', 'Oct', 'Nov']
              : timeRange === '6 Months'
                ? ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']
                : [
                      'Dec',
                      'Jan',
                      'Feb',
                      'Mar',
                      'Apr',
                      'May',
                      'Jun',
                      'Jul',
                      'Aug',
                      'Sep',
                      'Oct',
                      'Nov',
                  ];

    return (
        <div className="relative h-56 overflow-hidden rounded-lg bg-gradient-to-t from-gray-100 to-white sm:h-64">
            <div className="absolute inset-0 flex flex-col justify-between px-3 py-5">
                {[0, 1, 2, 3].map((line) => (
                    <div
                        key={line}
                        className="border-t border-dashed border-gray-200"
                    />
                ))}
            </div>
            <svg
                className="absolute inset-0 h-full w-full"
                preserveAspectRatio="none"
                viewBox="0 0 1000 250"
                aria-label={`Sales trend for ${timeRange}`}
            >
                <path
                    d="M0,200 Q100,150 200,180 T400,120 T600,140 T800,80 T1000,100 L1000,250 L0,250 Z"
                    fill="rgba(17, 24, 39, 0.08)"
                />
                <path
                    d="M0,200 Q100,150 200,180 T400,120 T600,140 T800,80 T1000,100"
                    fill="none"
                    stroke="#111827"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <div className="absolute right-3 bottom-2 left-3 flex justify-between gap-1 text-[10px] text-gray-500 sm:text-xs">
                {labels.map((label) => (
                    <span key={label}>{label}</span>
                ))}
            </div>
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 rounded-lg bg-white p-3 shadow-lg">
                <p className="text-xs text-gray-500">
                    {timeRange === '30 Days' ? 'This month' : 'Nov 2026'}
                </p>
                <p className="text-sm font-bold text-gray-900">
                    {formatMoney(32000000)}
                </p>
            </div>
        </div>
    );
}

export default function SellerDashboard({
    sellerName,
    sellerEmail,
    initialView,
    products,
    platformMarkupCap = 20,
    brokerSettings,
    brokerApplications = [],
    sellerOrders = [],
}: Props) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
    const [activeView, setActiveView] = useState<SellerView>(initialView);
    const [timeRange, setTimeRange] = useState('12 Months');
    const [orders, setOrders] = useState<SellerOrder[]>(() =>
        sellerOrders.length > 0
            ? sellerOrders.map((order) => ({
                  id: String(order.id),
                  customer: order.brokerName
                      ? `${order.buyerName} (via ${order.brokerName})`
                      : order.buyerName,
                  product: `${order.orderNumber} · ${order.productName}`,
                  qty: order.quantity,
                  total: Number(order.sellerNetAmount),
                  status:
                      order.status === 'shipped'
                          ? 'Shipped'
                          : order.status === 'delivered'
                            ? 'Delivered'
                            : 'Processing',
                  image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=120&h=120&fit=crop',
                  date: order.createdAt ?? 'Recent',
              }))
            : initialOrders,
    );
    const orderStatusForm = useForm({ status: 'processing' });
    const [orderQuery, setOrderQuery] = useState('');
    const [orderFilter, setOrderFilter] = useState('All orders');
    const [activeConversation, setActiveConversation] = useState('nadine');
    const [messages, setMessages] = useState(initialMessages);
    const [reply, setReply] = useState('');
    const [productModalOpen, setProductModalOpen] = useState(false);
    const productForm = useForm({ name: '', description: '', price: '' });
    const [toast, setToast] = useState('');
    const [storeName, setStoreName] = useState(sellerName);
    const [storeEmail, setStoreEmail] = useState(sellerEmail);
    const [storePhone, setStorePhone] = useState('+256 700 123 456');
    const brokerSettingsForm = useForm({
        business_name: brokerSettings?.businessName ?? sellerName,
        category: brokerSettings?.category ?? '',
        location: brokerSettings?.location ?? '',
        description: brokerSettings?.description ?? '',
        is_accepting_brokers: brokerSettings?.isAcceptingBrokers ?? false,
        broker_pricing_model: brokerSettings?.brokerPricingModel ?? 'commission',
        default_commission_rate:
            brokerSettings?.defaultCommissionRate ?? '10.00',
        max_markup_percent: brokerSettings?.maxMarkupPercent ?? '20.00',
        min_order_value: brokerSettings?.minOrderValue ?? '0.00',
    });
    const brokerActionForm = useForm({});

    const notify = (message: string) => {
        setToast(message);
        window.setTimeout(() => setToast(''), 2800);
    };

    const selectView = (view: SellerView) => {
        setActiveView(view);
        setSidebarOpen(false);
    };

    const changeOrderStatus = (id: string, status: OrderStatus) => {
        setOrders((current) =>
            current.map((order) =>
                order.id === id ? { ...order, status } : order,
            ),
        );

        if (sellerOrders.length > 0 && /^\d+$/.test(id)) {
            orderStatusForm.transform(() => ({
                status: status.toLowerCase(),
            }));
            orderStatusForm.patch(`/seller/orders/${id}`, {
                preserveScroll: true,
                onSuccess: () => notify(`Order #${id} updated to ${status}.`),
            });
        }
    };

    const sendReply = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const text = reply.trim();
        if (!text) return;
        setMessages((current) => ({
            ...current,
            [activeConversation]: [...current[activeConversation], text],
        }));
        setReply('');
        notify('Reply added to this demo conversation');
    };

    const addProduct = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        productForm.post('/seller/dashboard/products', {
            preserveScroll: true,
            onSuccess: () => {
                productForm.reset();
                setProductModalOpen(false);
                notify('Product submitted for Operations review');
            },
        });
    };

    const navItems: SellerView[] = [
        'Overview',
        'Inbox',
        'Customer Orders',
        'Products',
        'Brokers',
        'Analytics',
        'Payments',
        'Feedback',
        'Reviews',
        'Store Settings',
    ];
    const sidebarContent = (
        <div className="p-5">
            <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className="mb-5 flex items-center gap-3 border-b border-gray-100 px-2 pb-5"
            >
                <img
                    src="/images/logo.svg"
                    alt=""
                    className="h-10 w-10 shrink-0"
                />
                <span>
                    <span className="block text-base font-bold text-gray-900">
                        ShopMate
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-500">
                        Seller Center
                    </span>
                </span>
            </Link>
            <nav className="space-y-1" aria-label="Seller navigation">
                {navItems.map((item) => (
                    <button
                        key={item}
                        onClick={() => selectView(item)}
                        aria-current={activeView === item ? 'page' : undefined}
                        className={`flex min-h-11 w-full items-center justify-between rounded-lg border-l-2 px-3 py-2.5 text-left text-sm transition-colors ${
                            activeView === item
                                ? 'border-primary bg-primary font-medium text-white'
                                : 'border-transparent text-gray-700 hover:bg-gray-100'
                        }`}
                    >
                        {item}
                        {item === 'Inbox' && (
                            <span
                                className={`rounded-full px-2 py-0.5 text-xs ${activeView === item ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}
                            >
                                2
                            </span>
                        )}
                    </button>
                ))}
            </nav>
        </div>
    );

    const filteredOrders = orders.filter((order) => {
        const matchesText = `${order.id} ${order.customer} ${order.product}`
            .toLowerCase()
            .includes(orderQuery.toLowerCase());
        return (
            matchesText &&
            (orderFilter === 'All orders' || order.status === orderFilter)
        );
    });
    const approvedProducts = products.filter(
        (product) => product.status === 'approved',
    );
    const pendingProducts = products.filter(
        (product) => product.status === 'pending_review',
    );
    const rejectedProducts = products.filter(
        (product) => product.status === 'rejected',
    );

    const orderTable = (rows: SellerOrder[]) => (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[690px]">
                <thead>
                    <tr className="border-b border-gray-200 text-left">
                        {[
                            'ORDER',
                            'CUSTOMER',
                            'PRODUCT',
                            'TOTAL',
                            'STATUS',
                            'UPDATE',
                        ].map((heading) => (
                            <th
                                key={heading}
                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                            >
                                {heading}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((order) => (
                        <tr
                            key={order.id}
                            className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                        >
                            <td className="px-3 py-4">
                                <p className="text-sm font-semibold text-gray-900">
                                    {order.id}
                                </p>
                                <p className="mt-1 text-xs text-gray-500">
                                    {order.date}
                                </p>
                            </td>
                            <td className="px-3 py-4 text-sm text-gray-700">
                                {order.customer}
                            </td>
                            <td className="px-3 py-4">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={order.image}
                                        alt=""
                                        className="h-10 w-10 rounded-lg object-cover"
                                    />
                                    <div className="min-w-0">
                                        <p className="max-w-40 truncate text-sm font-medium text-gray-900">
                                            {order.product}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            Qty {order.qty}
                                        </p>
                                    </div>
                                </div>
                            </td>
                            <td className="px-3 py-4 text-sm font-medium whitespace-nowrap text-gray-900">
                                {formatMoney(order.total)}
                            </td>
                            <td className="px-3 py-4">
                                <StatusBadge status={order.status} />
                            </td>
                            <td className="px-3 py-4">
                                {order.status !== 'Delivered' ? (
                                    <select
                                        value={order.status}
                                        onChange={(event) =>
                                            changeOrderStatus(
                                                order.id,
                                                event.target
                                                    .value as OrderStatus,
                                            )
                                        }
                                        aria-label={`Update status for order ${order.id}`}
                                        className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"
                                    >
                                        <option>Processing</option>
                                        <option>Shipped</option>
                                        <option>Delivered</option>
                                    </select>
                                ) : (
                                    <span className="text-xs text-gray-400">
                                        Complete
                                    </span>
                                )}
                            </td>
                        </tr>
                    ))}
                    {rows.length === 0 && (
                        <tr>
                            <td
                                colSpan={6}
                                className="px-3 py-10 text-center text-sm text-gray-500"
                            >
                                No orders match your search.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    const overview = (
        <>
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                    {
                        label: "Today's sales",
                        value: 'UGX 4,172,000',
                        change: '+36%',
                        positive: true,
                    },
                    {
                        label: "Today's orders",
                        value: '12',
                        change: '+23%',
                        positive: true,
                    },
                    {
                        label: 'Store visitors',
                        value: '302',
                        change: '-16%',
                        positive: false,
                    },
                    {
                        label: 'Conversion rate',
                        value: '3.9%',
                        change: '+4%',
                        positive: true,
                    },
                ].map((stat) => (
                    <div
                        key={stat.label}
                        className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                    >
                        <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">
                            {stat.label}
                        </p>
                        <div className="mt-3 flex items-end justify-between gap-2">
                            <p className="text-xl font-bold text-gray-900">
                                {stat.value}
                            </p>
                            <span
                                className={`text-xs font-semibold ${stat.positive ? 'text-green-700' : 'text-red-600'}`}
                            >
                                {stat.change}
                            </span>
                        </div>
                        <p className="mt-2 text-xs text-gray-400">
                            compared with the previous period
                        </p>
                    </div>
                ))}
            </div>

            <div className="mb-6 grid gap-6 xl:grid-cols-3">
                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
                    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h3 className="font-bold text-gray-900">
                                Sales performance
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                                Gross sales · demo data
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1">
                            {[
                                '12 Months',
                                '6 Months',
                                '3 Months',
                                '30 Days',
                            ].map((range) => (
                                <button
                                    key={range}
                                    onClick={() => setTimeRange(range)}
                                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${timeRange === range ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    {range}
                                </button>
                            ))}
                        </div>
                    </div>
                    <SalesChart timeRange={timeRange} />
                </section>

                <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex items-center justify-between">
                        <div>
                            <h3 className="font-bold text-gray-900">
                                Top products
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                                By units sold
                            </p>
                        </div>
                        <button
                            onClick={() => selectView('Products')}
                            className="text-xs font-medium text-gray-700 hover:underline"
                        >
                            View all
                        </button>
                    </div>
                    <div className="space-y-4">
                        {approvedProducts.slice(0, 3).map((product, index) => (
                            <div
                                key={product.id}
                                className="flex items-center gap-3"
                            >
                                <span className="w-4 text-xs text-gray-400">
                                    {index + 1}
                                </span>
                                <span
                                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xl"
                                    aria-hidden="true"
                                >
                                    📦
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-gray-900">
                                        {product.name}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        Approved listing
                                    </p>
                                </div>
                                <p className="text-xs font-semibold whitespace-nowrap text-gray-800">
                                    {formatMoney(Number(product.price))}
                                </p>
                            </div>
                        ))}
                        {approvedProducts.length === 0 && (
                            <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
                                Approved products will appear here.
                            </p>
                        )}
                    </div>
                </section>
            </div>

            <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <h3 className="font-bold text-gray-900">
                            Recent orders
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                            Latest activity in your store
                        </p>
                    </div>
                    <button
                        onClick={() => selectView('Customer Orders')}
                        className="text-sm font-medium text-gray-700 hover:underline"
                    >
                        See all orders
                    </button>
                </div>
                {orderTable(orders.slice(0, 4))}
            </section>
        </>
    );

    const renderView = () => {
        if (activeView === 'Overview') return overview;

        if (activeView === 'Customer Orders') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            label="Total orders"
                            value={String(orders.length)}
                            detail="In this demo store"
                        />
                        <SummaryCard
                            label="Processing"
                            value={String(
                                orders.filter(
                                    (order) => order.status === 'Processing',
                                ).length,
                            )}
                            detail="Need fulfilment"
                        />
                        <SummaryCard
                            label="Shipped"
                            value={String(
                                orders.filter(
                                    (order) => order.status === 'Shipped',
                                ).length,
                            )}
                            detail="On the way to customers"
                        />
                        <SummaryCard
                            label="Delivered"
                            value={String(
                                orders.filter(
                                    (order) => order.status === 'Delivered',
                                ).length,
                            )}
                            detail="Successfully completed"
                        />
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Customer orders"
                            description="Search orders and update their fulfilment status."
                        />
                        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
                            <input
                                value={orderQuery}
                                onChange={(event) =>
                                    setOrderQuery(event.target.value)
                                }
                                placeholder="Search order, customer or product"
                                className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-500"
                            />
                            <select
                                value={orderFilter}
                                onChange={(event) =>
                                    setOrderFilter(event.target.value)
                                }
                                className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700"
                            >
                                <option>All orders</option>
                                <option>Processing</option>
                                <option>Shipped</option>
                                <option>Delivered</option>
                            </select>
                        </div>
                        {orderTable(filteredOrders)}
                    </section>
                </>
            );
        }

        if (activeView === 'Products') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            label="Total products"
                            value={String(products.length)}
                            detail="In your catalogue"
                        />
                        <SummaryCard
                            label="Pending review"
                            value={String(pendingProducts.length)}
                            detail="Awaiting Operations review"
                        />
                        <SummaryCard
                            label="Approved listings"
                            value={String(approvedProducts.length)}
                            detail="Visible to customers"
                        />
                        <SummaryCard
                            label="Rejected listings"
                            value={String(rejectedProducts.length)}
                            detail="Review the notes below"
                        />
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Products"
                            description="Submitted products are reviewed by the Operations team before going live."
                            action={
                                <button
                                    onClick={() => setProductModalOpen(true)}
                                    className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                                >
                                    + Add product
                                </button>
                            }
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[620px]">
                                <thead>
                                    <tr className="border-b border-gray-200 text-left">
                                        {[
                                            'PRODUCT',
                                            'PRICE',
                                            'STATUS',
                                            'REVIEW NOTE',
                                        ].map((heading) => (
                                            <th
                                                key={heading}
                                                className="px-3 py-3 text-xs font-semibold text-gray-500"
                                            >
                                                {heading}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.map((product) => (
                                        <tr
                                            key={product.id}
                                            className="border-b border-gray-100 last:border-0"
                                        >
                                            <td className="px-3 py-4">
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xl"
                                                        aria-hidden="true"
                                                    >
                                                        📦
                                                    </span>
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-900">
                                                            {product.name}
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-500">
                                                            P-{product.id}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-4 text-sm whitespace-nowrap text-gray-700">
                                                {formatMoney(
                                                    Number(product.price),
                                                )}
                                            </td>
                                            <td className="px-3 py-4">
                                                <StatusBadge
                                                    status={product.status}
                                                />
                                            </td>
                                            <td className="px-3 py-4 text-sm text-gray-600">
                                                {product.moderationNote ??
                                                    (product.status ===
                                                    'pending_review'
                                                        ? 'Awaiting review'
                                                        : '—')}
                                            </td>
                                        </tr>
                                    ))}
                                    {products.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="px-3 py-10 text-center text-sm text-gray-500"
                                            >
                                                No products submitted yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            );
        }

        if (activeView === 'Inbox') {
            const selectedConversation =
                conversations.find(
                    (conversation) => conversation.id === activeConversation,
                ) ?? conversations[0];
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        <SummaryCard
                            label="Conversations"
                            value={String(conversations.length)}
                            detail="In your inbox"
                        />
                        <SummaryCard
                            label="Unread messages"
                            value="2"
                            detail="Demo message count"
                        />
                        <SummaryCard
                            label="Average response"
                            value="< 2 hrs"
                            detail="Store response time"
                        />
                    </div>
                    <section className="overflow-hidden rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Inbox"
                            description="Reply to customer questions. Replies are stored in this page session."
                        />
                        <div className="grid min-h-[480px] border-t border-gray-100 md:grid-cols-[270px_1fr]">
                            <div className="border-b border-gray-100 md:border-r md:border-b-0">
                                {conversations.map((conversation) => (
                                    <button
                                        key={conversation.id}
                                        onClick={() =>
                                            setActiveConversation(
                                                conversation.id,
                                            )
                                        }
                                        className={`flex w-full gap-3 border-b border-gray-100 p-4 text-left ${activeConversation === conversation.id ? 'bg-gray-50' : 'hover:bg-gray-50'}`}
                                    >
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700">
                                            {conversation.initials}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="flex justify-between gap-2">
                                                <span className="truncate text-sm font-semibold text-gray-900">
                                                    {conversation.name}
                                                </span>
                                                <span className="text-[10px] text-gray-400">
                                                    {conversation.time}
                                                </span>
                                            </span>
                                            <span className="mt-1 block truncate text-xs text-gray-500">
                                                {conversation.preview}
                                            </span>
                                            <span className="mt-1 block text-[10px] text-gray-400">
                                                {conversation.subject}
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                            <div className="flex min-h-[420px] flex-col">
                                <div className="border-b border-gray-100 p-4">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {selectedConversation.name}
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {selectedConversation.subject}
                                    </p>
                                </div>
                                <div className="flex-1 space-y-3 overflow-y-auto bg-gray-50/60 p-4">
                                    {(messages[activeConversation] ?? []).map(
                                        (message, index) => (
                                            <div
                                                key={`${activeConversation}-${index}`}
                                                className={`max-w-[85%] rounded-xl px-3 py-2.5 text-sm ${index % 2 === 0 ? 'bg-white text-gray-700 shadow-sm' : 'ml-auto bg-primary text-white'}`}
                                            >
                                                {message}
                                            </div>
                                        ),
                                    )}
                                </div>
                                <form
                                    onSubmit={sendReply}
                                    className="flex gap-2 border-t border-gray-100 p-3"
                                >
                                    <input
                                        value={reply}
                                        onChange={(event) =>
                                            setReply(event.target.value)
                                        }
                                        placeholder="Write a reply..."
                                        className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-500"
                                    />
                                    <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90">
                                        Send
                                    </button>
                                </form>
                            </div>
                        </div>
                    </section>
                </>
            );
        }

        if (activeView === 'Analytics') {
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        {[
                            ['Gross sales', 'UGX 32,000,000'],
                            ['Orders completed', '248'],
                            ['Average order value', 'UGX 129,000'],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                            >
                                <p className="text-sm text-gray-500">{label}</p>
                                <p className="mt-2 text-2xl font-bold text-gray-900">
                                    {value}
                                </p>
                                <p className="mt-2 text-xs text-gray-400">
                                    Demo reporting period
                                </p>
                            </div>
                        ))}
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="font-bold text-gray-900">
                                    Store performance
                                </h3>
                                <p className="mt-1 text-xs text-gray-500">
                                    Sales over time · demo data
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {[
                                    '12 Months',
                                    '6 Months',
                                    '3 Months',
                                    '30 Days',
                                ].map((range) => (
                                    <button
                                        key={range}
                                        onClick={() => setTimeRange(range)}
                                        className={`rounded-lg px-3 py-2 text-xs font-medium ${timeRange === range ? 'bg-primary text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                                    >
                                        {range}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <SalesChart timeRange={timeRange} />
                    </section>
                </>
            );
        }

        if (activeView === 'Payments') {
            return (
                <>
                    <div className="mb-6 grid gap-4 md:grid-cols-3">
                        <div className="rounded-xl bg-primary p-6 text-white md:col-span-2">
                            <p className="text-sm text-gray-300">
                                Available balance · demo
                            </p>
                            <p className="mt-2 text-3xl font-bold">
                                UGX 8,450,000
                            </p>
                            <p className="mt-2 text-xs text-gray-300">
                                Next payout estimate: Nov 18, 2026
                            </p>
                            <button
                                onClick={() =>
                                    notify(
                                        'Payout request is a demo action; connect a payment service to enable transfers.',
                                    )
                                }
                                className="mt-5 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-100"
                            >
                                Request payout
                            </button>
                        </div>
                        <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
                            <p className="text-sm text-gray-500">
                                Paid out this month
                            </p>
                            <p className="mt-2 text-2xl font-bold text-gray-900">
                                UGX 12,600,000
                            </p>
                            <p className="mt-2 text-xs text-gray-400">
                                Across 2 payouts
                            </p>
                        </div>
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Recent transactions"
                            description="A preview of recent sales and payouts."
                        />
                        <div className="divide-y divide-gray-100">
                            {[
                                [
                                    'Nov 14 · Order #19231',
                                    'Sale',
                                    '+ UGX 1,125,000',
                                ],
                                [
                                    'Nov 13 · Payout to Mobile Money',
                                    'Payout',
                                    '− UGX 6,300,000',
                                ],
                                [
                                    'Nov 12 · Order #19227',
                                    'Sale',
                                    '+ UGX 1,230,000',
                                ],
                                [
                                    'Nov 01 · Payout to Mobile Money',
                                    'Payout',
                                    '− UGX 6,300,000',
                                ],
                            ].map(([name, type, amount]) => (
                                <div
                                    key={name}
                                    className="flex items-center justify-between gap-3 py-4"
                                >
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">
                                            {name}
                                        </p>
                                        <p className="mt-1 text-xs text-gray-500">
                                            {type} · Completed
                                        </p>
                                    </div>
                                    <span
                                        className={`text-sm font-semibold whitespace-nowrap ${amount.startsWith('+') ? 'text-green-700' : 'text-gray-700'}`}
                                    >
                                        {amount}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                </>
            );
        }

        if (activeView === 'Feedback' || activeView === 'Reviews') {
            const isFeedback = activeView === 'Feedback';
            return (
                <>
                    <div className="mb-6 grid gap-4 sm:grid-cols-3">
                        {[
                            [
                                isFeedback
                                    ? 'Customer satisfaction'
                                    : 'Store rating',
                                isFeedback ? '96%' : '4.8 / 5',
                            ],
                            ['Responses needed', '3'],
                            ['Reviews this month', '28'],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                            >
                                <p className="text-sm text-gray-500">{label}</p>
                                <p className="mt-2 text-2xl font-bold text-gray-900">
                                    {value}
                                </p>
                            </div>
                        ))}
                    </div>
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title={
                                isFeedback
                                    ? 'Customer feedback'
                                    : 'Product reviews'
                            }
                            description="Recent customer comments from your demo store."
                        />
                        {[
                            [
                                'Nadine L.',
                                '“Beautiful packaging and fast delivery. I will order again!”',
                                '★★★★★',
                                'Today',
                            ],
                            [
                                'Daniel K.',
                                '“The scent is great. Please add more size options.”',
                                '★★★★☆',
                                'Yesterday',
                            ],
                            [
                                'Sarah M.',
                                '“Product matched the description. Very happy with my purchase.”',
                                '★★★★★',
                                'Nov 11, 2026',
                            ],
                        ].map(([name, text, stars, date]) => (
                            <article
                                key={name}
                                className="border-t border-gray-100 py-5"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <p className="text-sm font-semibold text-gray-900">
                                        {name}
                                    </p>
                                    <span className="text-xs text-gray-400">
                                        {date}
                                    </span>
                                </div>
                                <p className="mt-2 text-sm text-amber-500">
                                    {stars}
                                </p>
                                <p className="mt-2 text-sm text-gray-600">
                                    {text}
                                </p>
                                <button
                                    onClick={() =>
                                        notify(
                                            'Reply feature is available in the demo inbox.',
                                        )
                                    }
                                    className="mt-3 text-xs font-medium text-gray-700 underline"
                                >
                                    Reply to customer
                                </button>
                            </article>
                        ))}
                    </section>
                </>
            );
        }

        if (activeView === 'Brokers') {
            return (
                <div className="space-y-6">
                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Broker Program Settings"
                            description={`Indicate whether you accept broker applications and choose your earnings model (platform markup cap: ${platformMarkupCap}%).`}
                        />
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                brokerSettingsForm.patch(
                                    '/seller/broker-settings',
                                    {
                                        preserveScroll: true,
                                        onSuccess: () =>
                                            notify(
                                                'Broker program settings saved.',
                                            ),
                                    },
                                );
                            }}
                            className="space-y-4"
                        >
                            <label className="flex items-center gap-3 text-sm font-medium text-gray-800">
                                <input
                                    type="checkbox"
                                    checked={
                                        brokerSettingsForm.data
                                            .is_accepting_brokers
                                    }
                                    onChange={(event) =>
                                        brokerSettingsForm.setData(
                                            'is_accepting_brokers',
                                            event.target.checked,
                                        )
                                    }
                                    className="h-4 w-4 rounded border-gray-300"
                                />
                                Accepting broker applications
                            </label>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <label className="block text-sm font-medium text-gray-700">
                                    Accepted Earnings Model
                                    <select
                                        value={
                                            brokerSettingsForm.data
                                                .broker_pricing_model
                                        }
                                        onChange={(event) =>
                                            brokerSettingsForm.setData(
                                                'broker_pricing_model',
                                                event.target.value as
                                                    | 'commission'
                                                    | 'markup'
                                                    | 'both',
                                            )
                                        }
                                        className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                                    >
                                        <option value="commission">
                                            Commission only
                                        </option>
                                        <option value="markup">
                                            Markup only
                                        </option>
                                        <option value="both">
                                            Commission + Markup
                                        </option>
                                    </select>
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    Default Commission (%)
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max="100"
                                        value={
                                            brokerSettingsForm.data
                                                .default_commission_rate
                                        }
                                        onChange={(event) =>
                                            brokerSettingsForm.setData(
                                                'default_commission_rate',
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                                    />
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    Max Markup (%)
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={platformMarkupCap}
                                        value={
                                            brokerSettingsForm.data
                                                .max_markup_percent
                                        }
                                        onChange={(event) =>
                                            brokerSettingsForm.setData(
                                                'max_markup_percent',
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal"
                                    />
                                </label>
                            </div>
                            <button
                                disabled={brokerSettingsForm.processing}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                            >
                                Save Broker Settings
                            </button>
                        </form>
                    </section>

                    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                        <SectionHeading
                            title="Broker Applications & Partners"
                            description="Approve applicants so they can sell on your behalf, or revoke existing partnerships."
                        />
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-gray-200 text-xs text-gray-500 uppercase">
                                    <tr>
                                        <th className="py-2 pr-4">Broker</th>
                                        <th className="py-2 pr-4">Pitch</th>
                                        <th className="py-2 pr-4">Status</th>
                                        <th className="py-2 pr-4">Terms</th>
                                        <th className="py-2">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {brokerApplications.map((app) => (
                                        <tr key={app.id}>
                                            <td className="py-3 pr-4">
                                                <p className="font-medium text-gray-900">
                                                    {app.brokerName}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {app.brokerEmail}
                                                </p>
                                            </td>
                                            <td className="py-3 pr-4 text-xs text-gray-600">
                                                {app.pitchNote || '—'}
                                            </td>
                                            <td className="py-3 pr-4 capitalize">
                                                {app.status}
                                            </td>
                                            <td className="py-3 pr-4 text-xs text-gray-600">
                                                {app.pricingModel
                                                    ? `${app.pricingModel} (${app.commissionRate ?? '0'}% comm / ${app.maxMarkupPercent ?? '0'}% max markup)`
                                                    : 'Pending'}
                                            </td>
                                            <td className="py-3">
                                                <div className="flex flex-wrap gap-2">
                                                    {app.status ===
                                                        'pending' && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    brokerActionForm.post(
                                                                        `/seller/brokers/${app.id}/approve`,
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                                className="rounded bg-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary/90"
                                                            >
                                                                Approve
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    brokerActionForm.post(
                                                                        `/seller/brokers/${app.id}/reject`,
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                                className="rounded border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                                            >
                                                                Reject
                                                            </button>
                                                        </>
                                                    )}
                                                    {app.status ===
                                                        'approved' && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                brokerActionForm.post(
                                                                    `/seller/brokers/${app.id}/revoke`,
                                                                    {
                                                                        preserveScroll: true,
                                                                    },
                                                                )
                                                            }
                                                            className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                                        >
                                                            Revoke
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {brokerApplications.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="py-6 text-center text-gray-500"
                                            >
                                                No broker applications yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            );
        }

        return (
            <section className="max-w-3xl rounded-xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                <SectionHeading
                    title="Store settings"
                    description="Manage the public contact details for your seller profile."
                />
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        notify('Store settings saved in this demo session.');
                    }}
                    className="space-y-5"
                >
                    <label className="block text-sm font-medium text-gray-700">
                        Store name
                        <input
                            required
                            value={storeName}
                            onChange={(event) =>
                                setStoreName(event.target.value)
                            }
                            className="mt-2 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                        />
                    </label>
                    <label className="block text-sm font-medium text-gray-700">
                        Contact email
                        <input
                            required
                            type="email"
                            value={storeEmail}
                            onChange={(event) =>
                                setStoreEmail(event.target.value)
                            }
                            className="mt-2 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                        />
                    </label>
                    <label className="block text-sm font-medium text-gray-700">
                        Phone number
                        <input
                            required
                            value={storePhone}
                            onChange={(event) =>
                                setStorePhone(event.target.value)
                            }
                            className="mt-2 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                        />
                    </label>
                    <div className="border-t border-gray-100 pt-4">
                        <p className="text-sm font-medium text-gray-700">
                            Store visibility
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                            Your store is visible to marketplace customers in
                            this demo.
                        </p>
                    </div>
                    <button className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90">
                        Save changes
                    </button>
                </form>
            </section>
        );
    };

    return (
        <>
            <Head title="Seller dashboard" />
            <div className="relative flex min-h-screen bg-gray-50">
                {sidebarOpen && (
                    <div className="fixed inset-0 z-[60] flex lg:hidden">
                        <button
                            aria-label="Close menu"
                            onClick={() => setSidebarOpen(false)}
                            className="absolute inset-0 bg-black/40"
                        />
                        <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-xl">
                            {sidebarContent}
                        </aside>
                    </div>
                )}
                {desktopSidebarOpen && (
                    <aside className="sticky top-0 hidden h-screen w-72 shrink-0 self-start overflow-y-auto border-r border-gray-200 bg-white lg:block">
                        {sidebarContent}
                    </aside>
                )}

                <main className="min-w-0 flex-1">
                    <div className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 sm:px-6">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                            <Link
                                href="/"
                                aria-label="ShopMate home"
                                className={`flex shrink-0 items-center gap-2 ${desktopSidebarOpen ? 'lg:hidden' : ''}`}
                            >
                                <img
                                    src="/images/logo.svg"
                                    alt=""
                                    className="h-7 w-7"
                                />
                                <span className="text-base font-bold text-gray-900 sm:text-lg">
                                    ShopMate
                                </span>
                                <span className="hidden rounded bg-gray-100 px-2 py-1 text-[10px] font-medium text-gray-600 md:inline">
                                    Seller Center
                                </span>
                            </Link>
                            <span
                                className={`h-8 border-l border-gray-200 ${desktopSidebarOpen ? 'hidden' : 'hidden sm:block'}`}
                            />
                            <button
                                onClick={() =>
                                    setDesktopSidebarOpen((open) => !open)
                                }
                                className="hidden rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:inline-flex"
                                aria-label={
                                    desktopSidebarOpen
                                        ? 'Collapse sidebar'
                                        : 'Expand sidebar'
                                }
                                title={
                                    desktopSidebarOpen
                                        ? 'Collapse sidebar'
                                        : 'Expand sidebar'
                                }
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                            <button
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:hidden"
                                aria-label="Open menu"
                                aria-expanded={sidebarOpen}
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                </svg>
                            </button>
                            <div className="hidden min-w-0 border-l border-gray-200 pl-3 sm:block">
                                <p className="truncate text-sm font-semibold text-gray-900">
                                    {activeView}
                                </p>
                                <p className="hidden text-xs text-gray-500 lg:block">
                                    Welcome back, {sellerName}
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                            <Link
                                href="/"
                                className="flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 sm:gap-2 sm:px-3 sm:text-sm"
                            >
                                <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={1.8}
                                        d="M15 18l-6-6 6-6M9 12h12"
                                    />
                                </svg>
                                <span className="hidden sm:inline">
                                    Storefront
                                </span>
                            </Link>
                            <button
                                onClick={() =>
                                    notify(
                                        'You’re all caught up on notifications.',
                                    )
                                }
                                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                                aria-label="Notifications"
                            >
                                <svg
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={1.8}
                                        d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3C7.7 6.2 6 8.4 6 11v3.2c0 .5-.2 1.1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                    />
                                </svg>
                            </button>
                            <WorkspaceProfileMenu />
                        </div>
                    </div>
                    <div className="p-4 sm:p-6 lg:p-8">
                        {activeView === 'Overview' && (
                            <div className="mb-6 rounded-xl bg-gradient-to-r from-gray-900 to-gray-700 p-5 text-white sm:p-7">
                                <p className="text-sm text-gray-300">
                                    Your store at a glance
                                </p>
                                <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
                                    Welcome back, {sellerName}
                                </h1>
                                <p className="mt-2 text-sm text-gray-300">
                                    Here’s what’s happening with {storeName}{' '}
                                    today.
                                </p>
                            </div>
                        )}
                        {renderView()}
                    </div>
                </main>

                {toast && (
                    <div
                        role="status"
                        className="fixed right-5 bottom-5 z-[80] max-w-sm rounded-lg bg-primary px-4 py-3 text-sm text-white shadow-xl"
                    >
                        {toast}
                    </div>
                )}

                {productModalOpen && (
                    <div
                        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
                        onClick={() => setProductModalOpen(false)}
                    >
                        <section
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="add-product-heading"
                            className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl sm:p-6"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <div className="mb-5 flex items-start justify-between">
                                <div>
                                    <h2
                                        id="add-product-heading"
                                        className="text-lg font-bold text-gray-900"
                                    >
                                        Add a product
                                    </h2>
                                    <p className="mt-1 text-sm text-gray-500">
                                        Create a listing for Operations to
                                        review.
                                    </p>
                                </div>
                                <button
                                    onClick={() => setProductModalOpen(false)}
                                    className="rounded p-1 text-gray-500 hover:bg-gray-100"
                                    aria-label="Close"
                                >
                                    ✕
                                </button>
                            </div>
                            <form onSubmit={addProduct} className="space-y-4">
                                <label className="block text-sm font-medium text-gray-700">
                                    Product name
                                    <input
                                        required
                                        maxLength={255}
                                        value={productForm.data.name}
                                        onChange={(event) =>
                                            productForm.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                                    />
                                </label>
                                {productForm.errors.name && (
                                    <p className="text-sm text-red-600">
                                        {productForm.errors.name}
                                    </p>
                                )}
                                <label className="block text-sm font-medium text-gray-700">
                                    Price (UGX)
                                    <input
                                        required
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        value={productForm.data.price}
                                        onChange={(event) =>
                                            productForm.setData(
                                                'price',
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                                    />
                                </label>
                                {productForm.errors.price && (
                                    <p className="text-sm text-red-600">
                                        {productForm.errors.price}
                                    </p>
                                )}
                                <label className="block text-sm font-medium text-gray-700">
                                    Description
                                    <textarea
                                        maxLength={5000}
                                        value={productForm.data.description}
                                        onChange={(event) =>
                                            productForm.setData(
                                                'description',
                                                event.target.value,
                                            )
                                        }
                                        className="mt-1.5 block min-h-24 w-full rounded-lg border border-gray-200 px-3 py-2.5 font-normal outline-none focus:border-gray-500"
                                    />
                                </label>
                                {productForm.errors.description && (
                                    <p className="text-sm text-red-600">
                                        {productForm.errors.description}
                                    </p>
                                )}
                                <p className="text-xs text-gray-500">
                                    New products are submitted for review before
                                    they appear in the marketplace.
                                </p>
                                <div className="flex justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setProductModalOpen(false)
                                        }
                                        className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        disabled={productForm.processing}
                                        className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                                    >
                                        {productForm.processing
                                            ? 'Submitting…'
                                            : 'Submit for review'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    </div>
                )}
            </div>
        </>
    );
}
