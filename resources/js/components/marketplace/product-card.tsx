import { Link, router, usePage } from '@inertiajs/react';
import { Heart, ShoppingCart } from 'lucide-react';
import { money, Photo } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';

export default function ProductCard({ product }: { product: ProductCardData }) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const signedIn = Boolean(page.props.auth?.user);
    const href = `/product/${product.id}`;
    // Options and minimum orders need a choice, made on the product page.
    const canQuickAdd =
        product.inStock && !product.hasOptions && product.minOrder <= 1;

    const send = (url: string, data: Record<string, number>) =>
        signedIn
            ? router.post(url, data, { preserveScroll: true })
            : router.visit('/login');

    return (
        <article className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
            <Link href={href} className="block">
                <Photo
                    src={product.image}
                    alt={product.name}
                    className="aspect-square w-full"
                />
                <div className="p-3">
                    <h3 className="line-clamp-2 min-h-10 text-sm text-gray-900">
                        {product.name}
                    </h3>
                    <p className="mt-1 text-base font-bold text-primary">
                        {product.priceVaries && (
                            <span className="text-xs font-medium">From </span>
                        )}
                        {money(product.price)}
                    </p>
                    <p className="mt-1 truncate text-xs text-gray-600">
                        {product.seller}
                        {product.isVerified && (
                            <span className="ml-1 font-semibold text-primary">
                                ✓ Verified
                            </span>
                        )}
                    </p>
                    <p className="mt-1 text-xs text-gray-600">
                        {product.rating === null
                            ? 'No reviews yet'
                            : `★ ${product.rating} (${product.reviewCount})`}
                    </p>
                    <p
                        className={`mt-1 text-xs font-medium ${product.inStock ? 'text-green-700' : 'text-red-600'}`}
                    >
                        {product.stock}
                        {product.minOrder > 1 && ` · Min ${product.minOrder}`}
                    </p>
                </div>
            </Link>
            <div className="mt-auto flex gap-2 p-3 pt-0">
                {canQuickAdd ? (
                    <button
                        type="button"
                        onClick={() =>
                            send('/cart', {
                                product_id: product.id,
                                quantity: 1,
                            })
                        }
                        className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-semibold text-white"
                    >
                        <ShoppingCart className="h-4 w-4" /> Add
                    </button>
                ) : (
                    <Link
                        href={href}
                        className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-gray-300 text-sm font-semibold text-gray-900"
                    >
                        View
                    </Link>
                )}
                <button
                    type="button"
                    aria-label={`Save ${product.name}`}
                    onClick={() =>
                        send('/wishlist/toggle', { product_id: product.id })
                    }
                    className="flex min-h-11 w-11 items-center justify-center rounded-lg border border-gray-300 text-gray-700"
                >
                    <Heart className="h-4 w-4" />
                </button>
            </div>
        </article>
    );
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {products.map((product) => (
                <ProductCard key={product.id} product={product} />
            ))}
        </div>
    );
}
