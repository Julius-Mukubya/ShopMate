import { Link, router, usePage } from '@inertiajs/react';
import { Heart, ShoppingCart } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { Product } from '@/data/category-products';

export default function ProductCard({ product }: { product: Product }) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const isAuthenticated = Boolean(page.props.auth?.user);

    const stock =
        product.stock === 'out'
            ? { label: 'Out of stock', className: 'text-red-600' }
            : product.stock === 'low'
              ? { label: 'Low stock', className: 'text-amber-600' }
              : {
                    label: `${product.stock} in stock`,
                    className: 'text-green-600',
                };

    const handleWishlist = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();

        if (!isAuthenticated) {
            router.visit('/login');
            return;
        }

        router.post(
            '/wishlist/toggle',
            { product_id: product.id },
            { preserveScroll: true },
        );
    };

    const handleAddToCart = (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();

        if (!isAuthenticated) {
            router.visit('/login');
            return;
        }

        router.post(
            '/cart',
            { product_id: product.id, quantity: 1 },
            { preserveScroll: true },
        );
    };

    return (
        <Link
            href={`/product/${product.id}`}
            aria-label={`View details for ${product.name}`}
            className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
            <article className="overflow-hidden rounded-lg border border-gray-200 bg-white transition-shadow group-hover:shadow-lg">
                <div className="relative aspect-square bg-gray-100">
                    <img
                        src={product.image}
                        alt={product.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                    />
                    <div className="absolute top-2 right-2 flex flex-col gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                            type="button"
                            onClick={handleWishlist}
                            title="Save to wishlist"
                            aria-label={`Save ${product.name} to wishlist`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow-md transition-colors hover:bg-primary hover:text-white"
                        >
                            <Heart className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={product.stock === 'out'}
                            title="Add to cart"
                            aria-label={`Add ${product.name} to cart`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow-md transition-colors hover:bg-primary hover:text-white disabled:opacity-50"
                        >
                            <ShoppingCart className="h-4 w-4" />
                        </button>
                    </div>
                    <span
                        className={`absolute bottom-2 left-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium ${stock.className}`}
                    >
                        {stock.label}
                    </span>
                </div>
                <div className="p-3">
                    <h3 className="mb-1.5 line-clamp-2 min-h-9 text-xs text-gray-900">
                        {product.name}
                    </h3>
                    <p className="mb-1.5 text-base font-bold text-primary">
                        UGX {product.price}
                    </p>
                    <div className="mb-1 flex items-center gap-1">
                        <span className="truncate text-[10px] text-gray-600">
                            {product.seller}
                        </span>
                        {product.isVerified && (
                            <svg
                                className="h-3.5 w-3.5 shrink-0 text-primary"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                                aria-label="Verified seller"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                    clipRule="evenodd"
                                />
                            </svg>
                        )}
                    </div>
                    <div className="mb-1 flex items-center gap-1">
                        <span className="text-xs text-amber-500">★</span>
                        <span className="text-[10px] text-gray-600">
                            {product.rating.toFixed(1)} (
                            {product.reviews.toLocaleString()})
                        </span>
                    </div>
                    <p className="text-[10px] text-gray-500">
                        ▱ {product.deliveryEstimate}
                    </p>
                </div>
            </article>
        </Link>
    );
}
