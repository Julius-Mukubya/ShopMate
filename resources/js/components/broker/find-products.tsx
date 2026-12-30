import { useMemo, useState } from 'react';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import { ShopLogo } from '@/components/marketplace/shop-cards';
import {
    brokerCard,
    fieldClass,
    PhotoThumb,
    SearchField,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/workspace/ui';
import {
    formatBrokerMoney as money,
    listingRestriction,
    markupLimit,
    parseDecimal,
} from '@/lib/broker';
import { EmptyState } from '@/lib/shop';
import type { AvailableProduct } from '@/types/broker';

type Sort = 'recommended' | 'price-low' | 'price-high';

/**
 * Products from the suppliers this broker is approved with. Everything on this
 * page comes from the database: nothing here is sample data.
 */
export default function FindProducts({
    catalogue,
    initialSupplier = '',
    onSell,
    onSupplier,
}: {
    catalogue: BrokerCatalogue;
    initialSupplier?: string;
    onSell: (product: AvailableProduct) => void;
    onSupplier: (sellerId: number) => void;
}) {
    const [query, setQuery] = useState('');
    const [supplier, setSupplier] = useState(initialSupplier);
    const [category, setCategory] = useState('');
    const [inStockOnly, setInStockOnly] = useState(false);
    const [sort, setSort] = useState<Sort>('recommended');

    const listings = useMemo(
        () =>
            new Map(
                catalogue.listings.map((listing) => [
                    listing.productId,
                    listing,
                ]),
            ),
        [catalogue.listings],
    );
    const suppliers = useMemo(
        () =>
            [
                ...new Map(
                    catalogue.availableProducts.map((product) => [
                        String(product.sellerId),
                        product.sellerName,
                    ]),
                ),
            ].sort((a, b) => a[1].localeCompare(b[1])),
        [catalogue.availableProducts],
    );
    const categories = useMemo(
        () =>
            [
                ...new Set(
                    catalogue.availableProducts
                        .map((product) => product.category)
                        .filter((value): value is string => Boolean(value)),
                ),
            ].sort((a, b) => a.localeCompare(b)),
        [catalogue.availableProducts],
    );

    const needle = query.trim().toLocaleLowerCase();
    const shown = catalogue.availableProducts
        .filter((product) => !supplier || String(product.sellerId) === supplier)
        .filter((product) => !category || product.category === category)
        .filter((product) => !inStockOnly || product.inStock !== false)
        .filter(
            (product) =>
                !needle ||
                [product.name, product.sellerName, product.category ?? ''].some(
                    (value) => value.toLocaleLowerCase().includes(needle),
                ),
        )
        .sort((a, b) => {
            const left = parseDecimal(a.basePrice) ?? 0;
            const right = parseDecimal(b.basePrice) ?? 0;

            return sort === 'price-low'
                ? left - right
                : sort === 'price-high'
                  ? right - left
                  : 0;
        });

    return (
        <div className="space-y-4">
            <header>
                <h2 className="text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-bold">
                    Find products to sell
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    Products from suppliers that approved you. Choose one and
                    set your own selling price within the supplier&apos;s markup
                    limit.
                </p>
            </header>

            {catalogue.availableProducts.length === 0 ? (
                <EmptyState title="No products to sell yet">
                    Apply to a supplier under Find Suppliers. Once they approve
                    you, their resellable products appear here.
                </EmptyState>
            ) : (
                <>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="sm:col-span-2 lg:col-span-4">
                            <SearchField
                                label="Search products or suppliers"
                                value={query}
                                onChange={setQuery}
                            />
                        </div>
                        <select
                            aria-label="Supplier"
                            value={supplier}
                            onChange={(event) =>
                                setSupplier(event.target.value)
                            }
                            className={fieldClass}
                        >
                            <option value="">All suppliers</option>
                            {suppliers.map(([id, name]) => (
                                <option key={id} value={id}>
                                    {name}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Category"
                            value={category}
                            onChange={(event) =>
                                setCategory(event.target.value)
                            }
                            className={fieldClass}
                        >
                            <option value="">All categories</option>
                            {categories.map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Sort"
                            value={sort}
                            onChange={(event) =>
                                setSort(event.target.value as Sort)
                            }
                            className={fieldClass}
                        >
                            <option value="recommended">Recommended</option>
                            <option value="price-low">
                                Price: low to high
                            </option>
                            <option value="price-high">
                                Price: high to low
                            </option>
                        </select>
                        <label className="flex min-h-11 items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={inStockOnly}
                                onChange={(event) =>
                                    setInStockOnly(event.target.checked)
                                }
                            />
                            In stock only
                        </label>
                    </div>

                    {shown.length === 0 ? (
                        <p className="py-8 text-center text-sm text-slate-600">
                            No products match.
                        </p>
                    ) : (
                        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {shown.map((product) => {
                                const listing = listings.get(product.id);
                                const blocked = listingRestriction(
                                    product,
                                    listing,
                                );
                                const limit = markupLimit(product);

                                return (
                                    <li
                                        key={product.id}
                                        className={`${brokerCard} flex flex-col gap-3`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <PhotoThumb
                                                src={product.image}
                                                className="size-16"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <h3 className="font-bold break-words">
                                                    {product.name}
                                                </h3>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onSupplier(
                                                            product.sellerId,
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline"
                                                >
                                                    <ShopLogo
                                                        shop={{
                                                            name: product.sellerName,
                                                            logo:
                                                                product.sellerLogo ??
                                                                null,
                                                        }}
                                                        className="size-5 border text-[10px]"
                                                    />
                                                    {product.sellerName}
                                                </button>
                                            </div>
                                        </div>
                                        <dl className="grid grid-cols-2 gap-2 text-sm">
                                            <div>
                                                <dt className="text-slate-600">
                                                    Supplier price
                                                </dt>
                                                <dd className="font-semibold">
                                                    {money(product.basePrice)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-slate-600">
                                                    {product.earningModel ===
                                                    'commission'
                                                        ? 'Commission'
                                                        : 'Highest markup'}
                                                </dt>
                                                <dd className="font-semibold">
                                                    {product.earningModel ===
                                                    'commission'
                                                        ? `${product.earningPercent ?? '—'}%`
                                                        : limit === null
                                                          ? '—'
                                                          : `${limit}%`}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-slate-600">
                                                    {product.earningModel ===
                                                    'commission'
                                                        ? 'You earn per unit'
                                                        : 'Up to, per unit'}
                                                </dt>
                                                <dd className="font-semibold text-sky-900">
                                                    {money(
                                                        product.earningPerUnit ??
                                                            product.maxEarningPerUnit,
                                                    )}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-slate-600">
                                                    Broker places
                                                </dt>
                                                <dd className="font-semibold">
                                                    {product.positionsOpen === 0
                                                        ? 'Full'
                                                        : `${product.positionsOpen} of ${product.positionsLimit} open`}
                                                </dd>
                                            </div>
                                        </dl>
                                        <div className="mt-auto flex flex-wrap items-center gap-2">
                                            {product.inStock === false && (
                                                <Badge tone="amber">
                                                    Out of stock
                                                </Badge>
                                            )}
                                            {listing && (
                                                <Badge tone="green">
                                                    In My Products
                                                </Badge>
                                            )}
                                            {product.requiresApproval && (
                                                <Badge tone="grey">
                                                    Supplier approves
                                                </Badge>
                                            )}
                                        </div>
                                        {blocked ? (
                                            <p className="text-sm text-slate-600">
                                                {blocked}
                                            </p>
                                        ) : (
                                            <Button
                                                type="button"
                                                className="min-h-11"
                                                onClick={() => onSell(product)}
                                            >
                                                {listing
                                                    ? 'Change my price'
                                                    : 'Set price and add'}
                                            </Button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </>
            )}
        </div>
    );
}
