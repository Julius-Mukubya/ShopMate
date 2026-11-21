import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ProductCard from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { categoryData } from '@/data/category-products';
import type { Product } from '@/data/category-products';

type DbProduct = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    rawPrice: number;
    seller: string;
    categoryId: string;
    isVerified: boolean;
};

type Props = {
    dbProducts?: DbProduct[];
};

type CatalogProduct = Product & { categoryId: string };
type SortOption =
    | 'featured'
    | 'price-asc'
    | 'price-desc'
    | 'rating'
    | 'popular'
    | 'newest';

const allProducts: CatalogProduct[] = Object.entries(categoryData).flatMap(
    ([categoryId, category]) =>
        category.products.map((product) => ({ ...product, categoryId })),
);

const priceValue = (price: string) => Number(price.replaceAll(',', ''));

export default function ProductsPage({ dbProducts = [] }: Props) {
    const [showFilters, setShowFilters] = useState(false);
    const [sortBy, setSortBy] = useState<SortOption>('featured');
    const [priceRange, setPriceRange] = useState('');
    const [verifiedOnly, setVerifiedOnly] = useState(false);
    const [minimumRating, setMinimumRating] = useState(0);

    const products = useMemo(() => {
        const filtered = allProducts.filter((product) => {
            const price = priceValue(product.price);
            const matchesPrice =
                priceRange === '' ||
                (priceRange === 'under-50' && price < 50000) ||
                (priceRange === '50-100' &&
                    price >= 50000 &&
                    price <= 100000) ||
                (priceRange === 'over-100' && price > 100000);

            return (
                matchesPrice &&
                (!verifiedOnly || product.isVerified) &&
                product.rating >= minimumRating
            );
        });

        return filtered.sort((first, second) => {
            if (sortBy === 'price-asc')
                return priceValue(first.price) - priceValue(second.price);
            if (sortBy === 'price-desc')
                return priceValue(second.price) - priceValue(first.price);
            if (sortBy === 'rating') return second.rating - first.rating;
            if (sortBy === 'popular') return second.reviews - first.reviews;
            if (sortBy === 'newest') return second.id - first.id;

            return 0;
        });
    }, [minimumRating, priceRange, sortBy, verifiedOnly]);

    return (
        <>
            <Head title="All Products — ShopMate" />
            <StorefrontPageLayout>
                <section className="relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 py-12 sm:h-64">
                    <img
                        src={allProducts[0]?.image}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-50"
                    />
                    <div className="relative z-10 px-4 text-center text-black">
                        <h1 className="mb-2 text-2xl font-bold sm:mb-4 sm:text-4xl">
                            All Products
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm sm:text-lg">
                            Discover our complete collection of products from
                            trusted sellers across Uganda.
                        </p>
                    </div>
                </section>

                <div className="mx-auto mt-6 max-w-7xl px-4 sm:mt-8 sm:px-6 lg:px-8">
                    {dbProducts.length > 0 && (
                        <section className="mb-8 space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-bold text-gray-900">
                                    Live Marketplace Listings
                                </h2>
                                <span className="text-xs text-gray-500">
                                    {dbProducts.length} approved{' '}
                                    {dbProducts.length === 1
                                        ? 'product'
                                        : 'products'}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {dbProducts.map((item) => (
                                    <Link
                                        key={item.id}
                                        href={`/product/${item.id}`}
                                        className="rounded-xl border border-gray-200 bg-white p-4 transition-shadow hover:shadow-md"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-gray-500">
                                                {item.seller}
                                            </span>
                                            {item.isVerified && (
                                                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                                                    Verified
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="mt-2 font-semibold text-gray-900">
                                            {item.name}
                                        </h3>
                                        {item.description && (
                                            <p className="mt-1 line-clamp-2 text-xs text-gray-600">
                                                {item.description}
                                            </p>
                                        )}
                                        <p className="mt-3 text-base font-bold text-gray-900">
                                            UGX {item.price}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}

                    <div className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <h2 className="mr-2 text-xl font-bold text-gray-900 sm:text-2xl">
                                All Products ({products.length})
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowFilters(!showFilters)}
                                aria-expanded={showFilters}
                                className="rounded-lg bg-black px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-gray-800 sm:text-sm"
                            >
                                {showFilters ? 'Hide filters' : 'Filters'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setSortBy('popular')}
                                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${sortBy === 'popular' ? 'border-black bg-black text-white' : 'border-gray-300 hover:bg-gray-50'}`}
                            >
                                Popular
                            </button>
                            <button
                                type="button"
                                onClick={() => setSortBy('newest')}
                                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${sortBy === 'newest' ? 'border-black bg-black text-white' : 'border-gray-300 hover:bg-gray-50'}`}
                            >
                                Newest
                            </button>
                            <button
                                type="button"
                                title="Shipping options will be available with live inventory"
                                className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-medium transition-colors hover:bg-gray-50 sm:text-sm"
                            >
                                Free Shipping
                            </button>
                        </div>
                        <select
                            value={sortBy}
                            onChange={(event) =>
                                setSortBy(event.target.value as SortOption)
                            }
                            aria-label="Sort products"
                            className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-black focus:ring-1 focus:ring-black focus:outline-none md:w-auto"
                        >
                            <option value="featured">Sort by Featured</option>
                            <option value="price-asc">
                                Price: Low to High
                            </option>
                            <option value="price-desc">
                                Price: High to Low
                            </option>
                            <option value="rating">Top Rated</option>
                        </select>
                    </div>

                    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
                        {showFilters && (
                            <aside className="w-full shrink-0 rounded-xl border border-gray-200 bg-gray-50 p-4 lg:w-64 lg:border-0 lg:bg-transparent lg:p-0">
                                <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-1">
                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Price Range
                                        </legend>
                                        <div className="space-y-2 text-sm text-gray-700">
                                            {[
                                                [
                                                    'under-50',
                                                    'Under UGX 50,000',
                                                ],
                                                [
                                                    '50-100',
                                                    'UGX 50,000 - 100,000',
                                                ],
                                                [
                                                    'over-100',
                                                    'Over UGX 100,000',
                                                ],
                                            ].map(([value, label]) => (
                                                <label
                                                    key={value}
                                                    className="flex cursor-pointer items-center gap-2"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="price-range"
                                                        checked={
                                                            priceRange === value
                                                        }
                                                        onChange={() =>
                                                            setPriceRange(value)
                                                        }
                                                        className="h-4 w-4 accent-black"
                                                    />
                                                    {label}
                                                </label>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPriceRange('')
                                                }
                                                className="text-xs underline"
                                            >
                                                Clear price filter
                                            </button>
                                        </div>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Seller
                                        </legend>
                                        <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                                            <input
                                                type="checkbox"
                                                checked={verifiedOnly}
                                                onChange={(event) =>
                                                    setVerifiedOnly(
                                                        event.target.checked,
                                                    )
                                                }
                                                className="h-4 w-4 accent-black"
                                            />
                                            Verified sellers
                                        </label>
                                    </fieldset>
                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Ratings
                                        </legend>
                                        <div className="space-y-2 text-sm text-gray-700">
                                            {[4, 3, 2].map((rating) => (
                                                <label
                                                    key={rating}
                                                    className="flex cursor-pointer items-center gap-2"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="minimum-rating"
                                                        checked={
                                                            minimumRating ===
                                                            rating
                                                        }
                                                        onChange={() =>
                                                            setMinimumRating(
                                                                rating,
                                                            )
                                                        }
                                                        className="h-4 w-4 accent-black"
                                                    />
                                                    {rating}+ Stars
                                                </label>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setMinimumRating(0)
                                                }
                                                className="text-xs underline"
                                            >
                                                Clear rating filter
                                            </button>
                                        </div>
                                    </fieldset>
                                </div>
                            </aside>
                        )}

                        <div className="min-w-0 flex-1">
                            {products.length > 0 ? (
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
                                    {products.map((product) => (
                                        <ProductCard
                                            key={`${product.categoryId}-${product.id}`}
                                            product={product}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-gray-200 py-16 text-center">
                                    <h3 className="text-lg font-semibold">
                                        No products match these filters
                                    </h3>
                                    <p className="mt-2 text-sm text-gray-600">
                                        Try adjusting the price or seller
                                        filters.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </StorefrontPageLayout>
        </>
    );
}
