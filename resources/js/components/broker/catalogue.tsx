import { Link, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    BadgeCheck,
    ChevronRight,
    MapPin,
    SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    brokerCard,
    fieldClass,
    PhotoThumb,
    SearchField,
} from '@/components/broker/ui';
import { Rating, ShopLogo } from '@/components/marketplace/shop-cards';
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
import { Badge, formatDate } from '@/components/workspace/ui';
import {
    calculateBrokerPrice,
    formatBrokerMoney as money,
    listingRestriction,
    markupLimit,
    parseDecimal,
    pricingModelLabel,
    supplierApplicationAction,
} from '@/lib/broker';
import { EmptyState, Errors, label } from '@/lib/shop';
import type {
    AvailableProduct,
    BrokerApplicationItem,
    BrokerApplicationStatus,
    BrokerListingItem,
    OpenSupplier,
} from '@/types/broker';

export const searchable = (
    query: string,
    ...terms: (string | null | undefined)[]
) =>
    terms
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase());

export const displayCategory = (category: string) =>
    label(category.replaceAll('-', ' '));

const partnershipLabels: Record<BrokerApplicationStatus, string> = {
    approved: 'Approved',
    pending: 'Waiting for approval',
    rejected: 'Not approved',
    revoked: 'Partnership ended',
};
const partnershipGuidance: Record<BrokerApplicationStatus, string> = {
    approved:
        'You can set prices and list products this supplier has made available to you.',
    pending:
        'The supplier is reviewing your request. Wait for approval before listing their products.',
    rejected:
        'The supplier did not approve this request. You can explore other suppliers, or apply again if applications are open.',
    revoked:
        'Existing offers may be suspended. You can review your listings, but you cannot resume a suspended offer here.',
};

const choices = (values: (string | null | undefined)[]) =>
    [
        ...new Set(values.filter((value): value is string => Boolean(value))),
    ].sort();

export type BrokerCatalogue = {
    openSuppliers: OpenSupplier[];
    discoverShops: DirectoryShop[];
    applications: BrokerApplicationItem[];
    availableProducts: AvailableProduct[];
    listings: BrokerListingItem[];
};

export function productPhoto(
    productId: number,
    shops: DirectoryShop[],
): string | null {
    return (
        shops
            .flatMap((shop) => shop.products)
            .find((product) => product.id === productId)?.image ?? null
    );
}

