import { Link } from '@inertiajs/react';
import { CircleAlert, Package, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { displayCategory, productPhoto } from '@/components/broker/catalogue';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import { SearchField } from '@/components/broker/ui';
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
import { Badge } from '@/components/workspace/ui';
import { sampleBrokerProducts } from '@/data/sampleBrokerProducts';
import type { SampleBrokerProduct } from '@/data/sampleBrokerProducts';
import {
    calculateBrokerPrice,
    formatBrokerMoney as money,
    listingRestriction,
    markupLimit,
    parseDecimal,
} from '@/lib/broker';
import type { AvailableProduct, BrokerListingItem } from '@/types/broker';

type Filters = {
    category: string;
    supplier: string;
    minPrice: string;
    maxPrice: string;
    minCommission: string;
    inStockOnly: boolean;
};

const emptyFilters: Filters = {
    category: '',
    supplier: '',
    minPrice: '',
    maxPrice: '',
    minCommission: '',
    inStockOnly: false,
};

function displaySupplierName(name: string) {
    const previousOfficialName = `${['Shop', 'Mate'].join('')} Official Suppliers`;
    return name === previousOfficialName ? 'Aire Official Suppliers' : name;
}

function ProductPhoto({
    image,
    name,
    className,
}: {
    image?: string | null;
    name: string;
    className: string;
}) {
    const [failed, setFailed] = useState(false);

    return image && !failed ? (
        <img
            src={image}
            alt={name}
            loading="lazy"
            onError={() => setFailed(true)}
            className={`${className} border border-slate-200 bg-slate-100 object-cover`}
        />
    ) : (
        <span
            role="img"
            aria-label={name}
            className={`${className} grid place-items-center border border-slate-200 bg-slate-100 text-slate-400`}
        >
            <Package aria-hidden="true" className="size-7" />
        </span>
    );
}

function SelectFilter({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: string[];
    onChange: (value: string) => void;
}) {
    return (
        <label className="block space-y-1 text-xs font-medium text-slate-700">
            <span>{label}</span>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
                <option value="">All</option>
                {options.map((option) => (
                    <option key={option} value={option}>
                        {label === 'Category'
                            ? displayCategory(option)
                            : option}
                    </option>
                ))}
            </select>
        </label>
    );
}

function FilterChip({
    label,
    onRemove,
}: {
    label: string;
    onRemove: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onRemove}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
            {label}
            <X aria-hidden="true" className="size-3.5" />
        </button>
    );
}

