import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
    ProductGrid,
    ProductGridSkeleton,
} from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { categoryPhoto } from '@/lib/category-photos';
import {
    buttonClass,
    EmptyState,
    inputClass,
    Pagination,
    priceRangeLabel,
    secondaryButtonClass,
} from '@/lib/shop';
import type { Category, Paginated, ProductCardData } from '@/lib/shop';

export type CatalogProps = {
    categoryId: string | null;
    categories: Category[];
    filters: {
        search: string;
        category: string;
        subcategory: string;
        min: string;
        max: string;
        verified: boolean;
        sort: string;
    };
    products: Paginated<ProductCardData>;
};

export default function CatalogView({
    categoryId,
    categories,
    filters,
    products,
}: CatalogProps) {
    const [form, setForm] = useState(filters);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);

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
    const category = categories.find((item) => item.id === form.category);
    const range = priceRangeLabel(filters.min, filters.max);
    // "Shop by price" opens all products in a range: name the page after it.
    const title =
        categories.find((item) => item.id === categoryId)?.name ??
        (range || 'All products');
    const base = categoryId ? `/category/${categoryId}` : '/products';
    const banner = categoryPhoto(categoryId, 'wide');

    const apply = (next = form) => {
        const query: Record<string, string> = {};

        for (const [key, value] of Object.entries(next)) {
            const isDefault =
                value === '' ||
                value === false ||
                value === 'newest' ||
                (key === 'category' && categoryId !== null);

            if (!isDefault) {
                query[key] = value === true ? '1' : String(value);
            }
        }

        router.get(base, query, { preserveScroll: true });
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        apply();
    };

    return (
        <>
            <Head title={`${title} — ShopMate`} />
            <StorefrontPageLayout searchQuery={filters.search}>
                <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                    {banner && !filters.search ? (
                        // Category pages open on the category's photo.
                        <div className="relative h-32 overflow-hidden rounded-xl bg-gray-200 sm:h-44 lg:h-52">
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
                                <p className="text-sm text-white/90">
                                    {products.total}{' '}
                                    {products.total === 1
                                        ? 'product'
                                        : 'products'}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {filters.search
                                    ? `Results for “${filters.search}”`
                                    : title}
                            </h1>
                            <p className="text-sm text-gray-600">
                                {products.total}{' '}
                                {products.total === 1 ? 'product' : 'products'}
                            </p>
                        </>
                    )}

                    <div className="mt-3 flex gap-2">
                        <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => setOpen(!open)}
                            className={secondaryButtonClass}
                        >
                            Filters
                        </button>
                        <select
                            aria-label="Sort products"
                            value={form.sort}
                            onChange={(event) => {
                                const next = {
                                    ...form,
                                    sort: event.target.value,
                                };
                                setForm(next);
                                apply(next);
                            }}
                            className={`${inputClass} max-w-56`}
                        >
                            <option value="newest">Newest first</option>
                            <option value="price-asc">
                                Price: low to high
                            </option>
                            <option value="price-desc">
                                Price: high to low
                            </option>
                        </select>
                    </div>

                    {open && (
                        <form
                            onSubmit={submit}
                            className="mt-3 grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4"
                        >
                            {categoryId === null && (
                                <label className="text-sm text-gray-700">
                                    Category
                                    <select
                                        value={form.category}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                category: event.target.value,
                                                subcategory: '',
                                            })
                                        }
                                        className={inputClass}
                                    >
                                        <option value="">All</option>
                                        {categories.map((item) => (
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            {category && (
                                <label className="text-sm text-gray-700">
                                    Type
                                    <select
                                        value={form.subcategory}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                subcategory: event.target.value,
                                            })
                                        }
                                        className={inputClass}
                                    >
                                        <option value="">All</option>
                                        {category.subcategories.map((item) => (
                                            <option key={item}>{item}</option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            {(['min', 'max'] as const).map((key) => (
                                <label
                                    key={key}
                                    className="text-sm text-gray-700"
                                >
                                    {key === 'min'
                                        ? 'Lowest price (UGX)'
                                        : 'Highest price (UGX)'}
                                    <input
                                        type="number"
                                        min={0}
                                        value={form[key]}
                                        onChange={(event) =>
                                            setForm({
                                                ...form,
                                                [key]: event.target.value,
                                            })
                                        }
                                        className={inputClass}
                                    />
                                </label>
                            ))}
                            <label className="flex items-center gap-2 text-sm text-gray-700">
                                <input
                                    type="checkbox"
                                    checked={form.verified}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            verified: event.target.checked,
                                        })
                                    }
                                    className="h-5 w-5"
                                />
                                Verified shops only
                            </label>
                            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                                <button className={buttonClass}>
                                    Show products
                                </button>
                                <Link
                                    href={base}
                                    className={secondaryButtonClass}
                                >
                                    Clear
                                </Link>
                            </div>
                        </form>
                    )}

                    <div className="mt-5">
                        {loading ? (
                            <ProductGridSkeleton />
                        ) : products.data.length > 0 ? (
                            <ProductGrid products={products.data} />
                        ) : (
                            <EmptyState title="No products found">
                                <Link
                                    href="/products"
                                    className="font-semibold text-primary underline"
                                >
                                    See all products
                                </Link>{' '}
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
            </StorefrontPageLayout>
        </>
    );
}
