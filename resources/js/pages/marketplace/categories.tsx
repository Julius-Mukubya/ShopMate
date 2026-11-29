import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { categoryPhoto } from '@/lib/category-photos';
import { EmptyState, inputClass } from '@/lib/shop';
import type { Category } from '@/lib/shop';

type Props = {
    categories: (Category & { productCount: number })[];
};

export default function CategoriesPage({ categories }: Props) {
    const [query, setQuery] = useState('');
    const text = query.trim().toLowerCase();
    const shown = categories.filter((category) =>
        [category.name, ...category.subcategories]
            .join(' ')
            .toLowerCase()
            .includes(text),
    );

    return (
        <StorefrontPageLayout>
            <Head title="Categories — ShopMate" />
            <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                <h1 className="mb-3 text-xl font-bold text-gray-900 sm:text-2xl">
                    Categories
                </h1>
                <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Find a category"
                    aria-label="Find a category"
                    className={`${inputClass} mb-4 max-w-md`}
                />
                {shown.length === 0 ? (
                    <EmptyState title="No category matches" />
                ) : (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                        {shown.map((category) => {
                            const photo = categoryPhoto(category.id);

                            return (
                                <Link
                                    key={category.id}
                                    href={`/category/${category.id}`}
                                    className="group overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-primary"
                                >
                                    {photo && (
                                        <div className="aspect-[4/3] overflow-hidden bg-gray-100">
                                            <img
                                                src={photo}
                                                alt=""
                                                width={640}
                                                height={480}
                                                loading="lazy"
                                                className="h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
                                            />
                                        </div>
                                    )}
                                    <div className="p-3 sm:p-4">
                                        <h2 className="font-semibold text-gray-900">
                                            {category.name}
                                        </h2>
                                        <p className="mt-1 line-clamp-2 text-xs text-gray-600">
                                            {category.subcategories.join(', ')}
                                        </p>
                                        <p className="mt-2 text-sm font-medium text-primary">
                                            {category.productCount}{' '}
                                            {category.productCount === 1
                                                ? 'product'
                                                : 'products'}
                                        </p>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </StorefrontPageLayout>
    );
}
