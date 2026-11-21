import { Link } from '@inertiajs/react';
import type { FeaturedProduct } from '@/types/featured-product';

type Props = {
    products: FeaturedProduct[];
};

export default function PopularProducts({ products }: Props) {
    return (
        <section className="bg-gray-50 py-8 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-6 flex flex-col justify-between gap-2 sm:mb-8 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="mb-1 text-xl font-bold text-gray-900 sm:mb-2 sm:text-2xl">
                            Popular Products{' '}
                            <span className="text-orange-500">🔥</span>
                        </h2>
                        <p className="text-sm text-gray-600 sm:text-base">
                            Discover what everyone's buying right now —
                            bestsellers loved by our community.
                        </p>
                    </div>
                    <Link
                        href="/products"
                        className="text-sm font-semibold whitespace-nowrap text-black hover:underline sm:text-base"
                    >
                        View all →
                    </Link>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
                    {products.length > 0 ? (
                        products.map((product) => (
                            <Link
                                key={product.slug}
                                href={`/products/${product.slug}`}
                                className="group block cursor-pointer"
                            >
                                <div className="relative mb-2.5 aspect-square overflow-hidden rounded-lg bg-white sm:mb-3">
                                    <img
                                        src={product.image}
                                        alt={product.name}
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                    <button className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                                        <svg
                                            className="h-4 w-4 text-gray-600"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                                            />
                                        </svg>
                                    </button>
                                </div>
                                <p className="mb-1 text-sm font-semibold text-gray-900">
                                    UGX {product.price.toLocaleString('en-UG')}
                                </p>
                                <p className="mb-1.5 line-clamp-2 text-xs text-gray-600 sm:mb-2">
                                    {product.name}
                                </p>
                                <div className="flex items-center gap-1">
                                    <span className="text-xs text-yellow-500">
                                        ★
                                    </span>
                                    <span className="text-xs text-gray-600">
                                        {product.rating} (
                                        {product.reviews.toLocaleString()})
                                    </span>
                                </div>
                            </Link>
                        ))
                    ) : (
                        <p className="col-span-full rounded-lg bg-white p-6 text-sm text-gray-600">
                            No featured products found for this selection yet.{' '}
                            <Link
                                href="/products"
                                className="font-semibold text-black underline"
                            >
                                View all picks
                            </Link>
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}
