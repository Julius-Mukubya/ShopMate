import { Link, router } from '@inertiajs/react';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import CatalogFilterPanel, {
    multiKeys,
    selectedValues,
    toQuery,
    withValues,
} from '@/components/marketplace/catalog-filters';
import type {
    CatalogFilters,
    Facet,
} from '@/components/marketplace/catalog-filters';
import {
    ProductGrid,
    ProductGridSkeleton,
} from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { categoryPhoto } from '@/lib/category-photos';
import { EmptyState, Pagination, priceRangeLabel } from '@/lib/shop';
import type { Category, Paginated, ProductCardData } from '@/lib/shop';

export type CatalogProps = {
    categoryId: string | null;
    categories: Category[];
    filters: CatalogFilters;
    facets: Facet[];
    products: Paginated<ProductCardData>;
    intro?: string | null;
};

const sorts = [
    { value: 'recommended', label: 'Recommended' },
    { value: 'newest', label: 'Newest first' },
    { value: 'price-asc', label: 'Price: low to high' },
    { value: 'price-desc', label: 'Price: high to low' },
    { value: 'discount', label: 'Biggest discount' },
];

// The filter column takes room on desktop, so one column fewer than elsewhere.
const catalogGridClass =
    'grid grid-cols-2 gap-x-1.5 gap-y-2 sm:grid-cols-3 md:gap-2 xl:grid-cols-5 min-[90rem]:grid-cols-6';

