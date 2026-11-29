import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { marketplaceCategories } from '@/data/categories';
import { categoryData } from '@/data/category-products';

export default function CategoriesPage() {
    const [query, setQuery] = useState('');

    const filteredCategories = useMemo(() => {
        const trimmed = query.trim().toLowerCase();
        if (!trimmed) return marketplaceCategories;

        return marketplaceCategories.filter(
            (cat) =>
                cat.name.toLowerCase().includes(trimmed) ||
                cat.description.toLowerCase().includes(trimmed),
        );
    }, [query]);

    return (
        <StorefrontPageLayout>
            <Head title="All Categories — ShopMate" />

            <section className="border-b border-sky-100 bg-sky-50/70 py-10 sm:py-14">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl lg:text-4xl">
                                All Marketplace Categories
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
                                Browse all {marketplaceCategories.length}{' '}
                                categories across ShopMate — from skincare and
                                electronics to agriculture and office equipment.
                            </p>
                        </div>

                        <div className="relative w-full md:w-80">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                                type="search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Filter categories..."
                                aria-label="Filter categories"
                                className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                            />
                        </div>
                    </div>
                </div>
            </section>

            <section className="py-10 sm:py-14">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    {filteredCategories.length > 0 ? (
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {filteredCategories.map((category) => {
                                const itemCount =
                                    categoryData[category.id]?.products
                                        .length ?? 0;

                                return (
                                    <Link
                                        key={category.id}
                                        href={`/category/${category.id}`}
                                        className="group overflow-hidden rounded-xl border border-gray-200 bg-white transition-shadow hover:shadow-lg"
                                    >
                                        <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
                                            <img
                                                src={category.image}
                                                alt={category.name}
                                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                loading="lazy"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                                            <div className="absolute right-0 bottom-0 left-0 p-4">
                                                <h2 className="text-base font-bold text-white">
                                                    {category.name}
                                                </h2>
                                            </div>
                                        </div>
                                        <div className="p-4">
                                            <p className="line-clamp-2 text-xs leading-relaxed text-gray-600">
                                                {category.description}
                                            </p>
                                            <div className="mt-3 flex items-center justify-between text-xs font-semibold">
                                                <span className="text-gray-500">
                                                    {itemCount}{' '}
                                                    {itemCount === 1
                                                        ? 'item'
                                                        : 'items'}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-primary group-hover:underline">
                                                    Browse
                                                    <ArrowRight className="h-3.5 w-3.5" />
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
                            <p className="text-sm text-gray-600">
                                No categories matched &ldquo;{query}&rdquo;.
                            </p>
                            <button
                                type="button"
                                onClick={() => setQuery('')}
                                className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                                Reset filter
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </StorefrontPageLayout>
    );
}
