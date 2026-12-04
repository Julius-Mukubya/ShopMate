import { Head, Link, useForm } from '@inertiajs/react';
import {
    Handshake,
    LayoutDashboard,
    ReceiptText,
    Store,
    Tag,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import Carousel from '@/components/marketplace/carousel';
import {
    assignCovers,
    FeaturedShopCard,
} from '@/components/marketplace/shop-cards';
import type { DirectoryShop } from '@/components/marketplace/shop-cards';
import { useAccount } from '@/components/navigation/account-links';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Badge,
    orderTone,
    paymentTone,
    SalesChart,
    Stat,
} from '@/components/workspace/ui';
import type { Trend } from '@/components/workspace/ui';
import WorkspaceShell from '@/components/workspace/workspace-shell';

import {
    brokerListingHref,
    calculateBrokerPrice,
    earningsByCurrency,
    formatBrokerMoney as formatMoney,
    listingRestriction,
    listingStatusAction,
    markupLimit,
    pricingModelLabel,
    supplierApplicationAction,
} from '@/lib/broker';
import { Errors, inputClass, label } from '@/lib/shop';
import type {
    AvailableProduct,
    BrokerApplicationItem,
    BrokerListingItem,
    BrokerOrderItem,
    OpenSupplier,
} from '@/types/broker';

type BrokerTab =
    | 'Overview'
    | 'Open Suppliers'
    | 'My Applications'
    | 'My Listings'
    | 'Orders & Earnings';

const tabIcons = {
    Overview: LayoutDashboard,
    'Open Suppliers': Store,
    'My Applications': Handshake,
    'My Listings': Tag,
    'Orders & Earnings': ReceiptText,
} satisfies Record<BrokerTab, unknown>;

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
    earningsTrend: Trend;
};

function matchesSearch(query: string, ...terms: (string | null | undefined)[]) {
    return terms.some((term) =>
        term?.toLowerCase().includes(query.trim().toLowerCase()),
    );
}