export default function CatalogView({
    categoryId,
    categories,
    filters,
    facets,
    products,
    intro,
}: CatalogProps) {
    const [sheetOpen, setSheetOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const categoryName =
        categories.find((item) => item.id === categoryId)?.name ?? null;
    const range = priceRangeLabel(filters.min, filters.max);
    // "Shop by price" opens all products in a range: name the page after it.
    const title = categoryName ?? (range || 'All products');
    const base = categoryId ? `/category/${categoryId}` : '/products';
    const banner = categoryPhoto(categoryId, 'wide');

    // Filters, sorting and pages reload this list: show placeholders meanwhile.
    useEffect(() => {
        const stopStart = router.on('start', (event) => {
            const { method, url } = event.detail.visit;

            if (method === 'get' && url.pathname === window.location.pathname) {
                setLoading(true);
            }
        });
        const stopFinish = router.on('finish', () => setLoading(false));

        return () => {
            stopStart();
            stopFinish();
        };
    }, []);

    const apply = (next: CatalogFilters) =>
        router.get(base, toQuery(next), {
            preserveScroll: true,
            // The list shows placeholders while it loads.
            headers: LOCAL_SPINNER,
        });

    const label = (key: string, value: string) =>
        facets
            .find((facet) => facet.key === key)
            ?.options.find((option) => option.value === value)?.label ?? value;

    // Every active filter as a removable chip.
    const chips: { key: string; text: string; remove: CatalogFilters }[] = [];

    if (filters.subcategory) {
        chips.push({
            key: 'subcategory',
            text: filters.subcategory,
            remove: { ...filters, subcategory: '' },
        });
    }

    // On "Shop by price" pages the range is already the page title.
    if (range && categoryName) {
        chips.push({
            key: 'price',
            text: range,
            remove: { ...filters, min: '', max: '' },
        });
    }

    if (filters.deals) {
        chips.push({
            key: 'deals',
            text: 'On sale',
            remove: { ...filters, deals: false },
        });
    }

    for (const key of multiKeys(filters)) {
        const values = selectedValues(filters, key);

        for (const value of values) {
            chips.push({
                key: `${key}-${value}`,
                text: label(key, value),
                remove: withValues(
                    filters,
                    key,
                    values.filter((item) => item !== value),
                ),
            });
        }
    }

    if (filters.rating) {
        chips.push({
            key: 'rating',
            text: `${filters.rating}★ & up`,
            remove: { ...filters, rating: 0 },
        });
    }

    if (filters.verified) {
        chips.push({
            key: 'verified',
            text: 'Verified shops',
            remove: { ...filters, verified: false },
        });
    }

    const cleared: CatalogFilters = {
        ...filters,
        subcategory: '',
        min: categoryName ? '' : filters.min,
        max: categoryName ? '' : filters.max,
        deals: false,
        rating: 0,
        verified: false,
        details: {},
        color: [],
        size: [],
    };

    const panel = (
        <CatalogFilterPanel
            // Resets the typed price when the range changes elsewhere.
            key={`${filters.min}-${filters.max}`}
            filters={filters}
            facets={facets}
            categoryId={categoryId}
            categoryName={categoryName}
            onChange={(next) => {
                setSheetOpen(false);
                apply(next);
            }}
        />
    );

    const count = `${products.total.toLocaleString('en-UG')} ${products.total === 1 ? 'result' : 'results'}`;

    return (
        <>
            <StorefrontPageLayout searchQuery={filters.search}>
                <div className="mx-auto max-w-[1440px] px-3.5 py-4 md:px-6 lg:px-8">
                    {banner && !filters.search ? (
                        // Category pages open on the category's photo.
                        <div className="relative h-28 overflow-hidden rounded-xl bg-gray-200 sm:h-40">
                            <img
                                src={banner}
                                alt=""
                                width={960}
                                height={360}
                                className="absolute inset-0 h-full w-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
                            <div className="relative flex h-full flex-col justify-end p-4 sm:p-6">
                                <h1 className="text-2xl font-bold text-white sm:text-3xl">
                                    {title}
                                </h1>
                            </div>
                        </div>
                    ) : (
                        <h1 className="text-xl font-bold text-ink sm:text-2xl">
                            {filters.search
                                ? `Results for “${filters.search}”`
                                : title}
                        </h1>
                    )}

                    {intro && !filters.search && (
                        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                            {intro}
                        </p>
                    )}

                    <div className="mt-4 grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
                        <aside
                            aria-label="Filters"
                            className="hidden self-start lg:block lg:pr-2"
                        >
                            {panel}
                        </aside>

                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSheetOpen(true)}
                                    className="flex h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink lg:hidden"
                                >
                                    <SlidersHorizontal
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    Filters
                                    {chips.length > 0 && (
                                        <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                                            {chips.length}
                                        </span>
                                    )}
                                </button>
                                <p
                                    className="text-sm text-muted-ink"
                                    aria-live="polite"
                                >
                                    {count}
                                </p>
                                <select
                                    aria-label="Sort products"
                                    value={filters.sort}
                                    onChange={(event) =>
                                        apply({
                                            ...filters,
                                            sort: event.target.value,
                                        })
                                    }
                                    className="ml-auto h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
                                >
                                    {sorts.map((sort) => (
                                        <option
                                            key={sort.value}
                                            value={sort.value}
                                        >
                                            {sort.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {chips.length > 0 && (
                                <ul className="mt-3 flex flex-wrap items-center gap-2">
                                    {chips.map((chip) => (
                                        <li key={chip.key}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    apply(chip.remove)
                                                }
                                                aria-label={`Remove filter: ${chip.text}`}
                                                className="flex h-8 items-center gap-1 rounded-full border border-brand-soft bg-brand-light pr-2 pl-3 text-[13px] font-medium text-ink hover:border-brand"
                                            >
                                                {chip.text}
                                                <X
                                                    aria-hidden="true"
                                                    className="h-3.5 w-3.5 text-muted-ink"
                                                />
                                            </button>
                                        </li>
                                    ))}
                                    <li>
                                        <button
                                            type="button"
                                            onClick={() => apply(cleared)}
                                            className="h-8 px-2 text-[13px] font-semibold text-brand hover:underline"
                                        >
                                            Clear all
                                        </button>
                                    </li>
                                </ul>
                            )}

                            <div className="mt-4">
                                {loading ? (
                                    <ProductGridSkeleton
                                        className={catalogGridClass}
                                    />
                                ) : products.data.length > 0 ? (
                                    <ProductGrid
                                        products={products.data}
                                        className={catalogGridClass}
                                    />
                                ) : (
                                    <EmptyState title="No products match these filters">
                                        {chips.length > 0 ? (
                                            <button
                                                type="button"
                                                onClick={() => apply(cleared)}
                                                className="font-semibold text-primary underline"
                                            >
                                                Clear the filters
                                            </button>
                                        ) : (
                                            <Link
                                                href="/products"
                                                className="font-semibold text-primary underline"
                                            >
                                                See all products
                                            </Link>
                                        )}{' '}
                                        or{' '}
                                        <Link
                                            href="/requests"
                                            className="font-semibold text-primary underline"
                                        >
                                            request a product
                                        </Link>
                                        .
                                    </EmptyState>
                                )}
                            </div>
                            <Pagination page={products} />
                        </div>
                    </div>
                </div>

                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                    <SheetContent
                        side="left"
                        className="w-[88%] gap-0 overflow-y-auto bg-white p-0"
                    >
                        <SheetHeader className="border-b border-line p-4">
                            <SheetTitle>Filters</SheetTitle>
                        </SheetHeader>
                        <div className="p-4">{panel}</div>
                    </SheetContent>
                </Sheet>
            </StorefrontPageLayout>
        </>
    );
}
