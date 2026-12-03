import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import Carousel from '@/components/marketplace/carousel';
import {
    assignCovers,
    FeaturedShopCard,
} from '@/components/marketplace/shop-cards';
import type { DirectoryShop } from '@/components/marketplace/shop-cards';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';

type BrokerTab =
    | 'Overview'
    | 'Open Suppliers'
    | 'My Applications'
    | 'My Listings'
    | 'Orders & Earnings';

type OpenSupplier = {
    sellerId: number;
    businessName: string;
    sellerName: string;
    category: string | null;
    location: string | null;
    description: string | null;
    pricingModel: 'commission' | 'markup' | 'both';
    defaultCommissionRate: string;
    maxMarkupPercent: string;
    minOrderValue: string;
    applicationStatus: string | null;
};

type BrokerApplicationItem = {
    id: number;
    sellerId: number;
    sellerName: string;
    businessName: string;
    status: 'pending' | 'approved' | 'rejected' | 'revoked';
    pricingModel: 'commission' | 'markup' | 'both' | null;
    commissionRate: string | null;
    maxMarkupPercent: string | null;
    pitchNote: string | null;
    reviewNote: string | null;
    createdAt: string | null;
};

type AvailableProduct = {
    id: number;
    sellerId: number;
    sellerName: string;
    name: string;
    description: string | null;
    basePrice: string;
    pricingModel: 'commission' | 'markup' | 'both';
    commissionRate: string;
    maxMarkupPercent: string;
};

type BrokerListingItem = {
    id: number;
    productId: number;
    productName: string;
    sellerName: string;
    basePrice: string;
    markupPercent: string;
    listingPrice: string;
    status: 'active' | 'paused' | 'suspended';
};

type BrokerOrderItem = {
    id: number;
    orderNumber: string;
    productName: string;
    sellerName: string;
    buyerName: string;
    quantity: number;
    grossAmount: string;
    brokerEarningAmount: string;
    currency: string;
    status: string;
    paymentStatus: string;
    createdAt: string | null;
};

type Props = {
    brokerName: string;
    /** Up to four shops open to brokers, best first. */
    discoverShops: DirectoryShop[];
    brokerEmail: string;
    platformMarkupCap: number;
    openSuppliers: OpenSupplier[];
    applications: BrokerApplicationItem[];
    availableProducts: AvailableProduct[];
    listings: BrokerListingItem[];
    orders: BrokerOrderItem[];
};

const formatMoney = (amount: string | number, currency = 'UGX') => {
    const value = typeof amount === 'string' ? Number(amount) : amount;

    return `${currency} ${Number.isFinite(value) ? value.toLocaleString() : '0'}`;
};

const pricingModelLabel = (model: string | null) => {
    switch (model) {
        case 'commission':
            return 'Old commission terms (paused)';
        case 'markup':
        case 'both':
            return 'Earn from markup';
        default:
            return 'Pending terms';
    }
};

