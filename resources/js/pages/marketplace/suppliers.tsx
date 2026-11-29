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
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [sortBy, setSortBy] = useState<SortOption>('rating');

    const filteredSuppliers = useMemo(() => {
        return mockSuppliers
            .filter(
                (supplier) =>
                    selectedCategory === 'all' ||
                    supplier.category === selectedCategory,
            )
            .sort((first, second) => {
                if (sortBy === 'commission')
                    return second.commissionRate - first.commissionRate;
                if (sortBy === 'products')
                    return second.totalProducts - first.totalProducts;

                return second.rating - first.rating;
            });
    }, [selectedCategory, sortBy]);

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

                <div className="mx-auto mt-6 max-w-7xl px-4 sm:mt-8 sm:px-6 lg:px-8">
                    <div className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
                            {categories.map((category) => (
                                <button
                                    key={category.id}
                                    type="button"
                                    onClick={() =>
                                        setSelectedCategory(category.id)
                                    }
                                    aria-pressed={
                                        selectedCategory === category.id
                                    }
                                    className={`rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                                        selectedCategory === category.id
                                            ? 'bg-primary text-white'
                                            : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                                    }`}
                                >
                                    {category.name}
                                </button>
                            ))}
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
                        <div className="py-16 text-center">
                            <h2 className="text-xl font-semibold text-gray-900">
                                No suppliers found
                            </h2>
                            <p className="mt-2 text-gray-600">
                                Try choosing another category.
                            </p>
                        </div>
                    )}
                </div>
            </StorefrontPageLayout>
        </>
    );
}