export default function FindProducts({
    catalogue,
    initialSupplier = '',
    onSell,
    onSupplier,
}: {
    catalogue: BrokerCatalogue;
    initialSupplier?: string;
    onSell: (product: AvailableProduct, listing?: BrokerListingItem) => void;
    onSupplier: (sellerId: number) => void;
}) {
    const [query, setQuery] = useState('');
    const [filters, setFilters] = useState<Filters>({
        ...emptyFilters,
        supplier: displaySupplierName(
            catalogue.openSuppliers.find(
                (shop) => String(shop.sellerId) === initialSupplier,
            )?.businessName ??
                catalogue.applications.find(
                    (application) =>
                        String(application.sellerId) === initialSupplier,
                )?.businessName ??
                catalogue.availableProducts.find(
                    (product) => String(product.sellerId) === initialSupplier,
                )?.sellerName ??
                '',
        ),
    });
    const [filterDraft, setFilterDraft] = useState(filters);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [sort, setSort] = useState('recommended');
    const [noticeOpen, setNoticeOpen] = useState(true);
    const [samplePrices, setSamplePrices] = useState<Record<string, number>>(
        () =>
            Object.fromEntries(
                sampleBrokerProducts
                    .filter((product) => product.inShop)
                    .map((product) => [
                        product.id,
                        Math.round(
                            product.price * (1 + product.commissionPct / 100),
                        ),
                    ]),
            ),
    );
    const [priceProduct, setPriceProduct] =
        useState<SampleBrokerProduct | null>(null);
    const [editingSamplePrice, setEditingSamplePrice] = useState(false);
    const [sellingPrice, setSellingPrice] = useState('');
    const [preview, setPreview] = useState<{
        shop: BrokerCatalogue['discoverShops'][number];
        product: BrokerCatalogue['discoverShops'][number]['products'][number];
    } | null>(null);

    useEffect(() => {
        setNoticeOpen(
            window.sessionStorage.getItem(
                'aire.broker.products.sample-notice',
            ) !== 'dismissed',
        );
    }, []);

    const openSupplierById = new Map(
        catalogue.openSuppliers.map((shop) => [shop.sellerId, shop]),
    );
    const supplierName = (product: AvailableProduct) =>
        displaySupplierName(
            openSupplierById.get(product.sellerId)?.businessName ??
                catalogue.applications.find(
                    (application) => application.sellerId === product.sellerId,
                )?.businessName ??
                product.sellerName,
        );
    const productCategory = (product: AvailableProduct) =>
        product.category ??
        openSupplierById.get(product.sellerId)?.category ??
        '';
    const listingByProduct = new Map(
        catalogue.listings.map((listing) => [listing.productId, listing]),
    );
    const connectedSupplierNames = new Set([
        ...catalogue.applications
            .filter((application) => application.status === 'approved')
            .map((application) => application.businessName),
        ...catalogue.availableProducts.map(supplierName),
    ]);
    const connectedSamples = sampleBrokerProducts.filter((product) =>
        connectedSupplierNames.has(product.supplier),
    );
    const supplierOptions = [
        ...new Set([
            ...connectedSamples.map((product) => product.supplier),
            ...catalogue.availableProducts.map(supplierName),
            ...catalogue.discoverShops.map((shop) =>
                displaySupplierName(shop.name),
            ),
        ]),
    ].sort((a, b) => a.localeCompare(b));
    const categoryOptions = [
        ...new Set(
            [
                ...connectedSamples.map((product) => product.category),
                ...catalogue.availableProducts.map(productCategory),
                ...catalogue.discoverShops.map((shop) => shop.category),
            ].filter((value): value is string => Boolean(value)),
        ),
    ].sort((a, b) => a.localeCompare(b));
    const activeFilterCount = [
        filters.category,
        filters.supplier,
        filters.minPrice,
        filters.maxPrice,
        filters.minCommission,
        filters.inStockOnly,
    ].filter(Boolean).length;
    const matches = (
        name: string,
        supplier: string,
        category: string,
        price: number,
        commission: number,
        stock?: number,
    ) => {
        const search = query.trim().toLocaleLowerCase();
        return (
            (!search ||
                `${name} ${supplier} ${category}`
                    .toLocaleLowerCase()
                    .includes(search)) &&
            (!filters.category || category === filters.category) &&
            (!filters.supplier || supplier === filters.supplier) &&
            (!filters.minPrice || price >= Number(filters.minPrice)) &&
            (!filters.maxPrice || price <= Number(filters.maxPrice)) &&
            (!filters.minCommission ||
                commission >= Number(filters.minCommission)) &&
            (!filters.inStockOnly || (stock !== undefined && stock > 0))
        );
    };
    const visibleSamples = connectedSamples.filter((product) =>
        matches(
            product.name,
            product.supplier,
            product.category,
            product.price,
            product.commissionPct,
            product.stock,
        ),
    );
    const sortBy = (items: SampleBrokerProduct[]) => {
        if (sort === 'commission')
            return items.sort((a, b) => b.commissionPct - a.commissionPct);
        if (sort === 'price-up') return items.sort((a, b) => a.price - b.price);
        if (sort === 'price-down')
            return items.sort((a, b) => b.price - a.price);
        if (sort === 'newest') return items.reverse();
        return items;
    };
    sortBy(visibleSamples);
    const visibleProducts = catalogue.availableProducts.filter((product) =>
        matches(
            product.name,
            supplierName(product),
            productCategory(product),
            parseDecimal(product.basePrice) ?? 0,
            parseDecimal(product.commissionRate) ?? 0,
            product.inStock === undefined ? undefined : product.inStock ? 1 : 0,
        ),
    );
    const sortLiveProducts = (a: AvailableProduct, b: AvailableProduct) => {
        if (sort === 'commission')
            return (
                (parseDecimal(b.commissionRate) ?? 0) -
                (parseDecimal(a.commissionRate) ?? 0)
            );
        if (sort === 'price-up')
            return (
                (parseDecimal(a.basePrice) ?? 0) -
                (parseDecimal(b.basePrice) ?? 0)
            );
        if (sort === 'price-down')
            return (
                (parseDecimal(b.basePrice) ?? 0) -
                (parseDecimal(a.basePrice) ?? 0)
            );
        return 0;
    };
    visibleProducts.sort(sortLiveProducts);
    const availableIds = new Set(
        catalogue.availableProducts.map((product) => product.id),
    );
    const discoverable = catalogue.discoverShops.flatMap((shop) => {
        const displayedShopName = displaySupplierName(shop.name);
        if (filters.supplier && filters.supplier !== displayedShopName)
            return [];
        if (filters.category && filters.category !== (shop.category ?? ''))
            return [];
        return shop.products
            .filter(
                (product) =>
                    !availableIds.has(product.id) &&
                    matches(
                        product.name,
                        displayedShopName,
                        shop.category ?? '',
                        product.price,
                        0,
                    ),
            )
            .map((product) => ({ shop, product }));
    });
    if (sort === 'price-up')
        discoverable.sort((a, b) => a.product.price - b.product.price);
    if (sort === 'price-down')
        discoverable.sort((a, b) => b.product.price - a.product.price);

    const count =
        visibleSamples.length + visibleProducts.length + discoverable.length;
    const hasConnectedSuppliers =
        catalogue.availableProducts.length > 0 ||
        catalogue.applications.some(
            (application) => application.status === 'approved',
        );
    const profit = priceProduct ? Number(sellingPrice) - priceProduct.price : 0;
    const margin =
        priceProduct && Number(sellingPrice) > 0
            ? (profit / Number(sellingPrice)) * 100
            : 0;
    const setFilterValues = (next: Partial<Filters>) =>
        setFilters((current) => ({ ...current, ...next }));
    const clearFilters = () => {
        setFilters(emptyFilters);
        setFilterDraft(emptyFilters);
    };
    const openPriceSheet = (product: SampleBrokerProduct) => {
        setEditingSamplePrice(samplePrices[product.id] !== undefined);
        setSellingPrice(
            String(
                samplePrices[product.id] ??
                    Math.round(
                        product.price * (1 + product.commissionPct / 100),
                    ),
            ),
        );
        setPriceProduct(product);
    };
    const saveSamplePrice = () => {
        if (!priceProduct || profit < 0) return;
        setSamplePrices((current) => ({
            ...current,
            [priceProduct.id]: Math.round(Number(sellingPrice)),
        }));
        setPriceProduct(null);
        toast.success(
            editingSamplePrice ? 'Selling price updated' : 'Added to your shop',
        );
    };
    const renderFilterFields = (
        value: Filters,
        update: (next: Partial<Filters>) => void,
    ) => (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <SelectFilter
                label="Category"
                value={value.category}
                options={categoryOptions}
                onChange={(category) => update({ category })}
            />
            <SelectFilter
                label="Supplier"
                value={value.supplier}
                options={supplierOptions}
                onChange={(supplier) => update({ supplier })}
            />
            <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs font-medium">
                    <span>Min. price (UGX)</span>
                    <Input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={value.minPrice}
                        onChange={(event) =>
                            update({ minPrice: event.target.value })
                        }
                        className="min-h-11"
                    />
                </label>
                <label className="space-y-1 text-xs font-medium">
                    <span>Max. price (UGX)</span>
                    <Input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={value.maxPrice}
                        onChange={(event) =>
                            update({ maxPrice: event.target.value })
                        }
                        className="min-h-11"
                    />
                </label>
            </div>
            <label className="space-y-1 text-xs font-medium">
                <span>Min. commission</span>
                <select
                    value={value.minCommission}
                    onChange={(event) =>
                        update({ minCommission: event.target.value })
                    }
                    className="min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm"
                >
                    <option value="">Any</option>
                    <option value="5">5%+</option>
                    <option value="8">8%+</option>
                    <option value="10">10%+</option>
                </select>
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                <input
                    type="checkbox"
                    checked={value.inStockOnly}
                    onChange={(event) =>
                        update({ inStockOnly: event.target.checked })
                    }
                    className="size-4 accent-sky-700"
                />
                In stock only
            </label>
        </div>
    );

    return (
        <div className="min-h-dvh space-y-4 md:space-y-6">
            {noticeOpen && (
                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950">
                    <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-900">
                        Sample
                    </span>
                    <p
                        className="min-w-0 flex-1 truncate"
                        title="Sample data. Everything marked Sample is made-up example data for design review."
                    >
                        Sample data. Everything marked Sample is made-up example
                        data for design review.
                    </p>
                    <button
                        type="button"
                        aria-label="Dismiss sample data notice"
                        onClick={() => {
                            setNoticeOpen(false);
                            window.sessionStorage.setItem(
                                'aire.broker.products.sample-notice',
                                'dismissed',
                            );
                        }}
                        className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </div>
            )}
            <header>
                <h2 className="text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-bold">
                    Find products to sell
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    Choose a product from an approved supplier, set your price
                    and add it to your shop.
                </p>
            </header>
            <SearchField
                label="Search products, suppliers or categories"
                value={query}
                onChange={setQuery}
            />
            <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
                <Button
                    type="button"
                    variant="outline"
                    className="min-h-10 shrink-0"
                    aria-expanded={filtersOpen || mobileFiltersOpen}
                    onClick={() => {
                        if (window.matchMedia('(max-width: 767px)').matches) {
                            setFilterDraft(filters);
                            setMobileFiltersOpen(true);
                        } else setFiltersOpen((open) => !open);
                    }}
                >
                    <SlidersHorizontal aria-hidden="true" className="size-4" />{' '}
                    Filters
                    {activeFilterCount > 0 && (
                        <span className="grid size-5 place-items-center rounded-full bg-sky-100 text-xs text-sky-900">
                            {activeFilterCount}
                        </span>
                    )}
                </Button>
                <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-slate-600 sm:flex-none">
                    <span>Sort</span>
                    <select
                        aria-label="Sort products"
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                        className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:w-52 sm:flex-none"
                    >
                        <option value="recommended">Recommended</option>
                        <option value="commission">Highest commission</option>
                        <option value="price-up">Price low to high</option>
                        <option value="price-down">Price high to low</option>
                        <option value="newest">Newest</option>
                    </select>
                </label>
                <p className="ml-auto shrink-0 text-xs font-medium text-slate-600">
                    {count} shown
                </p>
            </div>
            {filtersOpen && (
                <div className="hidden rounded-xl border border-line bg-white p-4 md:block">
                    {renderFilterFields(filters, setFilterValues)}
                </div>
            )}
            {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {filters.category && (
                        <FilterChip
                            label={`Category: ${displayCategory(filters.category)}`}
                            onRemove={() => setFilterValues({ category: '' })}
                        />
                    )}
                    {filters.supplier && (
                        <FilterChip
                            label={`Supplier: ${filters.supplier}`}
                            onRemove={() => setFilterValues({ supplier: '' })}
                        />
                    )}
                    {filters.minPrice && (
                        <FilterChip
                            label={`Min. UGX ${Number(filters.minPrice).toLocaleString('en-UG')}`}
                            onRemove={() => setFilterValues({ minPrice: '' })}
                        />
                    )}
                    {filters.maxPrice && (
                        <FilterChip
                            label={`Max. UGX ${Number(filters.maxPrice).toLocaleString('en-UG')}`}
                            onRemove={() => setFilterValues({ maxPrice: '' })}
                        />
                    )}
                    {filters.minCommission && (
                        <FilterChip
                            label={`Commission ${filters.minCommission}%+`}
                            onRemove={() =>
                                setFilterValues({ minCommission: '' })
                            }
                        />
                    )}
                    {filters.inStockOnly && (
                        <FilterChip
                            label="In stock"
                            onRemove={() =>
                                setFilterValues({ inStockOnly: false })
                            }
                        />
                    )}
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="min-h-10 px-1 text-sm font-semibold text-sky-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-sky-600"
                    >
                        Clear all
                    </button>
                </div>
            )}
            {count === 0 ? (
                !hasConnectedSuppliers ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-7 text-center">
                        <Package
                            aria-hidden="true"
                            className="mx-auto size-6 text-slate-500"
                        />
                        <p className="mt-2 text-sm font-semibold">
                            Find an approved supplier to get started
                        </p>
                        <Link
                            href="/broker/dashboard?section=find-suppliers"
                            className="mt-2 inline-flex min-h-10 items-center font-semibold text-sky-800 underline"
                        >
                            Find suppliers
                        </Link>
                    </div>
                ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-7 text-center">
                        <p className="text-sm text-slate-600">
                            No products match your filters
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            className="mt-2 min-h-10"
                            onClick={clearFilters}
                        >
                            Clear filters
                        </Button>
                    </div>
                )
            ) : (
                <>
                    <section className="space-y-3 md:space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                                Products from your suppliers
                            </h3>
                            <span className="text-xs text-slate-600">
                                {visibleSamples.length + visibleProducts.length}{' '}
                                shown
                            </span>
                        </div>
                        {visibleSamples.length + visibleProducts.length ===
                            0 && (
                            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
                                <Package
                                    aria-hidden="true"
                                    className="mx-auto size-5 text-slate-500"
                                />
                                <p className="mt-2 text-sm text-slate-600">
                                    {hasConnectedSuppliers
                                        ? 'No products match your filters'
                                        : 'Find an approved supplier to get started'}
                                </p>
                                {!hasConnectedSuppliers && (
                                    <Link
                                        href="/broker/dashboard?section=find-suppliers"
                                        className="mt-2 inline-flex min-h-10 items-center font-semibold text-sky-800 underline"
                                    >
                                        Find suppliers
                                    </Link>
                                )}
                            </div>
                        )}
                        <ul className="grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(160px,1fr))] items-start gap-2 md:gap-4">
                            {visibleSamples.map((product) => {
                                const earning = Math.round(
                                    (product.price * product.commissionPct) /
                                        100,
                                );
                                const inShop =
                                    samplePrices[product.id] !== undefined;
                                const stockLabel =
                                    product.stock === 0
                                        ? 'Out of stock'
                                        : product.stock <= 5
                                          ? 'Low stock'
                                          : 'In stock';
                                const stockClass =
                                    product.stock === 0
                                        ? 'bg-red-100 text-red-800'
                                        : product.stock <= 5
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-white/95 text-slate-800';
                                return (
                                    <li
                                        key={product.id}
                                        className={`min-w-0 self-start rounded-xl border border-line bg-white p-3 ${product.stock === 0 ? 'opacity-80' : ''}`}
                                    >
                                        <div
                                            className={`relative overflow-hidden rounded-xl bg-slate-100 ${product.stock === 0 ? 'opacity-80' : ''}`}
                                        >
                                            <ProductPhoto
                                                image={product.image}
                                                name={product.name}
                                                className="aspect-square max-h-[150px] w-full rounded-xl sm:aspect-[4/3]"
                                            />
                                            <span
                                                className={`absolute top-2 left-2 rounded-full px-2 py-1 text-[10px] font-semibold ${stockClass}`}
                                            >
                                                {stockLabel}
                                            </span>
                                            <span className="absolute right-2 bottom-2 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-slate-700">
                                                Sample
                                            </span>
                                        </div>
                                        <div className="mt-2 space-y-1">
                                            <h4 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold text-slate-900">
                                                {product.name}
                                            </h4>
                                            <p className="truncate text-xs text-slate-500">
                                                {product.supplier}
                                            </p>
                                            <p className="pt-1 text-[10px] text-slate-500">
                                                Supplier price
                                            </p>
                                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                                                <span className="text-sm font-semibold text-slate-900">
                                                    {money(product.price)}
                                                </span>
                                                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800">
                                                    {product.commissionPct}%
                                                </span>
                                            </div>
                                            <p className="text-xs font-medium text-emerald-800">
                                                Earn up to UGX{' '}
                                                {earning.toLocaleString(
                                                    'en-UG',
                                                )}
                                            </p>
                                        </div>
                                        {inShop ? (
                                            <div className="mt-3 flex min-h-10 items-center justify-between gap-1 rounded-lg bg-emerald-50 px-2 text-xs font-semibold text-emerald-800">
                                                <span>In my shop</span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openPriceSheet(product)
                                                    }
                                                    className="min-h-10 px-1 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-700"
                                                >
                                                    Manage
                                                </button>
                                            </div>
                                        ) : (
                                            <Button
                                                type="button"
                                                className="mt-3 min-h-10 w-full px-2 text-xs"
                                                disabled={product.stock === 0}
                                                onClick={() =>
                                                    openPriceSheet(product)
                                                }
                                            >
                                                {product.stock === 0
                                                    ? 'Out of stock'
                                                    : 'Add to my shop'}
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
                            {visibleProducts.map((product) => {
                                const listing = listingByProduct.get(
                                    product.id,
                                );
                                const restriction = listingRestriction(
                                    product,
                                    listing,
                                );
                                const limit = markupLimit(product);
                                const example =
                                    restriction || limit === null
                                        ? null
                                        : calculateBrokerPrice(product, limit);
                                const commission =
                                    parseDecimal(product.commissionRate) ?? 0;
                                return (
                                    <li
                                        key={`live-${product.id}`}
                                        className="min-w-0 self-start rounded-xl border border-line bg-white p-3"
                                    >
                                        <div
                                            className={`relative overflow-hidden rounded-xl bg-slate-100 ${product.inStock === false ? 'opacity-80' : ''}`}
                                        >
                                            <ProductPhoto
                                                image={
                                                    product.image ??
                                                    productPhoto(
                                                        product.id,
                                                        catalogue.discoverShops,
                                                    )
                                                }
                                                name={product.name}
                                                className="aspect-square max-h-[150px] w-full rounded-xl sm:aspect-[4/3]"
                                            />
                                            {product.inStock !== undefined && (
                                                <span
                                                    className={`absolute top-2 left-2 rounded-full px-2 py-1 text-[10px] font-semibold ${product.inStock ? 'bg-white/95 text-slate-800' : 'bg-red-100 text-red-800'}`}
                                                >
                                                    {product.inStock
                                                        ? 'In stock'
                                                        : 'Out of stock'}
                                                </span>
                                            )}
                                            <span className="absolute right-2 bottom-2 rounded-full bg-slate-900/80 px-2 py-1 text-[10px] font-bold text-white">
                                                Available
                                            </span>
                                        </div>
                                        <div className="mt-2 space-y-1">
                                            <h4 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold text-slate-900">
                                                {product.name}
                                            </h4>
                                            <p className="truncate text-xs text-slate-500">
                                                {supplierName(product)}
                                            </p>
                                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                                                <span className="text-sm font-semibold">
                                                    {money(product.basePrice)}
                                                </span>
                                                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-800">
                                                    {commission}%
                                                </span>
                                            </div>
                                            {example && (
                                                <p className="text-xs text-emerald-800">
                                                    Earn up to{' '}
                                                    {money(
                                                        example.grossEarning,
                                                    )}
                                                </p>
                                            )}
                                            {restriction && (
                                                <Badge tone="grey">
                                                    Not available to list
                                                </Badge>
                                            )}
                                        </div>
                                        {listing ? (
                                            <Link
                                                href="/broker/dashboard?section=products"
                                                className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-emerald-50 text-sm font-semibold text-emerald-800"
                                            >
                                                In my shop · Manage
                                            </Link>
                                        ) : (
                                            <Button
                                                type="button"
                                                className="mt-3 min-h-10 w-full px-2 text-xs"
                                                disabled={
                                                    Boolean(restriction) ||
                                                    product.inStock === false
                                                }
                                                onClick={() =>
                                                    onSell(product, listing)
                                                }
                                            >
                                                {product.inStock === false
                                                    ? 'Out of stock'
                                                    : 'Add to my shop'}
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                    {discoverable.length > 0 && (
                        <section className="space-y-3 md:space-y-4">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
                                        New products from other shops
                                    </h3>
                                    <span className="text-xs text-slate-600">
                                        {discoverable.length} shown
                                    </span>
                                </div>
                                <p className="mt-1 text-sm text-slate-600">
                                    Browse these public products while you look
                                    for new suppliers. Only products the
                                    supplier authorizes can be added to your
                                    shop.
                                </p>
                            </div>
                            <ul className="grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(160px,1fr))] items-start gap-3 md:gap-4">
                                {discoverable.map(({ shop, product }) => {
                                    const safeImage =
                                        /toaster|cookware|lifestyle/i.test(
                                            `${product.name} ${product.image ?? ''}`,
                                        )
                                            ? null
                                            : product.image;
                                    return (
                                        <li
                                            key={product.id}
                                            className="min-w-0 self-start rounded-xl border border-line bg-white p-3"
                                        >
                                            <ProductPhoto
                                                image={safeImage}
                                                name={product.name}
                                                className="aspect-square max-h-[150px] w-full rounded-xl sm:aspect-[4/3]"
                                            />
                                            <h4 className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 font-semibold">
                                                {product.name}
                                            </h4>
                                            <p className="truncate text-xs text-slate-500">
                                                {displaySupplierName(shop.name)}
                                            </p>
                                            <p className="mt-1 text-sm font-semibold">
                                                {money(product.price)}
                                            </p>
                                            <Badge tone="grey">
                                                Not available to list
                                            </Badge>
                                            <div className="mt-2 grid grid-cols-2 gap-1">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="min-h-10 px-1 text-[11px]"
                                                    onClick={() =>
                                                        onSupplier(shop.id)
                                                    }
                                                >
                                                    View supplier
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    className="min-h-10 px-1 text-[11px]"
                                                    onClick={() =>
                                                        setPreview({
                                                            shop,
                                                            product,
                                                        })
                                                    }
                                                >
                                                    Preview product
                                                </Button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}
                </>
            )}
            <Dialog
                open={mobileFiltersOpen}
                onOpenChange={setMobileFiltersOpen}
            >
                <DialogContent className="!fixed !inset-x-0 !top-auto !right-0 !bottom-0 !left-0 !max-h-[88dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 overflow-y-auto rounded-t-2xl border-x-0 border-b-0 p-5 md:hidden">
                    <DialogHeader className="text-left">
                        <DialogTitle>Filters</DialogTitle>
                        <DialogDescription>
                            Choose what you want to see.
                        </DialogDescription>
                    </DialogHeader>
                    {renderFilterFields(filterDraft, (next) =>
                        setFilterDraft((current) => ({ ...current, ...next })),
                    )}
                    <DialogFooter className="grid grid-cols-2 gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            className="min-h-11"
                            onClick={() => setFilterDraft(emptyFilters)}
                        >
                            Reset
                        </Button>
                        <Button
                            type="button"
                            className="min-h-11"
                            onClick={() => {
                                setFilters(filterDraft);
                                setMobileFiltersOpen(false);
                            }}
                        >
                            Apply
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={priceProduct !== null}
                onOpenChange={(open) => !open && setPriceProduct(null)}
            >
                <DialogContent className="!fixed !inset-x-0 !top-auto !right-0 !bottom-0 !left-0 !max-h-[90dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 overflow-y-auto rounded-t-2xl border-x-0 border-b-0 p-5 md:!inset-x-[50%] md:!top-[50%] md:!right-auto md:!bottom-auto md:!left-[50%] md:!w-[min(32rem,calc(100vw-2rem))] md:!-translate-x-1/2 md:!-translate-y-1/2 md:!rounded-2xl md:!border">
                    {priceProduct && (
                        <>
                            <DialogHeader className="text-left">
                                <DialogTitle>
                                    {editingSamplePrice
                                        ? 'Manage product price'
                                        : 'Set your selling price'}
                                </DialogTitle>
                                <DialogDescription>
                                    Sample product · Changes are for design
                                    review only.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="flex items-center gap-3 rounded-xl border border-line p-3">
                                <ProductPhoto
                                    image={priceProduct.image}
                                    name={priceProduct.name}
                                    className="size-16 shrink-0 rounded-lg"
                                />
                                <div className="min-w-0">
                                    <p className="font-semibold">
                                        {priceProduct.name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {priceProduct.supplier}
                                    </p>
                                    <p className="mt-1 text-sm">
                                        Supplier price{' '}
                                        <strong>
                                            {money(priceProduct.price)}
                                        </strong>
                                    </p>
                                </div>
                            </div>
                            <label className="block space-y-1 text-sm font-medium">
                                <span>Your selling price (UGX)</span>
                                <Input
                                    type="number"
                                    min={0}
                                    inputMode="numeric"
                                    value={sellingPrice}
                                    onChange={(event) =>
                                        setSellingPrice(event.target.value)
                                    }
                                    className="min-h-11 text-base"
                                />
                            </label>
                            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
                                <p className="text-xs text-slate-600">
                                    Your profit
                                    <strong
                                        className={`mt-1 block text-base ${profit < 0 ? 'text-red-700' : 'text-emerald-800'}`}
                                    >
                                        {money(profit)}
                                    </strong>
                                </p>
                                <p className="text-xs text-slate-600">
                                    Margin %
                                    <strong className="mt-1 block text-base text-slate-900">
                                        {margin.toFixed(1)}%
                                    </strong>
                                </p>
                            </div>
                            {profit < 0 && (
                                <p
                                    role="alert"
                                    className="flex items-center gap-2 text-sm font-medium text-red-700"
                                >
                                    <CircleAlert
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                    Price is below the supplier price
                                </p>
                            )}
                            <DialogFooter className="grid grid-cols-2 gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                    onClick={() => setPriceProduct(null)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    className="min-h-11"
                                    disabled={profit < 0 || !sellingPrice}
                                    onClick={saveSamplePrice}
                                >
                                    {samplePrices[priceProduct.id] !== undefined
                                        ? 'Save price'
                                        : 'Add to my shop'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog
                open={preview !== null}
                onOpenChange={(open) => !open && setPreview(null)}
            >
                <DialogContent className="!fixed !inset-x-0 !top-auto !right-0 !bottom-0 !left-0 !max-h-[88dvh] !w-full !max-w-none !translate-x-0 !translate-y-0 overflow-y-auto rounded-t-2xl border-x-0 border-b-0 p-5 md:!inset-y-0 md:!top-0 md:!right-0 md:!left-auto md:!h-dvh md:!max-h-none md:!w-[28rem] md:!rounded-none md:!border-y-0 md:!border-r-0 md:!border-l">
                    {preview && (
                        <>
                            <DialogHeader className="pr-8 text-left">
                                <DialogTitle>
                                    {preview.product.name}
                                </DialogTitle>
                                <DialogDescription>
                                    Product preview
                                </DialogDescription>
                            </DialogHeader>
                            <ProductPhoto
                                image={
                                    /toaster|cookware|lifestyle/i.test(
                                        `${preview.product.name} ${preview.product.image ?? ''}`,
                                    )
                                        ? null
                                        : preview.product.image
                                }
                                name={preview.product.name}
                                className="aspect-square max-h-[280px] w-full rounded-xl"
                            />
                            <p className="text-sm text-slate-600">
                                {displaySupplierName(preview.shop.name)}
                            </p>
                            <p className="font-semibold">
                                {money(preview.product.price)}
                            </p>
                            <p className="text-sm text-slate-600">
                                {preview.shop.description ||
                                    'Ask the supplier for product details and availability.'}
                            </p>
                            <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-950">
                                Only products the supplier authorizes can be
                                added to your shop.
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                className="min-h-11 w-full"
                                onClick={() => {
                                    const id = preview.shop.id;
                                    setPreview(null);
                                    onSupplier(id);
                                }}
                            >
                                View supplier
                            </Button>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
