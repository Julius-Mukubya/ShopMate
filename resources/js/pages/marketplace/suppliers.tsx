import { Head } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import SupplierCard from '@/components/marketplace/supplier-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { mockSuppliers } from '@/data/mock-suppliers';

const categories = [
    { id: 'all', name: 'All Categories' },
    { id: 'skincare', name: 'Skincare & Beauty' },
    { id: 'gadget', name: 'Gadgets & Electronics' },
    { id: 'home-living', name: 'Home & Living' },
    { id: 'groceries', name: 'Groceries' },
    { id: 'baby-kids', name: 'Baby & Kids' },
    { id: 'fashion', name: 'Fashion' },
];

type SortOption = 'rating' | 'commission' | 'products';

export default function SuppliersPage() {
    const [showFilters, setShowFilters] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [minCommission, setMinCommission] = useState(0);
    const [minimumRating, setMinimumRating] = useState(0);
    const [verifiedOnly, setVerifiedOnly] = useState(false);
    const [sortBy, setSortBy] = useState<SortOption>('rating');

    const filteredSuppliers = useMemo(() => {
        return mockSuppliers
            .filter(
                (supplier) =>
                    (selectedCategory === 'all' ||
                        supplier.category === selectedCategory) &&
                    supplier.commissionRate >= minCommission &&
                    supplier.rating >= minimumRating &&
                    (!verifiedOnly || supplier.isVerified),
            )
            .sort((first, second) => {
                if (sortBy === 'commission')
                    return second.commissionRate - first.commissionRate;
                if (sortBy === 'products')
                    return second.totalProducts - first.totalProducts;

                return second.rating - first.rating;
            });
    }, [
        minCommission,
        minimumRating,
        selectedCategory,
        sortBy,
        verifiedOnly,
    ]);

    const clearFilters = () => {
        setSelectedCategory('all');
        setMinCommission(0);
        setMinimumRating(0);
        setVerifiedOnly(false);
    };

    return (
        <>
            <Head title="Become a Broker — ShopMate" />
            <StorefrontPageLayout>
                <section className="flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 py-12 sm:h-64">
                    <div className="px-4 text-center text-gray-900">
                        <h1 className="mb-3 text-2xl font-bold sm:mb-4 sm:text-4xl">
                            Become a Broker
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm text-gray-700 sm:text-lg">
                            Partner with verified suppliers and earn commission
                            on every sale. Choose your preferred suppliers and
                            start selling today.
                        </p>
                    </div>
                </section>

                <div className="mx-auto mt-6 max-w-7xl px-4 pb-12 sm:mt-8 sm:px-6 lg:px-8">
                    <div className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <h2 className="mr-2 text-xl font-bold text-gray-900 sm:text-2xl">
                                Verified Suppliers ({filteredSuppliers.length})
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowFilters(!showFilters)}
                                aria-expanded={showFilters}
                                className="rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-primary/90 sm:text-sm"
                            >
                                {showFilters ? 'Hide filters' : 'Filters'}
                            </button>
                        </div>
                        <div className="flex shrink-0 items-center justify-between gap-3 md:justify-end">
                            <label
                                htmlFor="supplier-sort"
                                className="text-sm text-gray-600"
                            >
                                Sort by:
                            </label>
                            <select
                                id="supplier-sort"
                                value={sortBy}
                                onChange={(event) =>
                                    setSortBy(event.target.value as SortOption)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                            >
                                <option value="rating">Highest Rating</option>
                                <option value="commission">
                                    Highest Commission
                                </option>
                                <option value="products">Most Products</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
                        {showFilters && (
                            <aside className="w-full shrink-0 rounded-xl border border-gray-200 bg-gray-50 p-4 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:w-64 lg:self-start lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0 lg:pr-2">
                                <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-1">
                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Category
                                        </legend>
                                        <div className="space-y-2 text-sm text-gray-700">
                                            {categories.map((category) => (
                                                <label
                                                    key={category.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="supplier-category"
                                                        checked={
                                                            selectedCategory ===
                                                            category.id
                                                        }
                                                        onChange={() =>
                                                            setSelectedCategory(
                                                                category.id,
                                                            )
                                                        }
                                                    />
                                                    <span>{category.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Commission Rate
                                        </legend>
                                        <div className="space-y-2 text-sm text-gray-700">
                                            {[
                                                [0, 'All Rates'],
                                                [10, '10% & above'],
                                                [15, '15% & above'],
                                            ].map(([value, label]) => (
                                                <label
                                                    key={label}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="supplier-commission"
                                                        checked={
                                                            minCommission ===
                                                            Number(value)
                                                        }
                                                        onChange={() =>
                                                            setMinCommission(
                                                                Number(value),
                                                            )
                                                        }
                                                    />
                                                    <span>{label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Minimum Rating
                                        </legend>
                                        <div className="space-y-2 text-sm text-gray-700">
                                            {[
                                                [0, 'All Ratings'],
                                                [4.5, '4.5+ Stars'],
                                                [4.0, '4.0+ Stars'],
                                            ].map(([value, label]) => (
                                                <label
                                                    key={label}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="supplier-rating"
                                                        checked={
                                                            minimumRating ===
                                                            Number(value)
                                                        }
                                                        onChange={() =>
                                                            setMinimumRating(
                                                                Number(value),
                                                            )
                                                        }
                                                    />
                                                    <span>{label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    <fieldset>
                                        <legend className="mb-3 font-semibold text-gray-900">
                                            Verification
                                        </legend>
                                        <label className="flex items-center gap-2 text-sm text-gray-700">
                                            <input
                                                type="checkbox"
                                                checked={verifiedOnly}
                                                onChange={(event) =>
                                                    setVerifiedOnly(
                                                        event.target.checked,
                                                    )
                                                }
                                            />
                                            <span>Verified Suppliers Only</span>
                                        </label>
                                    </fieldset>

                                    <div className="flex items-end sm:col-span-3 lg:col-span-1">
                                        <button
                                            type="button"
                                            onClick={clearFilters}
                                            className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                        >
                                            Clear all filters
                                        </button>
                                    </div>
                                </div>
                            </aside>
                        )}

                        <div className="flex-1">
                            {filteredSuppliers.length > 0 ? (
                                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                    {filteredSuppliers.map((supplier) => (
                                        <SupplierCard
                                            key={supplier.id}
                                            supplier={supplier}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-gray-200 py-16 text-center">
                                    <h2 className="text-xl font-semibold text-gray-900">
                                        No suppliers found
                                    </h2>
                                    <p className="mt-2 text-gray-600">
                                        Try adjusting your filters or choosing
                                        another category.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
                                    >
                                        Reset filters
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </StorefrontPageLayout>
        </>
    );
}
