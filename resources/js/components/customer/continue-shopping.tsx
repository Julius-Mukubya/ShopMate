import { Link } from '@inertiajs/react';
import { History, Search, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import ProductCard from '@/components/marketplace/product-card';
import { Panel } from '@/components/supplier/kit';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import type { ProductCardData } from '@/lib/shop';
import { viewedIds } from '@/lib/shopper';

/**
 * The way back to shopping, under the dashboard tiles: what the shopper searched for and looked at on this device
 * (kept on the device, never on the server), with today's prices. A first visit shows only the way to browse.
 */
export default function ContinueShopping() {
    const { recent, remove, clear } = useRecentSearches();
    const [products, setProducts] = useState<ProductCardData[]>([]);

    useEffect(() => {
        const ids = viewedIds();

        if (ids.length === 0) {
            return;
        }

        const controller = new AbortController();
        fetch(`/recently-viewed?ids=${ids.join(',')}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : []))
            .then((cards: ProductCardData[]) => setProducts(cards.slice(0, 8)))
            .catch(() => {});

        return () => controller.abort();
    }, []);

    return (
        <Panel
            title="Continue shopping"
            action={
                <Link
                    href="/products"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                    <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                    Browse products
                </Link>
            }
        >
            {recent.length > 0 && (
                <div className="mb-4">
                    <div className="mb-2 flex items-center justify-between">
                        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                            <History
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                            />
                            Recent searches
                        </p>
                        <button
                            type="button"
                            onClick={clear}
                            className="min-h-9 px-1 text-xs font-semibold text-brand hover:underline"
                        >
                            Clear
                        </button>
                    </div>
                    <ul className="flex flex-wrap gap-2">
                        {recent.map((term) => (
                            <li
                                key={term}
                                className="flex items-center rounded-full border border-line bg-white"
                            >
                                <Link
                                    href={`/products?search=${encodeURIComponent(term)}`}
                                    className="flex min-h-9 items-center gap-1.5 pr-1 pl-3 text-sm font-medium"
                                >
                                    <Search
                                        aria-hidden="true"
                                        className="h-3.5 w-3.5 text-muted-ink"
                                    />
                                    {term}
                                </Link>
                                <button
                                    type="button"
                                    aria-label={`Remove ${term}`}
                                    onClick={() => remove(term)}
                                    className="flex h-9 w-8 items-center justify-center text-muted-ink hover:text-ink"
                                >
                                    <X
                                        aria-hidden="true"
                                        className="h-3.5 w-3.5"
                                    />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {products.length > 0 ? (
                <>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                        Recently viewed
                    </p>
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                        {products.map((product) => (
                            <li key={product.key}>
                                <ProductCard product={product} />
                            </li>
                        ))}
                    </ul>
                </>
            ) : (
                recent.length === 0 && (
                    <p className="text-sm text-muted-ink">
                        Products you look at and the things you search for will
                        show up here, so you can pick up where you left off.
                    </p>
                )
            )}
        </Panel>
    );
}
