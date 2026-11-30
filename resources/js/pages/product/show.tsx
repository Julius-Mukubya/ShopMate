import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Heart,
    MapPin,
    ShoppingCart,
} from 'lucide-react';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';
import type { FeaturedProduct } from '@/types/featured-product';

type Props = {
    product: FeaturedProduct & { id?: number };
    isWishlisted?: boolean;
    relatedProducts: FeaturedProduct[];
};

function ProductImage({
    product,
    large = false,
}: {
    product: FeaturedProduct;
    large?: boolean;
}) {
    return (
        <div
            className={`relative overflow-hidden bg-gradient-to-br from-stone-100 to-amber-100 ${large ? 'aspect-square rounded-3xl' : 'aspect-square rounded-xl'}`}
        >
            <span
                aria-hidden="true"
                className="absolute inset-0 grid place-items-center text-7xl"
            >
                {product.icon}
            </span>
            <img
                src={product.image}
                alt={product.name}
                className="absolute inset-0 h-full w-full object-cover"
                onError={(event) => event.currentTarget.classList.add('hidden')}
            />
        </div>
    );
}

export default function ProductShow({
    product,
    isWishlisted = false,
    relatedProducts,
}: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const isAuthenticated = Boolean(page.props.auth?.user);
    const actionForm = useForm({
        product_id: product.id ?? 0,
        quantity: 1,
    });

    return (
        <>
            <Head title={product.name}>
                <meta
                    head-key="description"
                    name="description"
                    content={product.description}
                />
            </Head>
            <div className="min-h-screen bg-white text-neutral-950">
                <StorefrontHeader />
                <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
                    <Link
                        href="/products"
                        className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-950"
                    >
                        <ArrowLeft className="size-4" />
                        Back to ShopMate picks
                    </Link>

                    <nav
                        aria-label="Breadcrumb"
                        className="mt-7 text-sm text-neutral-500"
                    >
                        <Link href="/" className="hover:text-neutral-950">
                            Home
                        </Link>
                        <span className="mx-2">/</span>
                        <span>{product.category}</span>
                        <span className="mx-2">/</span>
                        <span className="text-neutral-900">{product.name}</span>
                    </nav>

                    <section className="mt-5 grid gap-8 lg:grid-cols-2 lg:gap-14">
                        <ProductImage product={product} large />

                        <div className="flex flex-col justify-center py-2">
                            <p className="text-xs font-semibold tracking-[0.18em] text-neutral-500 uppercase">
                                {product.category}
                            </p>
                            <h1 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                                {product.name}
                            </h1>
                            <p className="mt-5 text-2xl font-semibold">
                                UGX{' '}
                                {new Intl.NumberFormat('en-UG').format(
                                    product.price,
                                )}
                            </p>
                            <p className="mt-6 max-w-xl leading-7 text-neutral-600">
                                {product.description}
                            </p>

                            <div className="mt-7 rounded-2xl border border-neutral-200 p-4">
                                <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
                                    Seller
                                </p>
                                <p className="mt-1 font-medium">
                                    {product.seller}
                                </p>
                                <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-neutral-500">
                                    <MapPin className="size-4" />
                                    Uganda
                                </p>
                            </div>

                            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                                {isAuthenticated && product.id ? (
                                    <>
                                        <button
                                            type="button"
                                            disabled={actionForm.processing}
                                            onClick={() =>
                                                actionForm.post('/cart', {
                                                    preserveScroll: true,
                                                })
                                            }
                                            className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                                        >
                                            <ShoppingCart className="size-4" />
                                            Add to Cart
                                        </button>
                                        <Link
                                            href="/cart"
                                            className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-50"
                                        >
                                            View Cart
                                            <ArrowRight className="size-4" />
                                        </Link>
                                        <button
                                            type="button"
                                            disabled={actionForm.processing}
                                            onClick={() =>
                                                actionForm.post(
                                                    '/wishlist/toggle',
                                                    { preserveScroll: true },
                                                )
                                            }
                                            aria-label={
                                                isWishlisted
                                                    ? 'Remove from wishlist'
                                                    : 'Save to wishlist'
                                            }
                                            className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition ${
                                                isWishlisted
                                                    ? 'border-neutral-950 bg-neutral-950 text-white'
                                                    : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                                            }`}
                                        >
                                            <Heart
                                                className={`size-4 ${isWishlisted ? 'fill-current' : ''}`}
                                            />
                                            {isWishlisted ? 'Saved' : 'Save'}
                                        </button>
                                    </>
                                ) : isAuthenticated ? (
                                    <>
                                        <Link
                                            href="/products"
                                            className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800"
                                        >
                                            Browse Live Marketplace
                                            <ArrowRight className="size-4" />
                                        </Link>
                                        <Link
                                            href="/cart"
                                            className="inline-flex items-center justify-center rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-50"
                                        >
                                            Shopping Cart
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        <Link
                                            href="/register"
                                            className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800"
                                        >
                                            Create an account to shop
                                            <ArrowRight className="size-4" />
                                        </Link>
                                        <Link
                                            href="/login"
                                            className="inline-flex items-center justify-center rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold transition hover:bg-neutral-50"
                                        >
                                            Sign in
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>

                    {relatedProducts.length > 0 && (
                        <section className="mt-16 border-t border-neutral-200 pt-10 sm:mt-20">
                            <div className="mb-6 flex items-end justify-between gap-4">
                                <div>
                                    <p className="text-xs font-semibold tracking-[0.18em] text-neutral-500 uppercase">
                                        Keep exploring
                                    </p>
                                    <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                                        You might also like
                                    </h2>
                                </div>
                                <Link
                                    href="/products"
                                    className="text-sm font-semibold text-neutral-700 hover:text-primary"
                                >
                                    All picks
                                </Link>
                            </div>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                                {relatedProducts.map((related) => (
                                    <Link
                                        key={related.slug}
                                        href={`/products/${related.slug}`}
                                        className="group"
                                    >
                                        <ProductImage product={related} />
                                        <p className="mt-3 text-sm leading-5 font-medium group-hover:underline">
                                            {related.name}
                                        </p>
                                        <p className="mt-1 text-sm text-neutral-600">
                                            UGX{' '}
                                            {new Intl.NumberFormat(
                                                'en-UG',
                                            ).format(related.price)}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}
                </main>
                <StorefrontFooter />
            </div>
        </>
    );
}