function categoryChoices(categories: (string | null | undefined)[]) {
    return [
        ...new Set(categories.map((category) => category || 'uncategorized')),
    ].sort();
}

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
    earningsTrend,
}: Props) {
    const { user } = useAccount();
    const [activeTab, setActiveTab] = useState<BrokerTab>('Overview');
    const [selectedSellerId, setSelectedSellerId] = useState<number | null>(
        null,
    );
    const [selectedProductId, setSelectedProductId] = useState<number | null>(
        null,
    );
    const [supplierSearch, setSupplierSearch] = useState('');
    const [supplierCategory, setSupplierCategory] = useState('');
    const [productSearch, setProductSearch] = useState('');
    const [productSupplier, setProductSupplier] = useState('');
    const [productCategory, setProductCategory] = useState('');
    const [shareUrl, setShareUrl] = useState('');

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
    const earnings = earningsByCurrency(orders);
    const paidSummary =
        earnings
            .map(({ currency, paid }) => formatMoney(paid, currency))
            .join(' · ') || formatMoney(0);
    const pendingSummary =
        earnings
            .map(({ currency, pending }) => formatMoney(pending, currency))
            .join(' · ') || formatMoney(0);
    const suppliersById = new Map(
        openSuppliers.map((supplier) => [supplier.sellerId, supplier]),
    );
    const listingsByProduct = new Map(
        listings.map((listing) => [listing.productId, listing]),
    );
    const productsById = new Map(
        availableProducts.map((product) => [product.id, product]),
    );
    const productSuppliers = new Map(
        availableProducts.map((product) => [
            product.sellerId,
            suppliersById.get(product.sellerId)?.businessName ??
                product.sellerName,
        ]),
    );
    const categoryFor = (product: AvailableProduct) =>
        product.category ??
        suppliersById.get(product.sellerId)?.category ??
        'uncategorized';
    const filteredSuppliers = openSuppliers.filter(
        (supplier) =>
            (!supplierCategory ||
                (supplier.category || 'uncategorized') === supplierCategory) &&
            matchesSearch(
                supplierSearch,
                supplier.businessName,
                supplier.sellerName,
                supplier.location,
                supplier.description,
            ),
    );
    const filteredProducts = availableProducts.filter(
        (product) =>
            (!productSupplier ||
                String(product.sellerId) === productSupplier) &&
            (!productCategory || categoryFor(product) === productCategory) &&
            matchesSearch(
                productSearch,
                product.name,
                product.description,
                productSuppliers.get(product.sellerId),
            ),
    );
    const selectedProduct =
        selectedProductId === null
            ? undefined
            : productsById.get(selectedProductId);
    const selectedListing =
        selectedProductId === null
            ? undefined
            : listingsByProduct.get(selectedProductId);
    const selectedSupplier =
        selectedSellerId === null
            ? undefined
            : suppliersById.get(selectedSellerId);
    const restriction = listingRestriction(selectedProduct, selectedListing);
    const calculator = selectedProduct
        ? calculateBrokerPrice(selectedProduct, listingForm.data.markup_percent)
        : null;

    const submitApplication = (event: FormEvent) => {
        event.preventDefault();
        if (
            applyForm.processing ||
            !selectedSupplier ||
            selectedSupplier.sellerId === user?.id ||
            !supplierApplicationAction(selectedSupplier).allowed
        )
            return;
        applyForm.post('/broker/applications', {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedSellerId(null);
                applyForm.reset();
            },
        });
    };

    const openListing = (
        product: AvailableProduct,
        listing?: BrokerListingItem,
    ) => {
        if (listingRestriction(product, listing)) return;
        listingForm.clearErrors();
        listingForm.setData({
            product_id: product.id,
            markup_percent: String(listing?.markupPercent ?? '0'),
        });
        setSelectedProductId(product.id);
    };

    const submitListing = (event: FormEvent) => {
        event.preventDefault();
        if (listingForm.processing || restriction || calculator === null)
            return;
        listingForm.post('/broker/listings', {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedProductId(null);
                listingForm.reset();
            },
        });
    };

    const toggleListingStatus = (listing: BrokerListingItem) => {
        const nextStatus = listingStatusAction(
            listing,
            productsById.get(listing.productId),
        );
        if (statusForm.processing || !nextStatus) return;
        statusForm.clearErrors();
        statusForm.transform(() => ({ status: nextStatus }));
        statusForm.patch(`/broker/listings/${listing.id}`, {
            preserveScroll: true,
        });
    };

    const copyListing = async (listing: BrokerListingItem) => {
        const url = new URL(
            brokerListingHref(listing.productId, listing.id),
            window.location.origin,
        ).href;
        try {
            await navigator.clipboard.writeText(url);
            toast.success('Broker offer link copied');
        } catch {
            setShareUrl(url);
        }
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
        window.scrollTo({ top: 0 });
    };

    const pendingApps = applications.filter((a) => a.status === 'pending');

    return (
        <WorkspaceShell
            workspace="Broker"
            items={tabs.map((tab) => ({
                id: tab,
                label: tab,
                icon: tabIcons[tab],
                badge:
                    tab === 'My Applications' ? pendingApps.length : undefined,
            }))}
            active={activeTab}
            onSelect={selectTab}
            title={
                activeTab === 'Overview'
                    ? `Welcome back, ${brokerName.split(' ')[0]}`
                    : activeTab
            }
            subtitle={
                activeTab === 'Overview' ? `Broker · ${brokerEmail}` : undefined
            }
        >
            <Head title="Broker dashboard — ShopMate" />
            <div className="space-y-6">
                {activeTab === 'Overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                            <Stat
                                icon={Wallet}
                                label="Paid earnings"
                                value={paidSummary}
                                note="Your markup on paid orders"
                                onClick={() => selectTab('Orders & Earnings')}
                            />
                            <Stat
                                icon={Tag}
                                label="Active listings"
                                value={String(activeListings.length)}
                                note={`${listings.length} listings in all`}
                                onClick={() => selectTab('My Listings')}
                            />
                            <Stat
                                icon={Handshake}
                                label="Partner shops"
                                value={String(approvedApps.length)}
                                note={
                                    pendingApps.length > 0
                                        ? `${pendingApps.length} waiting for an answer`
                                        : 'Shops that approved you'
                                }
                                onClick={() => selectTab('My Applications')}
                            />
                            <Stat
                                icon={Store}
                                label="Open shops"
                                value={String(openSuppliers.length)}
                                note="Accepting new brokers"
                                onClick={() => selectTab('Open Suppliers')}
                            />
                        </div>

                        <SalesChart
                            trend={earningsTrend}
                            title="Earnings, last 14 days"
                            note="Your markup on paid orders"
                        />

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
                                            Shops open to brokers. Resell their
                                            products and earn your markup.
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
                                                    shopCovers.get(shop.id) ??
                                                    null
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
                                Browse suppliers accepting applications, submit
                                your pitch, and once approved by the seller,
                                list their approved products under their
                                accepted earnings model (platform markup cap:{' '}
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
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="space-y-1 text-sm font-medium">
                                <span>Search suppliers</span>
                                <Input
                                    type="search"
                                    value={supplierSearch}
                                    onChange={(event) =>
                                        setSupplierSearch(event.target.value)
                                    }
                                    placeholder="Shop name or location"
                                />
                            </label>
                            <label className="space-y-1 text-sm font-medium">
                                <span>Supplier category</span>
                                <select
                                    className={inputClass}
                                    value={supplierCategory}
                                    onChange={(event) =>
                                        setSupplierCategory(event.target.value)
                                    }
                                >
                                    <option value="">All categories</option>
                                    {categoryChoices(
                                        openSuppliers.map(
                                            (supplier) => supplier.category,
                                        ),
                                    ).map((category) => (
                                        <option key={category} value={category}>
                                            {label(
                                                category.replaceAll('-', ' '),
                                            )}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        {filteredSuppliers.length === 0 ? (
                            <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
                                {openSuppliers.length === 0
                                    ? 'No suppliers are currently accepting broker applications.'
                                    : 'No suppliers match your filters.'}
                            </p>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2">
                                {filteredSuppliers.map((supplier) => {
                                    const action =
                                        supplierApplicationAction(supplier);
                                    const ownShop =
                                        supplier.sellerId === user?.id;
                                    return (
                                        <div
                                            key={supplier.sellerId}
                                            className="rounded-xl border border-gray-200 bg-white p-5"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h3 className="font-semibold text-gray-900">
                                                        {supplier.businessName}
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
                                                    {supplier.maxMarkupPercent ===
                                                    null
                                                        ? '—'
                                                        : `${supplier.maxMarkupPercent}%`}
                                                </span>
                                                <span>
                                                    Min Order:{' '}
                                                    {formatMoney(
                                                        supplier.minOrderValue,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="mt-4">
                                                {!action.allowed || ownShop ? (
                                                    <span className="inline-flex rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 capitalize">
                                                        {ownShop
                                                            ? 'Your shop'
                                                            : action.label}
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            applyForm.clearErrors();
                                                            setSelectedSellerId(
                                                                supplier.sellerId,
                                                            );
                                                            applyForm.setData({
                                                                seller_id:
                                                                    supplier.sellerId,
                                                                pitch_note: '',
                                                            });
                                                        }}
                                                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
                                                    >
                                                        {action.label}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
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
                                        <th className="px-4 py-3">Supplier</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Terms</th>
                                        <th className="px-4 py-3">
                                            Review Note
                                        </th>
                                        <th className="px-4 py-3">Date</th>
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
                                                No applications submitted yet.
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
                                Available Products
                            </h2>
                            <div className="mt-3 grid gap-3 md:grid-cols-3">
                                <label className="space-y-1 text-sm font-medium">
                                    <span>Search available products</span>
                                    <Input
                                        type="search"
                                        value={productSearch}
                                        onChange={(event) =>
                                            setProductSearch(event.target.value)
                                        }
                                        placeholder="Product or supplier name"
                                    />
                                </label>
                                <label className="space-y-1 text-sm font-medium">
                                    <span>Supplier</span>
                                    <select
                                        className={inputClass}
                                        value={productSupplier}
                                        onChange={(event) =>
                                            setProductSupplier(
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">All suppliers</option>
                                        {[...productSuppliers].map(
                                            ([id, name]) => (
                                                <option key={id} value={id}>
                                                    {name}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </label>
                                <label className="space-y-1 text-sm font-medium">
                                    <span>Category</span>
                                    <select
                                        className={inputClass}
                                        value={productCategory}
                                        onChange={(event) =>
                                            setProductCategory(
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">All categories</option>
                                        {categoryChoices(
                                            availableProducts.map(categoryFor),
                                        ).map((category) => (
                                            <option
                                                key={category}
                                                value={category}
                                            >
                                                {label(
                                                    category.replaceAll(
                                                        '-',
                                                        ' ',
                                                    ),
                                                )}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {filteredProducts.map((product) => {
                                    const listing = listingsByProduct.get(
                                        product.id,
                                    );
                                    const unavailable = listingRestriction(
                                        product,
                                        listing,
                                    );
                                    return (
                                        <div
                                            key={product.id}
                                            className="rounded-xl border border-gray-200 bg-white p-4"
                                        >
                                            <h3 className="font-semibold">
                                                {product.name}
                                            </h3>
                                            <p className="text-xs text-gray-500">
                                                {productSuppliers.get(
                                                    product.sellerId,
                                                )}
                                            </p>
                                            <p className="mt-2 text-sm font-bold">
                                                Base:{' '}
                                                {formatMoney(product.basePrice)}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-600">
                                                Model:{' '}
                                                {pricingModelLabel(
                                                    product.pricingModel,
                                                )}{' '}
                                                • Max Markup:{' '}
                                                {markupLimit(product) === null
                                                    ? '—'
                                                    : `${markupLimit(product)}%`}
                                            </p>
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={Boolean(unavailable)}
                                                aria-describedby={
                                                    unavailable
                                                        ? `listing-restriction-${product.id}`
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    openListing(
                                                        product,
                                                        listing,
                                                    )
                                                }
                                                className="mt-3"
                                            >
                                                {listing
                                                    ? 'Edit Markup'
                                                    : 'Create Listing'}
                                            </Button>
                                            {unavailable && (
                                                <p
                                                    id={`listing-restriction-${product.id}`}
                                                    className="mt-2 text-xs text-gray-600"
                                                >
                                                    {unavailable}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                                {filteredProducts.length === 0 && (
                                    <p className="text-sm text-gray-500">
                                        {availableProducts.length === 0
                                            ? 'Products appear here after a supplier approves your application.'
                                            : 'No products match your filters.'}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div>
                            <h2 className="text-lg font-bold">My Listings</h2>
                            <Errors errors={statusForm.errors} />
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
                                        {listings.map((listing) => {
                                            const product = productsById.get(
                                                listing.productId,
                                            );
                                            const unavailable =
                                                listingRestriction(
                                                    product,
                                                    listing,
                                                );
                                            const nextStatus =
                                                listingStatusAction(
                                                    listing,
                                                    product,
                                                );
                                            return (
                                                <tr key={listing.id}>
                                                    <td className="px-4 py-3 font-medium">
                                                        {listing.productName}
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
                                                        {listing.markupPercent}%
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
                                                        <div className="flex min-w-44 flex-wrap gap-2">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                disabled={Boolean(
                                                                    unavailable,
                                                                )}
                                                                aria-describedby={
                                                                    unavailable
                                                                        ? `listing-action-${listing.id}`
                                                                        : undefined
                                                                }
                                                                onClick={() =>
                                                                    product &&
                                                                    openListing(
                                                                        product,
                                                                        listing,
                                                                    )
                                                                }
                                                            >
                                                                Edit Markup
                                                            </Button>
                                                            {nextStatus && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    disabled={
                                                                        statusForm.processing
                                                                    }
                                                                    onClick={() =>
                                                                        toggleListingStatus(
                                                                            listing,
                                                                        )
                                                                    }
                                                                >
                                                                    {nextStatus ===
                                                                    'paused'
                                                                        ? 'Pause'
                                                                        : 'Activate'}
                                                                </Button>
                                                            )}
                                                            {listing.status ===
                                                                'active' && (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() =>
                                                                        void copyListing(
                                                                            listing,
                                                                        )
                                                                    }
                                                                >
                                                                    Copy
                                                                    Shareable
                                                                    Link
                                                                </Button>
                                                            )}
                                                        </div>
                                                        {unavailable && (
                                                            <p
                                                                id={`listing-action-${listing.id}`}
                                                                className="mt-2 text-xs text-gray-600"
                                                            >
                                                                {unavailable}
                                                            </p>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {listings.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-4 py-6 text-center text-gray-500"
                                                >
                                                    No listings yet.
                                                </td>
                                            </tr>
                                        )}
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
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            <Stat
                                icon={Wallet}
                                label="Paid Earnings"
                                value={paidSummary}
                                note="Gross broker earnings on paid orders"
                            />
                            <Stat
                                icon={ReceiptText}
                                label="Pending Payment"
                                value={pendingSummary}
                                note="Estimated earnings awaiting payment"
                            />
                            <div className="rounded-2xl border border-line bg-white p-4">
                                <Badge tone="amber">Coming soon</Badge>
                                <h2 className="mt-2 font-semibold">Payouts</h2>
                                <p className="mt-1 text-sm text-muted-ink">
                                    Broker earnings are tracked here.
                                    Withdrawals are paused.
                                </p>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Order</th>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-4 py-3">Seller</th>
                                        <th className="px-4 py-3">Buyer</th>
                                        <th className="px-4 py-3">Gross</th>
                                        <th className="px-4 py-3">
                                            Your Earning
                                        </th>
                                        <th className="px-4 py-3">Payment</th>
                                        <th className="px-4 py-3">
                                            Fulfillment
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
                                            <td className="px-4 py-3">
                                                <Badge
                                                    tone={paymentTone(
                                                        order.paymentStatus,
                                                    )}
                                                >
                                                    {order.paymentStatus ===
                                                    'successful'
                                                        ? 'Paid'
                                                        : label(
                                                              order.paymentStatus,
                                                          )}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    tone={orderTone(
                                                        order.status,
                                                    )}
                                                >
                                                    {label(order.status)}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))}
                                    {orders.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={8}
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
            </div>

            <Dialog
                open={selectedSupplier !== undefined}
                onOpenChange={(open) => {
                    if (!open && !applyForm.processing)
                        setSelectedSellerId(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Apply to Broker</DialogTitle>
                        <DialogDescription>
                            {selectedSupplier?.businessName}
                        </DialogDescription>
                    </DialogHeader>
                    <form className="space-y-4" onSubmit={submitApplication}>
                        <label className="block text-sm font-medium">
                            Pitch / Experience Note
                            <textarea
                                value={applyForm.data.pitch_note}
                                onChange={(event) =>
                                    applyForm.setData(
                                        'pitch_note',
                                        event.target.value,
                                    )
                                }
                                placeholder="Share your sales channels or target buyers"
                                className={`${inputClass} mt-2 min-h-24`}
                            />
                        </label>
                        <Errors errors={applyForm.errors} />
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={applyForm.processing}
                                onClick={() => setSelectedSellerId(null)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={applyForm.processing}
                            >
                                Submit Application
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={selectedProduct !== undefined}
                onOpenChange={(open) => {
                    if (!open && !listingForm.processing)
                        setSelectedProductId(null);
                }}
            >
                {selectedProduct && (
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>
                                {selectedListing
                                    ? 'Edit Markup'
                                    : 'Create Listing'}
                            </DialogTitle>
                            <DialogDescription>
                                {selectedProduct.name} ·{' '}
                                {selectedProduct.sellerName}
                            </DialogDescription>
                        </DialogHeader>
                        <form className="space-y-4" onSubmit={submitListing}>
                            <dl className="text-sm">
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-ink">
                                        Base Price
                                    </dt>
                                    <dd className="font-semibold">
                                        {formatMoney(selectedProduct.basePrice)}
                                    </dd>
                                </div>
                            </dl>
                            <label className="block text-sm font-medium">
                                Markup % (0% –{' '}
                                {markupLimit(selectedProduct) ?? 0}%)
                                <Input
                                    className="mt-2"
                                    type="number"
                                    required
                                    step="0.01"
                                    min={0}
                                    max={markupLimit(selectedProduct) ?? 0}
                                    value={listingForm.data.markup_percent}
                                    onChange={(event) =>
                                        listingForm.setData(
                                            'markup_percent',
                                            event.target.value,
                                        )
                                    }
                                />
                            </label>
                            <dl
                                aria-live="polite"
                                className="space-y-2 rounded-lg bg-page p-3 text-sm"
                            >
                                <div className="flex justify-between gap-2">
                                    <dt>Final Buyer Price</dt>
                                    <dd className="font-semibold">
                                        {formatMoney(
                                            calculator?.buyerPrice ?? null,
                                        )}
                                    </dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt>Estimated Gross Earning / Unit</dt>
                                    <dd className="font-semibold text-green-700">
                                        {formatMoney(
                                            calculator?.grossEarning ?? null,
                                        )}
                                    </dd>
                                </div>
                            </dl>
                            {selectedListing?.status === 'paused' && (
                                <p className="text-sm text-muted-ink">
                                    Saving will activate this paused listing.
                                </p>
                            )}
                            {restriction && (
                                <p className="text-sm text-red-700">
                                    {restriction}
                                </p>
                            )}
                            <Errors errors={listingForm.errors} />
                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={listingForm.processing}
                                    onClick={() => setSelectedProductId(null)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        listingForm.processing ||
                                        Boolean(restriction) ||
                                        calculator === null
                                    }
                                >
                                    Save Listing
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                )}
            </Dialog>

            <Dialog
                open={shareUrl !== ''}
                onOpenChange={(open) => {
                    if (!open) setShareUrl('');
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Share Broker Offer</DialogTitle>
                        <DialogDescription>
                            Select the link and copy it to share this offer.
                        </DialogDescription>
                    </DialogHeader>
                    <Input
                        aria-label="Shareable broker offer link"
                        readOnly
                        value={shareUrl}
                        onFocus={(event) => event.target.select()}
                    />
                </DialogContent>
            </Dialog>
        </WorkspaceShell>
    );
}