export default function BrokerDashboard({
    brokerName,
    discoverShops,
    brokerEmail,
    platformMarkupCap,
    openSuppliers,
    applications,
    availableProducts,
    listings,
    orders,
}: Props) {
    const [activeTab, setActiveTab] = useState<BrokerTab>('Overview');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
    const [selectedSellerId, setSelectedSellerId] = useState<number | null>(
        null,
    );
    const [selectedProduct, setSelectedProduct] =
        useState<AvailableProduct | null>(null);

    const applyForm = useForm({
        seller_id: 0,
        pitch_note: '',
    });

    const listingForm = useForm({
        product_id: 0,
        markup_percent: '0',
    });

    const statusForm = useForm({
        status: 'active',
    });

    const shopCovers = assignCovers(discoverShops);
    const approvedApps = applications.filter((a) => a.status === 'approved');
    const activeListings = listings.filter((l) => l.status === 'active');
    const paidEarnings = orders
        .filter((o) => o.paymentStatus === 'successful')
        .reduce((sum, o) => sum + Number(o.brokerEarningAmount), 0);

    const submitApplication = (event: FormEvent) => {
        event.preventDefault();
        applyForm.post('/broker/applications', {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedSellerId(null);
                applyForm.reset();
            },
        });
    };

    const submitListing = (event: FormEvent) => {
        event.preventDefault();
        listingForm.post('/broker/listings', {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedProduct(null);
                listingForm.reset();
            },
        });
    };

    const toggleListingStatus = (listing: BrokerListingItem) => {
        const nextStatus = listing.status === 'active' ? 'paused' : 'active';
        statusForm.transform(() => ({ status: nextStatus }));
        statusForm.patch(`/broker/listings/${listing.id}`, {
            preserveScroll: true,
        });
    };

    const tabs: BrokerTab[] = [
        'Overview',
        'Open Suppliers',
        'My Applications',
        'My Listings',
        'Orders & Earnings',
    ];

    const selectTab = (tab: BrokerTab) => {
        setActiveTab(tab);
        setSidebarOpen(false);
    };

    const sidebarContent = (
        <div className="p-5">
            <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className="mb-5 flex items-center gap-3 border-b border-gray-100 px-2 pb-5"
            >
                <img src="/images/logo.svg" alt="" className="h-8 w-8" />
                <div>
                    <span className="block text-base font-bold text-gray-900">
                        ShopMate
                    </span>
                    <span className="text-xs text-gray-500">
                        Broker Workspace
                    </span>
                </div>
            </Link>
            <nav className="space-y-1" aria-label="Broker navigation">
                {tabs.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        onClick={() => selectTab(tab)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                            activeTab === tab
                                ? 'bg-primary text-white'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                    >
                        <span>{tab}</span>
                    </button>
                ))}
            </nav>
        </div>
    );

    return (
        <>
            <Head title="Broker dashboard — ShopMate" />
            <div className="relative flex min-h-screen bg-gray-50 text-gray-900">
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

                <div className="min-w-0 flex-1">
                    <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 bg-white px-3 sm:px-6">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                            <Link
                                href="/"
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
                            </Link>
                            <button
                                type="button"
                                onClick={() =>
                                    setDesktopSidebarOpen((open) => !open)
                                }
                                className="hidden rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:inline-flex"
                                aria-label={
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
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-50 lg:hidden"
                                aria-label="Open menu"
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
                                    {activeTab}
                                </p>
                                <p className="hidden text-xs text-gray-500 lg:block">
                                    {brokerName} ({brokerEmail})
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                            <Link
                                href="/"
                                className="rounded-lg px-2 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 sm:px-3 sm:text-sm"
                            >
                                Storefront
                            </Link>
                            <WorkspaceProfileMenu />
                        </div>
                    </header>

                    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
                        {activeTab === 'Overview' && (
                            <div className="space-y-6">
                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-xl border border-gray-200 bg-white p-4">
                                        <p className="text-xs font-medium text-gray-500 uppercase">
                                            Approved Partnerships
                                        </p>
                                        <p className="mt-2 text-2xl font-bold">
                                            {approvedApps.length}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-gray-200 bg-white p-4">
                                        <p className="text-xs font-medium text-gray-500 uppercase">
                                            Active Listings
                                        </p>
                                        <p className="mt-2 text-2xl font-bold">
                                            {activeListings.length}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-gray-200 bg-white p-4">
                                        <p className="text-xs font-medium text-gray-500 uppercase">
                                            Open Suppliers
                                        </p>
                                        <p className="mt-2 text-2xl font-bold">
                                            {openSuppliers.length}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-gray-200 bg-white p-4">
                                        <p className="text-xs font-medium text-gray-500 uppercase">
                                            Paid Earnings
                                        </p>
                                        <p className="mt-2 text-2xl font-bold">
                                            {formatMoney(paidEarnings)}
                                        </p>
                                    </div>
                                </div>

                                {discoverShops.length > 0 && (
                                    <section
                                        aria-labelledby="discover-shops"
                                        className="space-y-3"
                                    >
                                        <div className="flex items-baseline justify-between gap-3">
                                            <div>
                                                <h2
                                                    id="discover-shops"
                                                    className="text-lg font-bold"
                                                >
                                                    Discover local shops
                                                </h2>
                                                <p className="text-sm text-gray-500">
                                                    Shops open to brokers.
                                                    Resell their products and
                                                    earn your markup.
                                                </p>
                                            </div>
                                            <Link
                                                href="/suppliers?brokers=1"
                                                className="shrink-0 text-sm font-semibold text-primary hover:underline"
                                            >
                                                See all
                                            </Link>
                                        </div>
                                        <Carousel
                                            label="Discover local shops"
                                            size="shops"
                                        >
                                            {discoverShops.map((shop) => (
                                                <li key={shop.id}>
                                                    <FeaturedShopCard
                                                        shop={shop}
                                                        cover={
                                                            shopCovers.get(
                                                                shop.id,
                                                            ) ?? null
                                                        }
                                                        showTagline={false}
                                                    />
                                                </li>
                                            ))}
                                        </Carousel>
                                    </section>
                                )}

                                <div className="rounded-xl border border-gray-200 bg-white p-5">
                                    <h2 className="text-base font-semibold">
                                        How Brokering Works
                                    </h2>
                                    <p className="mt-1 text-sm text-gray-600">
                                        Browse suppliers accepting applications,
                                        submit your pitch, and once approved by
                                        the seller, list their approved products
                                        under their accepted earnings model
                                        (platform markup cap:{' '}
                                        {platformMarkupCap}%).
                                    </p>
                                </div>
                            </div>
                        )}

                        {activeTab === 'Open Suppliers' && (
                            <section className="space-y-4">
                                <h1 className="text-xl font-bold">
                                    Suppliers Accepting Broker Applications
                                </h1>
                                {openSuppliers.length === 0 ? (
                                    <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
                                        No suppliers are currently accepting
                                        broker applications.
                                    </p>
                                ) : (
                                    <div className="grid gap-4 md:grid-cols-2">
                                        {openSuppliers.map((supplier) => (
                                            <div
                                                key={supplier.sellerId}
                                                className="rounded-xl border border-gray-200 bg-white p-5"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h3 className="font-semibold text-gray-900">
                                                            {
                                                                supplier.businessName
                                                            }
                                                        </h3>
                                                        <p className="text-xs text-gray-500">
                                                            {supplier.location ||
                                                                'Location not set'}{' '}
                                                            •{' '}
                                                            {supplier.category ||
                                                                'General'}
                                                        </p>
                                                    </div>
                                                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                                                        {pricingModelLabel(
                                                            supplier.pricingModel,
                                                        )}
                                                    </span>
                                                </div>
                                                {supplier.description && (
                                                    <p className="mt-2 text-sm text-gray-600">
                                                        {supplier.description}
                                                    </p>
                                                )}
                                                <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-600">
                                                    <span>
                                                        Max Markup:{' '}
                                                        {
                                                            supplier.maxMarkupPercent
                                                        }
                                                        %
                                                    </span>
                                                    <span>
                                                        Min Order:{' '}
                                                        {formatMoney(
                                                            supplier.minOrderValue,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="mt-4">
                                                    {supplier.applicationStatus ===
                                                        'pending' ||
                                                    supplier.applicationStatus ===
                                                        'approved' ? (
                                                        <span className="inline-flex rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 capitalize">
                                                            Application{' '}
                                                            {
                                                                supplier.applicationStatus
                                                            }
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedSellerId(
                                                                    supplier.sellerId,
                                                                );
                                                                applyForm.setData(
                                                                    {
                                                                        seller_id:
                                                                            supplier.sellerId,
                                                                        pitch_note:
                                                                            '',
                                                                    },
                                                                );
                                                            }}
                                                            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
                                                        >
                                                            Apply to Broker
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </section>
                        )}

                        {activeTab === 'My Applications' && (
                            <section className="space-y-4">
                                <h1 className="text-xl font-bold">
                                    My Broker Applications
                                </h1>
                                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">
                                                    Supplier
                                                </th>
                                                <th className="px-4 py-3">
                                                    Status
                                                </th>
                                                <th className="px-4 py-3">
                                                    Terms
                                                </th>
                                                <th className="px-4 py-3">
                                                    Review Note
                                                </th>
                                                <th className="px-4 py-3">
                                                    Date
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {applications.map((app) => (
                                                <tr key={app.id}>
                                                    <td className="px-4 py-3 font-medium">
                                                        {app.businessName}
                                                    </td>
                                                    <td className="px-4 py-3 capitalize">
                                                        {app.status}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-gray-600">
                                                        {app.pricingModel
                                                            ? `${pricingModelLabel(app.pricingModel)} (Max Markup: ${app.maxMarkupPercent ?? '0'}%)`
                                                            : 'Pending'}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-gray-500">
                                                        {app.reviewNote || '—'}
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-gray-500">
                                                        {app.createdAt}
                                                    </td>
                                                </tr>
                                            ))}
                                            {applications.length === 0 && (
                                                <tr>
                                                    <td
                                                        colSpan={5}
                                                        className="px-4 py-6 text-center text-gray-500"
                                                    >
                                                        No applications
                                                        submitted yet.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}

                        {activeTab === 'My Listings' && (
                            <section className="space-y-6">
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Approved Supplier Products Available to
                                        List
                                    </h2>
                                    <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                        {availableProducts.map((product) => (
                                            <div
                                                key={product.id}
                                                className="rounded-xl border border-gray-200 bg-white p-4"
                                            >
                                                <h3 className="font-semibold">
                                                    {product.name}
                                                </h3>
                                                <p className="text-xs text-gray-500">
                                                    Seller: {product.sellerName}
                                                </p>
                                                <p className="mt-2 text-sm font-bold">
                                                    Base:{' '}
                                                    {formatMoney(
                                                        product.basePrice,
                                                    )}
                                                </p>
                                                <p className="mt-1 text-xs text-gray-600">
                                                    Model:{' '}
                                                    {pricingModelLabel(
                                                        product.pricingModel,
                                                    )}{' '}
                                                    • Max Markup:{' '}
                                                    {product.maxMarkupPercent}%
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedProduct(
                                                            product,
                                                        );
                                                        listingForm.setData({
                                                            product_id:
                                                                product.id,
                                                            markup_percent: '0',
                                                        });
                                                    }}
                                                    className="mt-3 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
                                                >
                                                    Create / Update Listing
                                                </button>
                                            </div>
                                        ))}
                                        {availableProducts.length === 0 && (
                                            <p className="text-sm text-gray-500">
                                                Get approved by a seller with
                                                approved products to start
                                                listing.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-lg font-bold">
                                        My Active & Paused Listings
                                    </h2>
                                    <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white">
                                        <table className="w-full text-left text-sm">
                                            <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                                                <tr>
                                                    <th className="px-4 py-3">
                                                        Product
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Seller
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Base Price
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Markup
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Listing Price
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Status
                                                    </th>
                                                    <th className="px-4 py-3">
                                                        Action
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {listings.map((listing) => (
                                                    <tr key={listing.id}>
                                                        <td className="px-4 py-3 font-medium">
                                                            {
                                                                listing.productName
                                                            }
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {listing.sellerName}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {formatMoney(
                                                                listing.basePrice,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {
                                                                listing.markupPercent
                                                            }
                                                            %
                                                        </td>
                                                        <td className="px-4 py-3 font-semibold">
                                                            {formatMoney(
                                                                listing.listingPrice,
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 capitalize">
                                                            {listing.status}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {listing.status !==
                                                                'suspended' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleListingStatus(
                                                                            listing,
                                                                        )
                                                                    }
                                                                    className="rounded border border-gray-200 px-2.5 py-1 text-xs font-medium hover:bg-gray-50"
                                                                >
                                                                    {listing.status ===
                                                                    'active'
                                                                        ? 'Pause'
                                                                        : 'Activate'}
                                                                </button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </section>
                        )}

                        {activeTab === 'Orders & Earnings' && (
                            <section className="space-y-4">
                                <h1 className="text-xl font-bold">
                                    Attributed Orders & Earnings
                                </h1>
                                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">
                                                    Order
                                                </th>
                                                <th className="px-4 py-3">
                                                    Product
                                                </th>
                                                <th className="px-4 py-3">
                                                    Seller
                                                </th>
                                                <th className="px-4 py-3">
                                                    Buyer
                                                </th>
                                                <th className="px-4 py-3">
                                                    Gross
                                                </th>
                                                <th className="px-4 py-3">
                                                    Your Earning
                                                </th>
                                                <th className="px-4 py-3">
                                                    Payment
                                                </th>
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
                                                    <td className="px-4 py-3">
                                                        {order.sellerName}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {order.buyerName}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {formatMoney(
                                                            order.grossAmount,
                                                            order.currency,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 font-semibold text-green-700">
                                                        {formatMoney(
                                                            order.brokerEarningAmount,
                                                            order.currency,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 capitalize">
                                                        {order.paymentStatus}
                                                    </td>
                                                </tr>
                                            ))}
                                            {orders.length === 0 && (
                                                <tr>
                                                    <td
                                                        colSpan={7}
                                                        className="px-4 py-6 text-center text-gray-500"
                                                    >
                                                        No brokered orders yet.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}
                    </main>
                </div>

                {selectedSellerId !== null && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                        <form
                            onSubmit={submitApplication}
                            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
                        >
                            <h2 className="text-lg font-bold">
                                Apply to Broker
                            </h2>
                            <label className="block text-sm font-medium text-gray-700">
                                Pitch / Experience Note
                                <textarea
                                    value={applyForm.data.pitch_note}
                                    onChange={(e) =>
                                        applyForm.setData(
                                            'pitch_note',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Share your sales channels or target buyers..."
                                    className="mt-1.5 block min-h-24 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                />
                            </label>
                            {applyForm.errors.seller_id && (
                                <p className="text-sm text-red-600">
                                    {applyForm.errors.seller_id}
                                </p>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedSellerId(null)}
                                    className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    disabled={applyForm.processing}
                                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
                                >
                                    Submit Application
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {selectedProduct !== null && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                        <form
                            onSubmit={submitListing}
                            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
                        >
                            <h2 className="text-lg font-bold">
                                List {selectedProduct.name}
                            </h2>
                            <p className="text-xs text-gray-500">
                                Base price:{' '}
                                {formatMoney(selectedProduct.basePrice)} •
                                Model:{' '}
                                {pricingModelLabel(
                                    selectedProduct.pricingModel,
                                )}
                            </p>
                            <label className="block text-sm font-medium text-gray-700">
                                Markup % (Max:{' '}
                                {selectedProduct.pricingModel === 'commission'
                                    ? '0'
                                    : selectedProduct.maxMarkupPercent}
                                %)
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max={
                                        selectedProduct.pricingModel ===
                                        'commission'
                                            ? 0
                                            : Number(
                                                  selectedProduct.maxMarkupPercent,
                                              )
                                    }
                                    value={listingForm.data.markup_percent}
                                    onChange={(e) =>
                                        listingForm.setData(
                                            'markup_percent',
                                            e.target.value,
                                        )
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                />
                            </label>
                            {listingForm.errors.markup_percent && (
                                <p className="text-sm text-red-600">
                                    {listingForm.errors.markup_percent}
                                </p>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedProduct(null)}
                                    className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    disabled={listingForm.processing}
                                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white"
                                >
                                    Save Listing
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </>
    );
}