function FilterSelect({
    title,
    value,
    options,
    onChange,
}: {
    title: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <label className="space-y-1 text-sm font-medium">
            <span>{title}</span>
            <select
                value={value}
                className={fieldClass}
                onChange={(event) => onChange(event.target.value)}
            >
                <option value="">All</option>
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

const asOptions = (values: string[]) =>
    values.map((value) => ({ value, label: displayCategory(value) }));

export function FindProducts({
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
    const [supplier, setSupplier] = useState(initialSupplier);
    const [category, setCategory] = useState('');
    const [budget, setBudget] = useState('');
    const [onlyReady, setOnlyReady] = useState(false);
    const [availability, setAvailability] = useState('');
    const openById = new Map(
        catalogue.openSuppliers.map((shop) => [shop.sellerId, shop]),
    );
    const shopName = (product: AvailableProduct) =>
        openById.get(product.sellerId)?.businessName ??
        catalogue.applications.find(
            (application) => application.sellerId === product.sellerId,
        )?.businessName ??
        product.sellerName;
    const categoryFor = (product: AvailableProduct) =>
        product.category ?? openById.get(product.sellerId)?.category;
    const listingByProduct = new Map(
        catalogue.listings.map((listing) => [listing.productId, listing]),
    );
    const suppliers = [
        ...new Map([
            ...catalogue.discoverShops.map((shop): [string, string] => [
                String(shop.id),
                shop.name,
            ]),
            ...catalogue.availableProducts.map((product): [string, string] => [
                String(product.sellerId),
                shopName(product),
            ]),
        ]),
    ].map(([value, name]) => ({ value, label: name }));
    const availableIds = new Set(
        catalogue.availableProducts.map((product) => product.id),
    );
    const discoverable =
        onlyReady || availability
            ? []
            : catalogue.discoverShops.flatMap((shop) => {
                  if (
                      (supplier && supplier !== String(shop.id)) ||
                      (category && category !== shop.category)
                  )
                      return [];
                  return shop.products
                      .filter(
                          (product) =>
                              !availableIds.has(product.id) &&
                              searchable(
                                  query,
                                  product.name,
                                  shop.name,
                                  shop.category,
                              ) &&
                              (!budget || product.price <= Number(budget)),
                      )
                      .map((product) => ({ shop, product }));
              });
    const visible = catalogue.availableProducts.filter(
        (product) =>
            searchable(
                query,
                product.name,
                product.description,
                shopName(product),
                categoryFor(product),
            ) &&
            (!supplier || String(product.sellerId) === supplier) &&
            (!category || categoryFor(product) === category) &&
            (!budget ||
                (parseDecimal(product.basePrice) ?? Infinity) <=
                    Number(budget)) &&
            (!availability ||
                product.inStock === (availability === 'in-stock')) &&
            (!onlyReady ||
                !listingRestriction(product, listingByProduct.get(product.id))),
    );

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-xl font-bold">Find products to sell</h2>
                <p className="mt-1 text-sm text-slate-600">
                    Choose a product from an approved supplier, set your price
                    and add it to your shop.
                </p>
            </div>
            <SearchField
                label="Search products or suppliers"
                value={query}
                onChange={setQuery}
            />
            <details className={brokerCard}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
                    <SlidersHorizontal aria-hidden="true" className="size-4" />{' '}
                    Filters
                </summary>
                <div className="grid gap-3 pt-3 sm:grid-cols-2 xl:grid-cols-4">
                    <FilterSelect
                        title="Supplier"
                        value={supplier}
                        options={suppliers}
                        onChange={setSupplier}
                    />
                    <FilterSelect
                        title="Category"
                        value={category}
                        options={asOptions(
                            choices([
                                ...catalogue.availableProducts.map(categoryFor),
                                ...catalogue.discoverShops.map(
                                    (shop) => shop.category,
                                ),
                            ]),
                        )}
                        onChange={setCategory}
                    />
                    <label className="space-y-1 text-sm font-medium">
                        <span>Maximum supplier price (UGX)</span>
                        <Input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={budget}
                            onChange={(event) => setBudget(event.target.value)}
                            className="min-h-11"
                        />
                    </label>
                    {catalogue.availableProducts.some(
                        (product) => product.inStock !== undefined,
                    ) && (
                        <FilterSelect
                            title="Availability"
                            value={availability}
                            options={[
                                { value: 'in-stock', label: 'In stock' },
                                { value: 'out', label: 'Out of stock' },
                            ]}
                            onChange={setAvailability}
                        />
                    )}
                    <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                        <input
                            type="checkbox"
                            checked={onlyReady}
                            onChange={(event) =>
                                setOnlyReady(event.target.checked)
                            }
                        />{' '}
                        Ready to list
                    </label>
                </div>
            </details>
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">Products from your suppliers</h2>
                <p className="text-xs text-slate-600">{visible.length} shown</p>
            </div>
            {visible.length === 0 ? (
                <EmptyState
                    title={
                        catalogue.availableProducts.length
                            ? 'No products match these filters'
                            : 'Find an approved supplier to get started'
                    }
                >
                    <Link
                        href="/broker/dashboard?section=find-suppliers"
                        className="font-semibold text-sky-800 underline"
                    >
                        Find suppliers
                    </Link>
                </EmptyState>
            ) : (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visible.map((product) => {
                        const listing = listingByProduct.get(product.id);
                        const restriction = listingRestriction(
                            product,
                            listing,
                        );
                        const cap = markupLimit(product);
                        const example =
                            restriction || cap === null
                                ? null
                                : calculateBrokerPrice(product, cap);
                        return (
                            <li
                                key={product.id}
                                className={`${brokerCard} flex flex-col gap-3`}
                            >
                                <PhotoThumb
                                    src={
                                        product.image ??
                                        productPhoto(
                                            product.id,
                                            catalogue.discoverShops,
                                        )
                                    }
                                    className="aspect-[16/9] w-full"
                                />
                                <div className="flex-1 space-y-1">
                                    <div className="flex flex-wrap gap-1.5">
                                        <Badge
                                            tone={
                                                restriction ? 'grey' : 'green'
                                            }
                                        >
                                            {restriction
                                                ? 'Listing restricted'
                                                : 'Approved to list'}
                                        </Badge>
                                        {listing && (
                                            <Badge tone="blue">
                                                In My Products
                                            </Badge>
                                        )}
                                    </div>
                                    <h3 className="mt-2 font-bold">
                                        {product.name}
                                    </h3>
                                    <p className="text-sm text-slate-600">
                                        {shopName(product)}
                                    </p>
                                    <p className="text-sm">
                                        Supplier price{' '}
                                        <strong>
                                            {money(product.basePrice)}
                                        </strong>
                                    </p>
                                    <p className="text-xs text-slate-600">
                                        {product.inStock === true
                                            ? 'In stock at the supplier'
                                            : product.inStock === false
                                              ? 'Out of stock'
                                              : 'Check availability in the product preview'}
                                    </p>
                                    {example && (
                                        <p className="text-sm text-sky-900">
                                            Up to {money(example.grossEarning)}{' '}
                                            gross per unit at the current price
                                            limit.
                                        </p>
                                    )}
                                    {restriction && (
                                        <p className="text-sm text-slate-600">
                                            {restriction}
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        className="min-h-11"
                                        disabled={Boolean(restriction)}
                                        onClick={() => onSell(product, listing)}
                                    >
                                        {listing
                                            ? 'Edit selling price'
                                            : 'Sell this product'}
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="min-h-11"
                                    >
                                        <Link href={`/product/${product.id}`}>
                                            Preview product{' '}
                                            <ArrowUpRight className="size-4" />
                                        </Link>
                                    </Button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
            {discoverable.length > 0 && (
                <section className="space-y-3">
                    <div>
                        <h2 className="font-bold">
                            New products from other shops
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                            Browse these public products while you look for new
                            suppliers. Only products the supplier authorizes can
                            be added to your shop.
                        </p>
                    </div>
                    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {discoverable.slice(0, 12).map(({ shop, product }) => (
                            <li
                                key={product.id}
                                className={`${brokerCard} flex flex-col gap-3`}
                            >
                                <PhotoThumb
                                    src={product.image}
                                    className="aspect-[16/9] w-full"
                                />
                                <div className="flex-1">
                                    <Badge tone="grey">
                                        Not available to list
                                    </Badge>
                                    <h3 className="mt-2 font-bold">
                                        {product.name}
                                    </h3>
                                    <p className="text-sm text-slate-600">
                                        {shop.name} · {money(product.price)}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        variant="outline"
                                        className="min-h-11"
                                        onClick={() => onSupplier(shop.id)}
                                    >
                                        View supplier
                                    </Button>
                                    <Button
                                        asChild
                                        variant="ghost"
                                        className="min-h-11"
                                    >
                                        <Link href={`/product/${product.id}`}>
                                            Preview product
                                        </Link>
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}

export function Suppliers({
    catalogue,
    relationships,
    initialSupplier,
    onProducts,
}: {
    catalogue: BrokerCatalogue;
    relationships: boolean;
    initialSupplier?: string;
    onProducts: (sellerId: number) => void;
}) {
    const { user } = useAccount();
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [location, setLocation] = useState('');
    const [verified, setVerified] = useState(false);
    const [accepting, setAccepting] = useState(false);
    const [tab, setTab] = useState('active');
    const [selected, setSelected] = useState<number | null>(() => {
        const id = Number(initialSupplier);
        return catalogue.openSuppliers.some(
            (supplier) => supplier.sellerId === id,
        ) ||
            catalogue.applications.some(
                (application) => application.sellerId === id,
            )
            ? id
            : null;
    });
    const [applying, setApplying] = useState(false);
    const form = useForm({ seller_id: 0, pitch_note: '' });
    const shopById = new Map(
        catalogue.discoverShops.map((shop) => [shop.id, shop]),
    );
    const applicationById = new Map(
        catalogue.applications.map((application) => [
            application.sellerId,
            application,
        ]),
    );
    const openById = new Map(
        catalogue.openSuppliers.map((supplier) => [
            supplier.sellerId,
            supplier,
        ]),
    );
    const supplierIds = relationships
        ? [...applicationById.keys()]
        : [...openById.keys()];
    const nameFor = (id: number) =>
        openById.get(id)?.businessName ??
        applicationById.get(id)?.businessName ??
        'Supplier';
    const categoryFor = (id: number) =>
        openById.get(id)?.category ?? shopById.get(id)?.category;
    const locationFor = (id: number) =>
        openById.get(id)?.location ?? shopById.get(id)?.location;
    const currentSupplier =
        selected === null ? undefined : openById.get(selected);
    const currentApplication =
        selected === null ? undefined : applicationById.get(selected);
    const currentShop = selected === null ? undefined : shopById.get(selected);
    const allowApply =
        currentSupplier &&
        currentSupplier.sellerId !== user?.id &&
        supplierApplicationAction(currentSupplier).allowed;

    const visible = supplierIds.filter((id) => {
        const status = applicationById.get(id)?.status;
        const bucket =
            status === 'approved'
                ? 'active'
                : status === 'pending'
                  ? 'pending'
                  : 'previous';
        return (
            (!relationships || tab === bucket) &&
            searchable(query, nameFor(id), categoryFor(id), locationFor(id)) &&
            (!category || categoryFor(id) === category) &&
            (!location || locationFor(id) === location) &&
            (!verified || shopById.get(id)?.isVerified === true) &&
            (!accepting || openById.has(id))
        );
    });

    function submit(event: FormEvent) {
        event.preventDefault();
        if (!currentSupplier || !allowApply || form.processing) return;
        form.transform((data) => ({
            ...data,
            seller_id: currentSupplier.sellerId,
        }));
        form.post('/broker/applications', {
            preserveScroll: true,
            onSuccess: () => {
                setApplying(false);
                form.reset();
            },
        });
    }

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-xl font-bold">
                    {relationships
                        ? 'Your supplier partnerships'
                        : 'Find a supplier to work with'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    {relationships
                        ? 'See who has approved you, who is reviewing your request and which partnerships have ended.'
                        : 'Browse shops accepting brokers and request permission to sell their products.'}
                </p>
            </div>
            <SearchField
                label="Search suppliers by name, category or location"
                value={query}
                onChange={setQuery}
            />
            {relationships ? (
                <div
                    className="flex flex-wrap gap-2"
                    aria-label="Partnership groups"
                >
                    {['active', 'pending', 'previous'].map((group) => (
                        <Button
                            key={group}
                            className="min-h-11"
                            variant={group === tab ? 'default' : 'outline'}
                            aria-pressed={group === tab}
                            onClick={() => setTab(group)}
                        >
                            {label(group)}
                        </Button>
                    ))}
                </div>
            ) : (
                <details className={brokerCard}>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
                        <SlidersHorizontal
                            aria-hidden="true"
                            className="size-4"
                        />{' '}
                        Filters
                    </summary>
                    <div className="grid gap-3 pt-3 sm:grid-cols-2">
                        <FilterSelect
                            title="Category"
                            value={category}
                            onChange={setCategory}
                            options={asOptions(
                                choices(supplierIds.map(categoryFor)),
                            )}
                        />
                        <FilterSelect
                            title="Location"
                            value={location}
                            onChange={setLocation}
                            options={asOptions(
                                choices(supplierIds.map(locationFor)),
                            )}
                        />
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={verified}
                                onChange={(event) =>
                                    setVerified(event.target.checked)
                                }
                            />{' '}
                            Verified shops
                        </label>
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={accepting}
                                onChange={(event) =>
                                    setAccepting(event.target.checked)
                                }
                            />{' '}
                            Accepting new brokers
                        </label>
                    </div>
                </details>
            )}
            {!visible.length ? (
                <EmptyState
                    title={
                        relationships
                            ? 'No partnerships in this group'
                            : 'No suppliers match your search'
                    }
                />
            ) : (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {visible.map((id) => {
                        const shop = shopById.get(id);
                        const status = applicationById.get(id)?.status;
                        const products = catalogue.availableProducts.filter(
                            (product) => product.sellerId === id,
                        ).length;
                        return (
                            <li
                                key={id}
                                className={`${brokerCard} flex flex-col gap-3`}
                            >
                                <div className="flex items-start gap-3">
                                    <ShopLogo
                                        shop={{
                                            name: nameFor(id),
                                            logo: shop?.logo,
                                        }}
                                        className="size-12"
                                    />
                                    <div className="min-w-0 space-y-1">
                                        <h3 className="font-bold break-words">
                                            {nameFor(id)}
                                        </h3>
                                        {locationFor(id) && (
                                            <p className="flex gap-1 text-xs text-slate-600">
                                                <MapPin
                                                    aria-hidden="true"
                                                    className="size-3"
                                                />
                                                {locationFor(id)}
                                            </p>
                                        )}
                                        {categoryFor(id) && (
                                            <p className="text-xs text-slate-600">
                                                {categoryFor(id)}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {shop?.isVerified && (
                                        <span className="flex items-center gap-1 text-xs font-semibold text-sky-800">
                                            <BadgeCheck
                                                className="size-4"
                                                aria-hidden="true"
                                            />{' '}
                                            Verified
                                        </span>
                                    )}
                                    {shop && <Rating shop={shop} />}
                                    <Badge
                                        tone={
                                            status === 'approved'
                                                ? 'green'
                                                : status === 'pending'
                                                  ? 'amber'
                                                  : 'grey'
                                        }
                                    >
                                        {status
                                            ? partnershipLabels[status]
                                            : 'Open to applications'}
                                    </Badge>
                                </div>
                                {status === 'approved' && (
                                    <p className="text-sm text-slate-600">
                                        {products}{' '}
                                        {products === 1
                                            ? 'product'
                                            : 'products'}{' '}
                                        available for you to list
                                    </p>
                                )}
                                {status !== 'approved' && shop && (
                                    <p className="text-sm text-slate-600">
                                        {shop.productCount} products in their
                                        public shop
                                    </p>
                                )}
                                <Button
                                    variant="outline"
                                    className="mt-auto min-h-11"
                                    onClick={() => {
                                        setSelected(id);
                                        setApplying(false);
                                        form.clearErrors();
                                        form.reset();
                                    }}
                                >
                                    View Supplier{' '}
                                    <ChevronRight className="size-4" />
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            )}
            <Dialog
                open={selected !== null}
                onOpenChange={(open) => {
                    if (!open && !form.processing) setSelected(null);
                }}
            >
                {selected !== null && (
                    <DialogContent className="max-h-[90dvh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>{nameFor(selected)}</DialogTitle>
                            <DialogDescription>
                                {[categoryFor(selected), locationFor(selected)]
                                    .filter(Boolean)
                                    .join(' · ') || 'Supplier profile'}
                            </DialogDescription>
                        </DialogHeader>
                        {(currentSupplier?.description ??
                            currentShop?.description) && (
                            <p className="text-sm">
                                {currentSupplier?.description ??
                                    currentShop?.description}
                            </p>
                        )}
                        {currentShop && <Rating shop={currentShop} />}
                        <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
                            <p className="font-semibold">
                                {currentApplication
                                    ? partnershipLabels[
                                          currentApplication.status
                                      ]
                                    : 'Request a partnership'}
                            </p>
                            <p>
                                {currentApplication
                                    ? partnershipGuidance[
                                          currentApplication.status
                                      ]
                                    : 'Tell the supplier where you plan to sell and who your customers are. You need their approval to list their products.'}
                            </p>
                            <p>
                                {pricingModelLabel(
                                    currentApplication?.pricingModel ??
                                        currentSupplier?.pricingModel ??
                                        null,
                                )}
                                {(currentApplication?.maxMarkupPercent ??
                                    currentSupplier?.maxMarkupPercent) !=
                                    null && (
                                    <>
                                        {' '}
                                        · Price limit{' '}
                                        {currentApplication?.maxMarkupPercent ??
                                            currentSupplier?.maxMarkupPercent}
                                        % above supplier price
                                    </>
                                )}
                            </p>
                            {currentApplication?.reviewNote && (
                                <p>
                                    <strong>Supplier note:</strong>{' '}
                                    {currentApplication.reviewNote}
                                </p>
                            )}
                            {currentApplication?.createdAt && (
                                <p className="text-xs text-slate-600">
                                    Application sent{' '}
                                    {formatDate(currentApplication.createdAt)}.
                                </p>
                            )}
                            <p>
                                The supplier handles stock and fulfilment for
                                their products.
                            </p>
                        </div>
                        {currentApplication?.status === 'approved' && (
                            <div className="space-y-2 text-sm">
                                <p className="font-semibold">
                                    Approved products
                                </p>
                                <p className="text-xs text-slate-600">
                                    {
                                        catalogue.availableProducts.filter(
                                            (product) =>
                                                product.sellerId === selected &&
                                                catalogue.listings.some(
                                                    (listing) =>
                                                        listing.productId ===
                                                            product.id &&
                                                        listing.status ===
                                                            'active',
                                                ),
                                        ).length
                                    }{' '}
                                    products currently promoted.
                                </p>
                                {catalogue.availableProducts
                                    .filter(
                                        (product) =>
                                            product.sellerId === selected,
                                    )
                                    .slice(0, 4)
                                    .map((product) => (
                                        <p
                                            key={product.id}
                                            className="flex justify-between gap-2"
                                        >
                                            <span>{product.name}</span>
                                            <span>
                                                {money(product.basePrice)}
                                            </span>
                                        </p>
                                    ))}
                            </div>
                        )}
                        {applying && allowApply ? (
                            <form onSubmit={submit} className="space-y-3">
                                <label className="block space-y-1 text-sm font-medium">
                                    <span>
                                        How will you sell these products?
                                    </span>
                                    <textarea
                                        value={form.data.pitch_note}
                                        onChange={(event) =>
                                            form.setData(
                                                'pitch_note',
                                                event.target.value,
                                            )
                                        }
                                        className={`${fieldClass} min-h-24 py-2`}
                                        placeholder="For example, I sell to customers through WhatsApp in Wakiso."
                                    />
                                </label>
                                <Errors errors={form.errors} />
                                <Button
                                    type="submit"
                                    className="min-h-11"
                                    disabled={form.processing}
                                >
                                    Send partnership request
                                </Button>
                            </form>
                        ) : (
                            <DialogFooter>
                                <Button
                                    asChild
                                    variant="outline"
                                    className="min-h-11"
                                >
                                    <Link href={`/suppliers/${selected}`}>
                                        Visit public shop
                                    </Link>
                                </Button>
                                {currentApplication?.status === 'approved' && (
                                    <Button
                                        className="min-h-11"
                                        onClick={() => onProducts(selected)}
                                    >
                                        Find products
                                    </Button>
                                )}
                                {allowApply && (
                                    <Button
                                        className="min-h-11"
                                        onClick={() => setApplying(true)}
                                    >
                                        Request partnership
                                    </Button>
                                )}
                            </DialogFooter>
                        )}
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
