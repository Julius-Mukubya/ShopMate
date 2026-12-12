import { Link, useForm } from '@inertiajs/react';
import { ArrowUpRight, Ellipsis, Package, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { productPhoto, searchable } from '@/components/broker/catalogue';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import {
    brokerCard,
    fieldClass,
    Panel,
    PhotoThumb,
    SearchField,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/workspace/ui';
import {
    brokerListingHref,
    calculateBrokerPrice,
    formatBrokerMoney as money,
    listingRestriction,
    listingStatusAction,
    markupLimit,
    parseDecimal,
} from '@/lib/broker';
import { EmptyState, Errors, label } from '@/lib/shop';
import type {
    AvailableProduct,
    BrokerListingItem,
    Decimal,
} from '@/types/broker';

export type ListingDraft = { productId: number; percentage: string };

function markupFromPrice(
    base: number,
    input: string,
    mode: 'price' | 'extra' | 'percent',
) {
    const value = parseDecimal(input);
    if (value === null) return null;
    if (mode === 'percent') return value;
    const extra = mode === 'extra' ? value : value - base;
    if (extra < 0) return null;
    if (extra === 0) return 0;
    return base > 0 ? Math.round((extra * 10_000) / base) / 100 : null;
}

function MarkupPriceDialog({
    product,
    listing,
    draft,
    onClose,
    onDraft,
    onSaved,
}: {
    product: AvailableProduct;
    listing?: BrokerListingItem;
    draft?: ListingDraft;
    onClose: () => void;
    onDraft: (draft: ListingDraft) => void;
    onSaved: () => void;
}) {
    const base = parseDecimal(product.basePrice);
    const cap = markupLimit(product);
    const restriction = listingRestriction(product, listing);
    const initialPercent = draft?.percentage ?? listing?.markupPercent ?? 0;
    const initialPrice =
        calculateBrokerPrice(product, initialPercent)?.buyerPrice ?? base;
    const maximum =
        cap === null
            ? null
            : (calculateBrokerPrice(product, cap)?.buyerPrice ?? null);
    const [input, setInput] = useState(String(initialPrice ?? ''));
    const [mode, setMode] = useState<'price' | 'extra' | 'percent'>('price');
    const [review, setReview] = useState(false);
    const form = useForm({ product_id: product.id, markup_percent: '0' });
    const rawInput = parseDecimal(input);
    const percent = base === null ? null : markupFromPrice(base, input, mode);
    const outsideLimit =
        base !== null &&
        maximum !== null &&
        rawInput !== null &&
        ((mode === 'price' && (rawInput < base || rawInput > maximum)) ||
            (mode === 'extra' &&
                (rawInput < 0 ||
                    Math.round(rawInput * 100) >
                        Math.round((maximum - base) * 100))));
    const estimate =
        percent === null || outsideLimit
            ? null
            : calculateBrokerPrice(product, percent);
    const enteredPrice =
        rawInput === null || base === null || mode === 'percent'
            ? null
            : mode === 'price'
              ? rawInput
              : base + rawInput;

    function changeMode(next: typeof mode) {
        setMode(next);
        const currentValue =
            next === 'percent'
                ? percent
                : next === 'extra'
                  ? estimate?.grossEarning
                  : estimate?.buyerPrice;
        setInput(String(currentValue ?? (next === 'price' ? (base ?? '') : 0)));
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        if (restriction || !estimate || percent === null || form.processing)
            return;
        if (!review) {
            setReview(true);
            return;
        }
        form.transform(() => ({
            product_id: product.id,
            markup_percent: percent.toFixed(2),
        }));
        form.post('/broker/listings', {
            preserveScroll: true,
            onSuccess: onSaved,
        });
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {review
                            ? 'Preview your listing'
                            : listing
                              ? 'Edit selling price'
                              : 'Set your selling price'}
                    </DialogTitle>
                    <DialogDescription>
                        {product.name} · Fulfilled by {product.sellerName}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="flex justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                        <span>Supplier price</span>
                        <strong>{money(base)}</strong>
                    </div>
                    {!review && (
                        <>
                            <label className="block space-y-1 text-sm font-medium">
                                <span>How do you want to set your price?</span>
                                <select
                                    className={fieldClass}
                                    value={mode}
                                    onChange={(event) =>
                                        changeMode(
                                            event.target.value as typeof mode,
                                        )
                                    }
                                >
                                    <option value="price">
                                        Enter my selling price
                                    </option>
                                    <option value="extra">
                                        Add a fixed amount
                                    </option>
                                    <option value="percent">
                                        Add a percentage
                                    </option>
                                </select>
                            </label>
                            <label className="block space-y-1 text-sm font-medium">
                                <span>
                                    {mode === 'price'
                                        ? 'Your selling price (UGX)'
                                        : mode === 'extra'
                                          ? 'Amount to add (UGX)'
                                          : 'Percentage to add'}
                                </span>
                                <Input
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    inputMode="decimal"
                                    className="min-h-11"
                                    value={input}
                                    onChange={(event) =>
                                        setInput(event.target.value)
                                    }
                                    required
                                />
                            </label>
                            {base !== null && maximum !== null && (
                                <p className="text-xs text-slate-600">
                                    The supplier allows a selling price from{' '}
                                    {money(base)} to {money(maximum)}
                                    {cap !== null
                                        ? ` (${cap}% maximum added)`
                                        : ''}
                                    .
                                </p>
                            )}
                        </>
                    )}
                    <dl
                        aria-live="polite"
                        className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-950"
                    >
                        <div className="flex justify-between gap-2">
                            <dt>Your selling price</dt>
                            <dd className="font-bold">
                                {money(estimate?.buyerPrice ?? null)}
                            </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                            <dt>Estimated gross earnings per unit</dt>
                            <dd className="font-bold">
                                {money(estimate?.grossEarning ?? null)}
                            </dd>
                        </div>
                    </dl>
                    {enteredPrice !== null &&
                        estimate &&
                        Math.abs(enteredPrice - estimate.buyerPrice) >=
                            0.01 && (
                            <p className="text-xs text-slate-600">
                                The saved selling price may be rounded to match
                                the supported price step.
                            </p>
                        )}
                    <p className="text-xs text-slate-600">
                        Estimated earnings are before applicable deductions. The
                        supplier keeps their price and fulfils the order.
                    </p>
                    {review && listing?.status === 'paused' && (
                        <p className="text-sm text-sky-900">
                            Saving this price will put the paused listing back
                            on sale.
                        </p>
                    )}
                    {!estimate && !restriction && rawInput !== null && (
                        <p className="text-sm text-red-700">
                            Enter a price within the supplier’s limit.
                        </p>
                    )}
                    {restriction && (
                        <p className="text-sm text-red-700">{restriction}</p>
                    )}
                    <Errors errors={form.errors} />
                    <DialogFooter>
                        {review ? (
                            <Button
                                type="button"
                                variant="outline"
                                className="min-h-11"
                                disabled={form.processing}
                                onClick={() => setReview(false)}
                            >
                                Back to price
                            </Button>
                        ) : (
                            !listing &&
                            percent !== null &&
                            estimate &&
                            !restriction && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11"
                                    onClick={() =>
                                        onDraft({
                                            productId: product.id,
                                            percentage: percent.toFixed(2),
                                        })
                                    }
                                >
                                    Keep as draft
                                </Button>
                            )
                        )}
                        <Button
                            type="submit"
                            className="min-h-11"
                            disabled={
                                form.processing ||
                                !estimate ||
                                Boolean(restriction)
                            }
                        >
                            {form.processing
                                ? 'Saving…'
                                : review
                                  ? listing
                                      ? 'Save selling price'
                                      : 'Add to my shop'
                                  : 'Preview listing'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** Commission products have no price to set: the supplier's price and the commission are fixed. */
function CommissionDialog({
    product,
    listing,
    onClose,
    onSaved,
}: {
    product: AvailableProduct;
    listing?: BrokerListingItem;
    onClose: () => void;
    onSaved: () => void;
}) {
    const form = useForm({ product_id: product.id });
    const restriction = listingRestriction(product, listing);

    function submit(event: FormEvent) {
        event.preventDefault();
        if (restriction || form.processing) return;
        form.post('/broker/listings', {
            preserveScroll: true,
            onSuccess: onSaved,
        });
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !form.processing) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Sell on commission</DialogTitle>
                    <DialogDescription>
                        {product.name} · Fulfilled by {product.sellerName}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <dl className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-950">
                        <div className="flex justify-between gap-2">
                            <dt>Selling price (set by the supplier)</dt>
                            <dd className="font-bold">
                                {money(product.basePrice)}
                            </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                            <dt>Your commission</dt>
                            <dd className="font-bold">
                                {product.earningPercent ?? 0}%
                            </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                            <dt>Estimated earning per unit</dt>
                            <dd className="font-bold">
                                {money(product.earningPerUnit)}
                            </dd>
                        </div>
                    </dl>
                    <p className="text-xs text-slate-600">
                        Customers pay the supplier's price. Your commission
                        comes out of the supplier's amount, before applicable
                        deductions.{' '}
                        {product.requiresApproval
                            ? 'The supplier approves each broker for this product.'
                            : ''}{' '}
                        {product.positionsOpen} of {product.positionsLimit}{' '}
                        broker positions open.
                    </p>
                    {restriction && (
                        <p className="text-sm text-red-700">{restriction}</p>
                    )}
                    <Errors errors={form.errors} />
                    <DialogFooter>
                        <Button
                            type="submit"
                            className="min-h-11"
                            disabled={form.processing || Boolean(restriction)}
                        >
                            {form.processing
                                ? 'Saving…'
                                : product.requiresApproval
                                  ? 'Ask to sell this product'
                                  : 'Add to my shop'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function SellingPriceDialog(
    props: Parameters<typeof MarkupPriceDialog>[0],
) {
    return props.product.earningModel === 'commission' ? (
        <CommissionDialog
            product={props.product}
            listing={props.listing}
            onClose={props.onClose}
            onSaved={props.onSaved}
        />
    ) : (
        <MarkupPriceDialog {...props} />
    );
}

const productFilters = [
    'All Products',
    'Products From Suppliers',
    'My Own Products',
    'Drafts',
    'Out of Stock',
    'Unavailable Products',
] as const;
const priceDifference = (selling: Decimal, supplier: Decimal) => {
    const price = parseDecimal(selling);
    const base = parseDecimal(supplier);
    return price === null || base === null
        ? null
        : Math.round((price - base) * 100) / 100;
};

export function MyProducts({
    catalogue,
    drafts,
    canSell,
    onPrice,
    onShare,
    onSupplier,
    onForgetDraft,
}: {
    catalogue: BrokerCatalogue;
    drafts: ListingDraft[];
    canSell: boolean;
    onPrice: (product: AvailableProduct, listing?: BrokerListingItem) => void;
    onShare: (listing: BrokerListingItem) => void;
    onSupplier: (sellerId: number) => void;
    onForgetDraft: (productId: number) => void;
}) {
    const [filter, setFilter] =
        useState<(typeof productFilters)[number]>('All Products');
    const [query, setQuery] = useState('');
    const [detailId, setDetailId] = useState<number | null>(null);
    const form = useForm<{ status: 'active' | 'paused' }>({ status: 'active' });
    const productsById = new Map(
        catalogue.availableProducts.map((product) => [product.id, product]),
    );
    const detail = catalogue.listings.find(
        (listing) => listing.id === detailId,
    );
    const selectedProduct = detail
        ? productsById.get(detail.productId)
        : undefined;
    const visible = catalogue.listings.filter((listing) => {
        const product = productsById.get(listing.productId);
        return (
            searchable(query, listing.productName, listing.sellerName) &&
            (filter !== 'Out of Stock' || product?.inStock === false) &&
            (filter !== 'Unavailable Products' ||
                Boolean(listingRestriction(product, listing)))
        );
    });

    function toggle(listing: BrokerListingItem) {
        const status = listingStatusAction(
            listing,
            productsById.get(listing.productId),
        );
        if (!status || form.processing) return;
        form.clearErrors();
        form.transform(() => ({ status }));
        form.patch(`/broker/listings/${listing.id}`, { preserveScroll: true });
    }

    function card(listing: BrokerListingItem) {
        const product = productsById.get(listing.productId);
        const restriction = listingRestriction(product, listing);
        const statusAction = listingStatusAction(listing, product);
        return (
            <li
                key={listing.id}
                className={`${brokerCard} flex flex-col gap-3`}
            >
                <div className="flex items-start gap-3">
                    <PhotoThumb
                        src={
                            listing.image ??
                            product?.image ??
                            productPhoto(
                                listing.productId,
                                catalogue.discoverShops,
                            )
                        }
                        className="size-16"
                    />
                    <div className="min-w-0 flex-1">
                        <h3 className="font-bold break-words">
                            {listing.productName}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-600">
                            {listing.sellerName}
                        </p>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-11"
                                aria-label={`More actions for ${listing.productName}`}
                            >
                                <Ellipsis aria-hidden="true" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                onSelect={() => setDetailId(listing.id)}
                            >
                                View listing details
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link
                                    href={
                                        listing.status === 'active'
                                            ? brokerListingHref(
                                                  listing.productId,
                                                  listing.id,
                                              )
                                            : `/product/${listing.productId}`
                                    }
                                >
                                    Preview product
                                </Link>
                            </DropdownMenuItem>
                            {listing.status === 'active' && (
                                <DropdownMenuItem
                                    onSelect={() => onShare(listing)}
                                >
                                    Share product
                                </DropdownMenuItem>
                            )}
                            {product && (
                                <DropdownMenuItem
                                    onSelect={() =>
                                        onSupplier(product.sellerId)
                                    }
                                >
                                    View supplier
                                </DropdownMenuItem>
                            )}
                            {statusAction && (
                                <DropdownMenuItem
                                    disabled={form.processing}
                                    onSelect={() => toggle(listing)}
                                >
                                    {statusAction === 'active'
                                        ? 'Resume listing'
                                        : 'Pause listing'}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                        <dt className="text-slate-600">Supplier price</dt>
                        <dd>{money(listing.basePrice)}</dd>
                    </div>
                    <div>
                        <dt className="text-slate-600">Your selling price</dt>
                        <dd className="font-bold">
                            {money(listing.listingPrice)}
                        </dd>
                    </div>
                    <div className="col-span-2">
                        <dt className="text-slate-600">
                            {listing.earningModel === 'commission'
                                ? `Commission (${listing.commissionPercent}%) per unit`
                                : 'Estimated gross per unit'}
                        </dt>
                        <dd className="font-semibold text-sky-900">
                            {listing.earningModel === 'commission'
                                ? money(
                                      (Number(listing.basePrice) *
                                          Number(listing.commissionPercent)) /
                                          100,
                                  )
                                : money(
                                      priceDifference(
                                          listing.listingPrice,
                                          listing.basePrice,
                                      ),
                                  )}
                        </dd>
                    </div>
                </dl>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge
                        tone={listing.status === 'active' ? 'green' : 'grey'}
                    >
                        {label(listing.status)}
                    </Badge>
                    <span className="text-xs text-slate-600">
                        {product?.inStock === false
                            ? 'Out of stock'
                            : product?.inStock === true
                              ? 'In stock at supplier'
                              : 'Stock is managed by the supplier'}
                    </span>
                </div>
                {restriction && (
                    <p className="text-sm text-slate-600">{restriction}</p>
                )}
                {listing.needsAcceptance && (
                    <div
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
                    >
                        The supplier changed how you earn on this product. It is
                        not on sale until you accept the new terms.
                        {product?.earningModel === 'commission' ? (
                            <Button
                                className="mt-2 min-h-11"
                                disabled={form.processing}
                                onClick={() =>
                                    form.post(
                                        `/broker/listings/${listing.id}/accept`,
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Accept new terms
                            </Button>
                        ) : (
                            ' Set a selling price within the new limit below.'
                        )}
                    </div>
                )}
                <div className="mt-auto">
                    <div className="flex flex-wrap gap-2">
                        {product?.earningModel !== 'commission' && (
                            <Button
                                className="min-h-11"
                                disabled={Boolean(restriction)}
                                onClick={() =>
                                    product && onPrice(product, listing)
                                }
                            >
                                Edit selling price
                            </Button>
                        )}
                        {['active', 'paused', 'awaiting_approval'].includes(
                            listing.status,
                        ) && (
                            <Button
                                variant="outline"
                                className="min-h-11"
                                disabled={form.processing}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            'Stop selling this product for good? Another broker can take your place.',
                                        )
                                    ) {
                                        form.post(
                                            `/broker/listings/${listing.id}/end`,
                                            { preserveScroll: true },
                                        );
                                    }
                                }}
                            >
                                Stop selling
                            </Button>
                        )}
                    </div>
                </div>
            </li>
        );
    }

    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-600">
                Suppliers manage stock and delivery for products you source.
                Your own products use the Seller Centre.
            </p>
            <div className="flex flex-wrap gap-2" aria-label="Product groups">
                {productFilters.map((option) => (
                    <Button
                        key={option}
                        variant={filter === option ? 'default' : 'outline'}
                        className="min-h-11"
                        aria-pressed={filter === option}
                        onClick={() => setFilter(option)}
                    >
                        {option}
                    </Button>
                ))}
            </div>
            <Errors errors={form.errors} />
            {(filter === 'My Own Products' ||
                (filter === 'All Products' && canSell)) && (
                <Panel title="My Own Products">
                    <p className="text-sm text-slate-600">
                        {canSell
                            ? 'Use the Seller Centre for your own product photos, stock, pricing and fulfilment.'
                            : 'Open your own shop to list products you own.'}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button asChild variant="outline" className="min-h-11">
                            <Link href={canSell ? '/seller/products' : '/sell'}>
                                <Package className="size-4" />
                                {canSell
                                    ? 'Manage my own products'
                                    : 'Open my own shop'}
                            </Link>
                        </Button>
                        {canSell && (
                            <Button asChild className="min-h-11">
                                <Link href="/seller/products/create">
                                    Add my own product
                                </Link>
                            </Button>
                        )}
                    </div>
                </Panel>
            )}
            {filter === 'Drafts' ? (
                <Panel title="Listing drafts">
                    <p className="mb-3 text-sm text-slate-600">
                        Drafts stay in this workspace session. Customers only
                        see a listing after you add it to your shop.
                    </p>
                    {!drafts.length ? (
                        <EmptyState title="No drafts yet" />
                    ) : (
                        <ul className="space-y-2">
                            {drafts.map((draft) => {
                                const product = productsById.get(
                                    draft.productId,
                                );
                                const draftListing = catalogue.listings.find(
                                    (listing) =>
                                        listing.productId === draft.productId,
                                );
                                const restriction = listingRestriction(
                                    product,
                                    draftListing,
                                );
                                return (
                                    <li
                                        key={draft.productId}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"
                                    >
                                        <span className="font-semibold">
                                            {product?.name ??
                                                'Product no longer available'}
                                        </span>
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                variant="outline"
                                                disabled={Boolean(restriction)}
                                                className="min-h-11"
                                                onClick={() =>
                                                    product &&
                                                    onPrice(
                                                        product,
                                                        draftListing,
                                                    )
                                                }
                                            >
                                                Resume draft
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                className="min-h-11"
                                                onClick={() =>
                                                    onForgetDraft(
                                                        draft.productId,
                                                    )
                                                }
                                            >
                                                Discard draft
                                            </Button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Panel>
            ) : (
                filter !== 'My Own Products' && (
                    <>
                        <SearchField
                            label="Search my products"
                            value={query}
                            onChange={setQuery}
                        />
                        {visible.length ? (
                            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {visible.map(card)}
                            </ul>
                        ) : (
                            <EmptyState
                                title={
                                    filter === 'Out of Stock'
                                        ? 'No listings report an out-of-stock status'
                                        : 'No matching listings'
                                }
                            >
                                {filter === 'Out of Stock' ? (
                                    'Live stock counts are shown when the supplier provides them.'
                                ) : (
                                    <Link
                                        href="/broker/dashboard?section=find-products"
                                        className="text-sky-800 underline"
                                    >
                                        Find products to sell
                                    </Link>
                                )}
                            </EmptyState>
                        )}
                    </>
                )
            )}
            <Dialog
                open={Boolean(detail)}
                onOpenChange={(open) => {
                    if (!open) setDetailId(null);
                }}
            >
                {detail && (
                    <DialogContent className="max-h-[90dvh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>{detail.productName}</DialogTitle>
                            <DialogDescription>
                                Fulfilled by {detail.sellerName}
                            </DialogDescription>
                        </DialogHeader>
                        <PhotoThumb
                            src={
                                detail.image ??
                                productPhoto(
                                    detail.productId,
                                    catalogue.discoverShops,
                                )
                            }
                            className="aspect-[2/1] w-full"
                        />
                        <dl className="grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <dt>Supplier price</dt>
                                <dd className="font-bold">
                                    {money(detail.basePrice)}
                                </dd>
                            </div>
                            <div>
                                <dt>Your selling price</dt>
                                <dd className="font-bold">
                                    {money(detail.listingPrice)}
                                </dd>
                            </div>
                            <div>
                                <dt>Estimated gross earnings</dt>
                                <dd className="font-bold">
                                    {money(
                                        priceDifference(
                                            detail.listingPrice,
                                            detail.basePrice,
                                        ),
                                    )}
                                </dd>
                            </div>
                            <div>
                                <dt>Listing status</dt>
                                <dd className="font-bold">
                                    {label(detail.status)}
                                </dd>
                            </div>
                        </dl>
                        <p className="text-sm text-slate-600">
                            {listingRestriction(selectedProduct, detail) ??
                                'The supplier manages stock. Listing views and exact sales attribution are not available here yet.'}
                        </p>
                        <DialogFooter>
                            <Button
                                asChild
                                variant="outline"
                                className="min-h-11"
                            >
                                <Link href={`/product/${detail.productId}`}>
                                    <ArrowUpRight className="size-4" /> Product
                                    details
                                </Link>
                            </Button>
                            {detail.status === 'active' && (
                                <Button
                                    className="min-h-11"
                                    onClick={() => {
                                        setDetailId(null);
                                        onShare(detail);
                                    }}
                                >
                                    <Share2 className="size-4" /> Share
                                </Button>
                            )}
                        </DialogFooter>
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
