import { Link } from '@inertiajs/react';
import { ProductGrid } from '@/components/marketplace/product-card';
import { EmptyState } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';

export default function PopularProducts({
    products,
}: {
    products: ProductCardData[];
}) {
    return (
        <section className="bg-gray-50 py-6 sm:py-10">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                        New products
                    </h2>
                    <Link
                        href="/products"
                        className="text-sm font-semibold whitespace-nowrap underline"
                    >
                        View all
                    </Link>
                </div>
                {products.length > 0 ? (
                    <ProductGrid products={products} />
                ) : (
                    <EmptyState title="No products yet">
                        Products appear here once shops add them.
                    </EmptyState>
                )}
            </div>
        </section>
    );
}
