import { Link } from '@inertiajs/react';
import {
    BadgeCheck,
    Clock,
    LayoutGrid,
    RotateCw,
    Search,
    Store,
    X,
} from 'lucide-react';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import { useSearchSuggestions } from '@/hooks/use-search-suggestions';
import { Spinner } from '@/components/ui/spinner';
import { money } from '@/lib/shop';

const heading =
    'px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted-ink uppercase';
const row =
    'flex min-h-14 items-center gap-3 px-3 py-2 text-left hover:bg-page active:bg-page';

/**
 * The panel under the search box. Empty box: recent searches. Typing: real
 * products and shops that match, with links to see them all. Nothing here
 * leaves the page until the shopper picks something.
 */
export default function SearchResults({
    query,
    onQuery,
    onDone,
}: {
    query: string;
    /** Puts a recent search back into the box. */
    onQuery: (value: string) => void;
    /** Called when the shopper picks something and the panel should close. */
    onDone: () => void;
}) {
    const { enabled, data, loading, failed, retry } =
        useSearchSuggestions(query);
    const { recent, add, remove, clear } = useRecentSearches();
    const term = query.trim();
    const picked = () => {
        add(term);
        onDone();
    };

    if (!enabled) {
        return recent.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-ink">
                Search for products or shops.
            </p>
        ) : (
            <div>
                <div className="flex items-center justify-between pr-2">
                    <h3 className={heading}>Recent searches</h3>
                    <button
                        type="button"
                        onClick={clear}
                        className="min-h-9 rounded-md px-2 text-xs font-semibold text-brand hover:bg-brand-light"
                    >
                        Clear history
                    </button>
                </div>
                <ul>
                    {recent.map((item) => (
                        <li key={item} className="flex items-center">
                            <button
                                type="button"
                                onClick={() => onQuery(item)}
                                className={`${row} min-w-0 flex-1`}
                            >
                                <Clock
                                    aria-hidden="true"
                                    className="h-4.5 w-4.5 shrink-0 text-muted-ink"
                                />
                                <span className="truncate text-sm text-ink">
                                    {item}
                                </span>
                            </button>
                            <button
                                type="button"
                                aria-label={`Remove ${item} from recent searches`}
                                onClick={() => remove(item)}
                                className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-ink hover:text-ink"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted-ink">
                <Spinner className="h-5 w-5 text-brand" />
                Searching…
            </div>
        );
    }

    if (failed || !data) {
        return (
            <div className="px-4 py-6 text-center">
                <p className="text-sm text-ink">
                    We could not load results. Check your connection.
                </p>
                <button
                    type="button"
                    onClick={retry}
                    className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-brand px-4 text-sm font-semibold text-brand hover:bg-brand-light"
                >
                    <RotateCw aria-hidden="true" className="h-4 w-4" />
                    Try again
                </button>
            </div>
        );
    }

    const nothing =
        data.products.length === 0 &&
        data.shops.length === 0 &&
        data.brokers.length === 0 &&
        data.categories.length === 0;

    if (nothing) {
        return (
            <div className="px-4 py-7 text-center">
                <p className="text-sm font-semibold text-ink">
                    No products or shops match “{term}”
                </p>
                <p className="mt-1 text-sm text-muted-ink">
                    Check the spelling, or try a shorter word.
                </p>
                <Link
                    href="/requests"
                    onClick={picked}
                    className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                    Request this product
                </Link>
            </div>
        );
    }

    return (
        <div>
            {data.categories.length > 0 && (
                <>
                    <h3 className={heading}>Categories</h3>
                    <ul>
                        {data.categories.map((category) => (
                            <li key={category.id}>
                                <Link
                                    href={`/category/${category.id}`}
                                    onClick={picked}
                                    className={row}
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand">
                                        <LayoutGrid
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                    </span>
                                    <span className="truncate text-sm text-ink">
                                        Browse {category.name}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {data.products.length > 0 && (
                <>
                    <h3 className={heading}>Products</h3>
                    <ul>
                        {data.products.map((product) => (
                            <li key={product.id}>
                                <Link
                                    href={`/product/${product.id}`}
                                    onClick={picked}
                                    className={row}
                                >
                                    {product.image ? (
                                        <img
                                            src={product.image}
                                            alt=""
                                            width={44}
                                            height={44}
                                            loading="lazy"
                                            className="h-11 w-11 shrink-0 rounded-lg bg-page object-cover"
                                        />
                                    ) : (
                                        <span className="h-11 w-11 shrink-0 rounded-lg bg-page" />
                                    )}
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium text-ink">
                                            {product.name}
                                        </span>
                                        <span className="block text-sm font-bold text-ink">
                                            {product.priceVaries && (
                                                <span className="text-xs font-medium text-muted-ink">
                                                    From{' '}
                                                </span>
                                            )}
                                            {money(product.price)}
                                        </span>
                                        <span className="block truncate text-xs text-muted-ink">
                                            {product.seller}
                                            {product.stock !== 'Available' &&
                                                product.stock !==
                                                    'In stock' && (
                                                    <span
                                                        className={
                                                            product.inStock
                                                                ? 'text-amber-700'
                                                                : 'text-danger'
                                                        }
                                                    >
                                                        {' · '}
                                                        {product.stock}
                                                    </span>
                                                )}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Link
                        href={`/products?search=${encodeURIComponent(term)}`}
                        onClick={picked}
                        className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-brand hover:bg-brand-light"
                    >
                        <Search aria-hidden="true" className="h-4 w-4" />
                        See all {data.productTotal} product
                        {data.productTotal === 1 ? '' : 's'}
                    </Link>
                </>
            )}
            {data.brokers.length > 0 && (
                <>
                    <h3 className={heading}>Brokers</h3>
                    <ul>
                        {data.brokers.map((broker) => (
                            <li key={broker.id}>
                                <Link
                                    href={`/brokers/${broker.slug}`}
                                    onClick={picked}
                                    className={row}
                                >
                                    {broker.logo ? (
                                        <img
                                            src={broker.logo}
                                            alt=""
                                            width={44}
                                            height={44}
                                            loading="lazy"
                                            className="h-11 w-11 shrink-0 rounded-full bg-page object-cover"
                                        />
                                    ) : (
                                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand">
                                            {broker.name
                                                .charAt(0)
                                                .toUpperCase()}
                                        </span>
                                    )}
                                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                                        {broker.name}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Link
                        href={`/brokers?search=${encodeURIComponent(term)}`}
                        onClick={picked}
                        className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-brand hover:bg-brand-light"
                    >
                        <Store aria-hidden="true" className="h-4 w-4" />
                        See all {data.brokerTotal} broker
                        {data.brokerTotal === 1 ? '' : 's'}
                    </Link>
                </>
            )}
            {data.shops.length > 0 && (
                <>
                    <h3 className={heading}>Shops</h3>
                    <ul>
                        {data.shops.map((shop) => (
                            <li key={shop.id}>
                                <Link
                                    href={`/suppliers/${shop.id}`}
                                    onClick={picked}
                                    className={row}
                                >
                                    {shop.logo ? (
                                        <img
                                            src={shop.logo}
                                            alt=""
                                            width={44}
                                            height={44}
                                            loading="lazy"
                                            className="h-11 w-11 shrink-0 rounded-full bg-page object-cover"
                                        />
                                    ) : (
                                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand">
                                            <Store
                                                aria-hidden="true"
                                                className="h-5 w-5"
                                            />
                                        </span>
                                    )}
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1 text-sm font-medium text-ink">
                                            <span className="truncate">
                                                {shop.name}
                                            </span>
                                            {shop.isVerified && (
                                                <BadgeCheck
                                                    aria-label="Verified shop"
                                                    role="img"
                                                    className="h-4 w-4 shrink-0 text-brand"
                                                />
                                            )}
                                        </span>
                                        {shop.category && (
                                            <span className="block truncate text-xs text-muted-ink">
                                                {shop.category}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <Link
                        href={`/suppliers?search=${encodeURIComponent(term)}`}
                        onClick={picked}
                        className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-brand hover:bg-brand-light"
                    >
                        <Store aria-hidden="true" className="h-4 w-4" />
                        See all {data.shopTotal} shop
                        {data.shopTotal === 1 ? '' : 's'}
                    </Link>
                </>
            )}
        </div>
    );
}
