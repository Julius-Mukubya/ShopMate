import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';

type DbOffer = {
    id: string;
    brokerListingId: number | null;
    seller: string;
    sellerType: 'supplier' | 'broker';
    price: string;
    rawPrice: number;
    isVerified: boolean;
    fulfilledBy: string;
};

type DbReview = {
    id: number;
    author: string;
    rating: number;
    comment: string | null;
    createdAt: string | null;
};

type DbProduct = {
    id: number;
    sellerId: number;
    name: string;
    description: string | null;
    price: string;
    sellerName: string;
    offers: DbOffer[];
    reviews?: DbReview[];
};

type Props = {
    productId: number;
    isWishlisted?: boolean;
    dbProduct?: DbProduct;
};

type ProductTab = 'description' | 'reviews' | 'support';

type Offer = {
    seller: string;
    sellerType: 'supplier' | 'broker';
    price: string;
    isVerified: boolean;
    stock: number;
    deliveryEstimate: string;
    rating: number;
    reviewCount: number;
    payee?: string;
    fulfilledBy?: string;
};

const productImages = [
    'https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&h=800&fit=crop',
    'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=800&h=800&fit=crop',
    'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&h=800&fit=crop',
    'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=800&h=800&fit=crop',
    'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=800&h=800&fit=crop',
];

const offers: Offer[] = [
    {
        seller: 'Élair Parfumerie',
        sellerType: 'supplier',
        price: '320,000',
        isVerified: true,
        stock: 15,
        deliveryEstimate: '2-3 days',
        rating: 4.8,
        reviewCount: 8100,
    },
    {
        seller: 'Perfume Broker Ltd',
        sellerType: 'broker',
        price: '350,000',
        isVerified: true,
        stock: 8,
        deliveryEstimate: '1-2 days',
        rating: 4.6,
        reviewCount: 2300,
        payee: 'Perfume Broker Ltd',
        fulfilledBy: 'Élair Parfumerie',
    },
];

const relatedProducts = [
    {
        id: 2,
        name: 'Noire Intense Signature for Him',
        price: '1,350,000',
        rating: 4.7,
        reviews: 328,
        image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=400&h=400&fit=crop',
        seller: 'Élair Parfumerie',
    },
    {
        id: 3,
        name: 'Fleur Blanche Delicate Floral Essence',
        price: '1,125,000',
        rating: 4.5,
        reviews: 212,
        image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=400&h=400&fit=crop',
        seller: 'Velina Store',
    },
    {
        id: 4,
        name: "Oud d'Orient Premium Ocean Scent",
        price: '1,800,000',
        rating: 4.8,
        reviews: 189,
        image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=400&h=400&fit=crop',
        seller: 'The Nuelle',
    },
    {
        id: 5,
        name: 'Vert Sauvage Earthy & Bold Cologne',
        price: '1,170,000',
        rating: 4.4,
        reviews: 165,
        image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=400&h=400&fit=crop',
        seller: 'KICKSYNC',
    },
    {
        id: 6,
        name: 'Citrus Bloom Mist Light Body Fragrance',
        price: '530,000',
        rating: 4.2,
        reviews: 95,
        image: 'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=400&h=400&fit=crop',
        seller: 'Fresh Scents Co',
    },
    {
        id: 7,
        name: 'Rose Élégance Classic Romance Perfume',
        price: '1,020,000',
        rating: 4.6,
        reviews: 178,
        image: 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=400&h=400&fit=crop',
        seller: 'Élair Parfumerie',
    },
];

function SellerInformation({
    seller,
    isVerified,
    rating,
    reviewCount,
    payee,
    fulfilledBy,
}: {
    seller: string;
    isVerified: boolean;
    rating: number;
    reviewCount: number;
    payee?: string;
    fulfilledBy?: string;
}) {
    return (
        <div className="rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">Seller Information</p>
                {isVerified && (
                    <span className="rounded-full bg-green-100 px-2.5 py-1 text-[10px] font-semibold text-green-800">
                        Verified
                    </span>
                )}
            </div>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                    <p className="text-gray-500">Sold by</p>
                    <p className="font-medium text-gray-900">
                        {payee ?? seller}
                    </p>
                </div>
                {fulfilledBy && (
                    <div>
                        <p className="text-gray-500">Fulfilled by</p>
                        <p className="font-medium text-gray-900">
                            {fulfilledBy}
                        </p>
                    </div>
                )}
            </div>
            <p className="mt-2 text-xs text-gray-600">
                <span className="text-amber-500">★★★★</span> ★{' '}
                {rating.toFixed(1)} ({reviewCount.toLocaleString()} reviews)
            </p>
        </div>
    );
}

function OfferCard({ offer }: { offer: Offer }) {
    return (
        <article className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="mb-1 text-xs text-gray-500 capitalize">
                        {offer.sellerType}
                    </p>
                    <h3 className="font-semibold text-gray-900">
                        {offer.seller}
                    </h3>
                </div>
                <p className="text-xl font-bold text-black sm:text-2xl">
                    UGX {offer.price}
                </p>
            </div>
            <SellerInformation
                seller={offer.seller}
                payee={offer.payee}
                fulfilledBy={offer.fulfilledBy}
                isVerified={offer.isVerified}
                rating={offer.rating}
                reviewCount={offer.reviewCount}
            />
            <div className="mt-4 flex items-center justify-between gap-3 text-xs text-gray-600">
                <span>{offer.stock} in stock</span>
                <span>▱ {offer.deliveryEstimate}</span>
            </div>
            <Link
                href="/login"
                title="Sign in to select this offer"
                className="mt-4 flex w-full items-center justify-center rounded-lg bg-black py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
            >
                Select This Offer
            </Link>
        </article>
    );
}

export default function ProductDetailPage({
    productId,
    isWishlisted = false,
    dbProduct,
}: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const isAuthenticated = Boolean(page.props.auth?.user);
    const [selectedOfferIndex, setSelectedOfferIndex] = useState(0);
    const checkoutForm = useForm({
        product_id: dbProduct?.id ?? productId,
        broker_listing_id: null as number | null,
        quantity: 1,
    });
    const reviewForm = useForm({ rating: 5, comment: '' });
    const messageForm = useForm({
        recipient_id: dbProduct?.sellerId ?? 0,
        body: '',
    });

    const [selectedImage, setSelectedImage] = useState(0);
    const [activeTab, setActiveTab] = useState<ProductTab>('description');
    const [size, setSize] = useState('100ml');
    const [concentrate, setConcentrate] = useState('Eau De Parfum');
    const [isSaved, setIsSaved] = useState(false);

    if (dbProduct) {
        const activeOffer =
            dbProduct.offers[selectedOfferIndex] ?? dbProduct.offers[0];

        const handleCheckout = (event: FormEvent) => {
            event.preventDefault();
            checkoutForm.transform((data) => ({
                ...data,
                product_id: dbProduct.id,
                broker_listing_id: activeOffer?.brokerListingId ?? null,
            }));
            checkoutForm.post('/orders/checkout');
        };

        return (
            <>
                <Head title={`${dbProduct.name} — ShopMate`} />
                <StorefrontPageLayout>
                    <div
                        className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-8"
                        data-product-id={productId}
                    >
                        <div className="grid gap-8 md:grid-cols-2">
                            <div className="rounded-xl border border-gray-200 bg-white p-6">
                                <p className="text-xs font-medium text-gray-500 uppercase">
                                    Fulfilled by {dbProduct.sellerName}
                                </p>
                                <h1 className="mt-2 text-2xl font-bold text-gray-900">
                                    {dbProduct.name}
                                </h1>
                                <p className="mt-3 text-sm text-gray-600">
                                    {dbProduct.description ||
                                        'Approved marketplace product.'}
                                </p>
                                <p className="mt-6 text-3xl font-bold text-gray-900">
                                    UGX{' '}
                                    {activeOffer?.price ?? dbProduct.price}
                                </p>
                            </div>

                            <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
                                <h2 className="text-base font-bold text-gray-900">
                                    Select Offer ({dbProduct.offers.length})
                                </h2>
                                <div className="space-y-2">
                                    {dbProduct.offers.map((offer, idx) => (
                                        <button
                                            key={offer.id}
                                            type="button"
                                            onClick={() =>
                                                setSelectedOfferIndex(idx)
                                            }
                                            className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm ${
                                                selectedOfferIndex === idx
                                                    ? 'border-black bg-gray-50'
                                                    : 'border-gray-200'
                                            }`}
                                        >
                                            <div>
                                                <p className="font-semibold text-gray-900">
                                                    {offer.seller}
                                                </p>
                                                <p className="text-xs text-gray-500 capitalize">
                                                    {offer.sellerType} •
                                                    Fulfilled by{' '}
                                                    {offer.fulfilledBy}
                                                </p>
                                            </div>
                                            <span className="font-bold text-gray-900">
                                                UGX {offer.price}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                {isAuthenticated ? (
                                    <form
                                        onSubmit={handleCheckout}
                                        className="space-y-3 pt-2"
                                    >
                                        <label className="block text-sm font-medium text-gray-700">
                                            Quantity
                                            <input
                                                type="number"
                                                min={1}
                                                max={1000}
                                                value={
                                                    checkoutForm.data.quantity
                                                }
                                                onChange={(e) =>
                                                    checkoutForm.setData(
                                                        'quantity',
                                                        Number(e.target.value) ||
                                                            1,
                                                    )
                                                }
                                                className="mt-1 block w-28 rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                            />
                                        </label>
                                        <div className="flex flex-wrap gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    checkoutForm.transform(
                                                        (data) => ({
                                                            ...data,
                                                            product_id:
                                                                dbProduct.id,
                                                            broker_listing_id:
                                                                activeOffer?.brokerListingId ??
                                                                null,
                                                        }),
                                                    );
                                                    checkoutForm.post('/cart', {
                                                        preserveScroll: true,
                                                    });
                                                }}
                                                disabled={
                                                    checkoutForm.processing
                                                }
                                                className="flex-1 rounded-lg bg-black py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                                            >
                                                Add to Cart
                                            </button>
                                            <Link
                                                href="/cart"
                                                className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-900 hover:bg-gray-50"
                                            >
                                                View Cart
                                            </Link>
                                            <button
                                                type="button"
                                                disabled={
                                                    checkoutForm.processing
                                                }
                                                onClick={() => {
                                                    checkoutForm.transform(
                                                        () => ({
                                                            product_id:
                                                                dbProduct.id,
                                                        }),
                                                    );
                                                    checkoutForm.post(
                                                        '/wishlist/toggle',
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }}
                                                aria-label={
                                                    isWishlisted
                                                        ? 'Remove from wishlist'
                                                        : 'Save to wishlist'
                                                }
                                                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-4 py-3 text-sm font-semibold transition ${
                                                    isWishlisted
                                                        ? 'border-black bg-black text-white'
                                                        : 'border-gray-300 bg-white text-gray-900 hover:bg-gray-50'
                                                }`}
                                            >
                                                <Heart
                                                    className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
                                                />
                                                {isWishlisted
                                                    ? 'Saved'
                                                    : 'Save'}
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <Link
                                        href="/login"
                                        className="mt-2 flex w-full items-center justify-center rounded-lg bg-black py-3 text-sm font-semibold text-white hover:bg-gray-800"
                                    >
                                        Sign in to Pay with Flutterwave
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-8 md:grid-cols-2">
                            <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
                                <h2 className="text-lg font-bold text-gray-900">
                                    Customer Reviews (
                                    {dbProduct.reviews?.length ?? 0})
                                </h2>
                                {(dbProduct.reviews ?? []).map((review) => (
                                    <div
                                        key={review.id}
                                        className="border-t border-gray-100 pt-3 text-sm"
                                    >
                                        <div className="flex justify-between">
                                            <span className="font-semibold">
                                                {review.author}
                                            </span>
                                            <span className="text-amber-500">
                                                {'★'.repeat(review.rating)}
                                            </span>
                                        </div>
                                        {review.comment && (
                                            <p className="mt-1 text-gray-600">
                                                {review.comment}
                                            </p>
                                        )}
                                    </div>
                                ))}
                                {isAuthenticated && (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            reviewForm.post(
                                                `/products/${dbProduct.id}/reviews`,
                                                {
                                                    preserveScroll: true,
                                                    onSuccess: () =>
                                                        reviewForm.reset(
                                                            'comment',
                                                        ),
                                                },
                                            );
                                        }}
                                        className="space-y-3 border-t border-gray-100 pt-4"
                                    >
                                        <label className="block text-xs font-medium text-gray-700">
                                            Rating (1–5)
                                            <input
                                                type="number"
                                                min={1}
                                                max={5}
                                                value={reviewForm.data.rating}
                                                onChange={(e) =>
                                                    reviewForm.setData(
                                                        'rating',
                                                        Number(
                                                            e.target.value,
                                                        ) || 5,
                                                    )
                                                }
                                                className="mt-1 block w-24 rounded border border-gray-200 px-2 py-1.5 text-sm"
                                            />
                                        </label>
                                        <textarea
                                            value={reviewForm.data.comment}
                                            onChange={(e) =>
                                                reviewForm.setData(
                                                    'comment',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Write a review..."
                                            className="block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                        <button
                                            disabled={reviewForm.processing}
                                            className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white"
                                        >
                                            Submit Review
                                        </button>
                                    </form>
                                )}
                            </section>

                            {isAuthenticated && (
                                <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6">
                                    <h2 className="text-lg font-bold text-gray-900">
                                        Message {dbProduct.sellerName}
                                    </h2>
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            messageForm.transform((data) => ({
                                                ...data,
                                                recipient_id:
                                                    dbProduct.sellerId,
                                            }));
                                            messageForm.post('/messages', {
                                                preserveScroll: true,
                                                onSuccess: () =>
                                                    messageForm.reset('body'),
                                            });
                                        }}
                                        className="space-y-3"
                                    >
                                        <textarea
                                            required
                                            value={messageForm.data.body}
                                            onChange={(e) =>
                                                messageForm.setData(
                                                    'body',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Ask the seller about stock, bulk pricing, or delivery..."
                                            className="block min-h-24 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                        <button
                                            disabled={messageForm.processing}
                                            className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
                                        >
                                            Send Message
                                        </button>
                                    </form>
                                </section>
                            )}
                        </div>
                    </div>
                </StorefrontPageLayout>
            </>
        );
    }

    return (
        <>
            <Head title="Bloom Essence by LUNARE — ShopMate" />
            <StorefrontPageLayout>
                <div
                    className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
                    data-product-id={productId}
                >
                    <section className="mb-10 grid gap-8 md:grid-cols-2 lg:mb-12 lg:gap-12">
                        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
                            <div
                                aria-label="Product images"
                                className="flex gap-2 overflow-x-auto pb-1 sm:flex-col sm:overflow-x-visible sm:pb-0"
                            >
                                {productImages.map((image, index) => (
                                    <button
                                        key={image}
                                        type="button"
                                        onClick={() => setSelectedImage(index)}
                                        aria-label={`Show product image ${index + 1}`}
                                        aria-pressed={selectedImage === index}
                                        className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors sm:h-20 sm:w-20 ${
                                            selectedImage === index
                                                ? 'border-black'
                                                : 'border-gray-200'
                                        }`}
                                    >
                                        <img
                                            src={image}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>
                            <div className="aspect-square min-w-0 flex-1 overflow-hidden rounded-lg bg-gray-100">
                                <img
                                    src={productImages[selectedImage]}
                                    alt="Bloom Essence by LUNARE perfume bottle"
                                    className="h-full w-full object-cover"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="mb-4 flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-xs font-bold text-white">
                                            É
                                        </span>
                                        <span className="font-semibold text-gray-900">
                                            Élair Parfumerie
                                        </span>
                                        <span className="text-amber-500">
                                            ★
                                        </span>
                                        <span className="text-sm text-gray-600">
                                            4.8 (8.1k Reviews)
                                        </span>
                                    </div>
                                    <h1 className="mb-2 text-2xl font-bold text-gray-900 sm:text-3xl">
                                        Bloom Essence by LUNARE
                                    </h1>
                                    <p className="flex items-center gap-2">
                                        <span
                                            aria-label="Rated 4.8 out of 5"
                                            className="text-lg tracking-wide text-amber-500"
                                        >
                                            ★★★★★
                                        </span>
                                        <span className="text-sm text-gray-600">
                                            4.8 (1.2k)
                                        </span>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsSaved(!isSaved)}
                                    aria-label={
                                        isSaved
                                            ? 'Remove from saved products'
                                            : 'Save product'
                                    }
                                    aria-pressed={isSaved}
                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                        isSaved
                                            ? 'border-black text-black'
                                            : 'border-gray-300 text-gray-700 hover:border-black'
                                    }`}
                                >
                                    <svg
                                        className="h-5 w-5"
                                        fill={isSaved ? 'currentColor' : 'none'}
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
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

                            <div className="mb-6 flex flex-wrap items-baseline gap-3">
                                <span className="text-base text-gray-400 line-through sm:text-lg">
                                    UGX 400,000
                                </span>
                                <span className="text-2xl font-bold text-black sm:text-3xl">
                                    UGX 320,000
                                </span>
                            </div>

                            <div className="mb-6">
                                <SellerInformation
                                    seller="Élair Parfumerie"
                                    isVerified
                                    rating={4.8}
                                    reviewCount={8100}
                                />
                            </div>

                            <div className="mb-4">
                                <label
                                    htmlFor="product-size"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Size
                                </label>
                                <select
                                    id="product-size"
                                    value={size}
                                    onChange={(event) =>
                                        setSize(event.target.value)
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-black focus:ring-1 focus:ring-black focus:outline-none"
                                >
                                    <option>100ml</option>
                                    <option>50ml</option>
                                    <option>30ml</option>
                                </select>
                            </div>

                            <div className="mb-6">
                                <label
                                    htmlFor="product-concentrate"
                                    className="mb-2 block text-sm font-medium text-gray-700"
                                >
                                    Concentrate
                                </label>
                                <select
                                    id="product-concentrate"
                                    value={concentrate}
                                    onChange={(event) =>
                                        setConcentrate(event.target.value)
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-black focus:ring-1 focus:ring-black focus:outline-none"
                                >
                                    <option>Eau De Parfum</option>
                                    <option>Eau De Toilette</option>
                                    <option>Parfum</option>
                                </select>
                            </div>

                            <div className="grid gap-3">
                                <Link
                                    href="/login"
                                    title="Sign in to add this product to your cart"
                                    className="flex items-center justify-center gap-2 rounded-lg bg-black py-3.5 font-semibold text-white transition-colors hover:bg-gray-800 sm:py-4"
                                >
                                    <svg
                                        className="h-5 w-5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                                        />
                                    </svg>
                                    Add to cart
                                </Link>
                                <Link
                                    href="/login"
                                    className="flex items-center justify-center rounded-lg border-2 border-gray-300 py-3.5 font-semibold text-gray-900 transition-colors hover:bg-gray-50 sm:py-4"
                                >
                                    Buy now
                                </Link>
                            </div>

                            <div className="mt-6 rounded-lg bg-gray-50 p-4">
                                <p className="text-sm text-gray-900">
                                    Enjoy free delivery for all orders in
                                    Kampala
                                </p>
                                <a
                                    href="mailto:support@shopmate.ug?subject=Delivery"
                                    className="text-sm font-medium text-gray-700 underline"
                                >
                                    Learn More
                                </a>
                            </div>
                        </div>
                    </section>

                    <div
                        role="tablist"
                        aria-label="Product information"
                        className="mb-6 flex gap-6 overflow-x-auto border-b border-gray-200 sm:mb-8 sm:gap-8"
                    >
                        {(
                            [
                                ['description', 'Description'],
                                ['reviews', 'Reviews'],
                                ['support', 'Support'],
                            ] as const
                        ).map(([tab, label]) => (
                            <button
                                key={tab}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab}
                                onClick={() => setActiveTab(tab)}
                                className={`shrink-0 border-b-2 pb-3 text-sm font-medium transition-colors ${
                                    activeTab === tab
                                        ? 'border-black text-black'
                                        : 'border-transparent text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {activeTab === 'description' && (
                        <section
                            role="tabpanel"
                            className="mb-12 text-sm leading-6 text-gray-700 sm:text-base"
                        >
                            <p>
                                Bloom Essence by LUNARE is a graceful and
                                captivating Eau de Parfum crafted for women who
                                love elegance and femininity. Delicate top notes
                                of peony and green apple give way to a floral
                                heart of jasmine and lily of the valley, with a
                                warm base of white musk and vanilla. Perfect for
                                daily wear, romantic evenings, and special
                                occasions.
                            </p>
                            <h2 className="mt-6 text-lg font-bold text-gray-900">
                                Product Details
                            </h2>
                            <ul className="mt-3 list-disc space-y-2 pl-6">
                                <li>Volume: 50ml</li>
                                <li>Type: Eau de Parfum (EDP)</li>
                                <li>Longevity: 6–8 hours</li>
                                <li>Sillage: Moderate</li>
                                <li>Fragrance Family: Floral Fruity</li>
                                <li>
                                    Best for daily wear, dates, and special
                                    occasions
                                </li>
                                <li>
                                    Elegant blush-pink glass bottle with gold
                                    accents
                                </li>
                            </ul>
                            <h2 className="mt-6 text-lg font-bold text-gray-900">
                                Fragrance Notes
                            </h2>
                            <div className="mt-3 space-y-4">
                                <p>
                                    <strong>Top Notes:</strong> Peony, Green
                                    Apple, Bergamot.
                                    <br />
                                    A fresh and fruity opening that uplifts the
                                    mood.
                                </p>
                                <p>
                                    <strong>Middle Notes:</strong> Jasmine, Lily
                                    of the Valley, Violet.
                                    <br />
                                    Floral heart notes add softness and a
                                    romantic touch.
                                </p>
                                <p>
                                    <strong>Base Notes:</strong> White Musk,
                                    Vanilla, Sandalwood.
                                    <br />A warm, sensual base that lingers
                                    gently on the skin.
                                </p>
                            </div>
                        </section>
                    )}

                    {activeTab === 'reviews' && (
                        <section
                            role="tabpanel"
                            aria-label="Customer reviews"
                            className="mb-12 space-y-4"
                        >
                            {[
                                [
                                    'Amina K.',
                                    'Beautiful floral scent and it lasts all day.',
                                ],
                                [
                                    'Sarah N.',
                                    'The packaging is lovely. Delivery was quick.',
                                ],
                                [
                                    'Grace M.',
                                    'A soft everyday fragrance with a warm finish.',
                                ],
                            ].map(([name, review]) => (
                                <article
                                    key={name}
                                    className="rounded-lg border border-gray-200 p-4"
                                >
                                    <p className="font-semibold text-gray-900">
                                        {name}{' '}
                                        <span className="ml-2 text-amber-500">
                                            ★★★★★
                                        </span>
                                    </p>
                                    <p className="mt-2 text-sm text-gray-600">
                                        {review}
                                    </p>
                                </article>
                            ))}
                        </section>
                    )}

                    {activeTab === 'support' && (
                        <section
                            role="tabpanel"
                            aria-label="Product support"
                            className="mb-12 rounded-lg border border-gray-200 p-5"
                        >
                            <h2 className="font-semibold text-gray-900">
                                Need help with this product?
                            </h2>
                            <p className="mt-2 text-sm text-gray-600">
                                Contact ShopMate support for delivery,
                                authenticity, or return questions.
                            </p>
                            <a
                                href="mailto:support@shopmate.ug?subject=Bloom%20Essence%20product%20support"
                                className="mt-4 inline-flex rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
                            >
                                Contact Support
                            </a>
                        </section>
                    )}

                    <section className="mb-10 sm:mb-12">
                        <h2 className="mb-4 text-xl font-bold text-gray-900 sm:mb-6 sm:text-2xl">
                            Other Offers for This Product
                        </h2>
                        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
                            {offers.map((offer) => (
                                <OfferCard key={offer.seller} offer={offer} />
                            ))}
                        </div>
                    </section>

                    <section>
                        <h2 className="mb-4 text-xl font-bold text-gray-900 sm:mb-6 sm:text-2xl">
                            More like this
                        </h2>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
                            {relatedProducts.map((product) => (
                                <Link
                                    key={product.id}
                                    href={`/product/${product.id}`}
                                    className="group overflow-hidden rounded-lg border border-gray-200 bg-white transition-shadow hover:shadow-lg"
                                >
                                    <img
                                        src={product.image}
                                        alt={product.name}
                                        className="aspect-square w-full object-cover"
                                        loading="lazy"
                                    />
                                    <div className="p-3">
                                        <h3 className="line-clamp-2 min-h-9 text-xs text-gray-900">
                                            {product.name}
                                        </h3>
                                        <p className="mt-1 text-sm font-bold text-black">
                                            UGX {product.price}
                                        </p>
                                        <p className="mt-1 truncate text-[10px] text-gray-600">
                                            {product.seller}
                                        </p>
                                        <p className="mt-1 text-[10px] text-gray-600">
                                            <span className="text-amber-500">
                                                ★
                                            </span>{' '}
                                            {product.rating.toFixed(1)} (
                                            {product.reviews.toLocaleString()})
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                </div>
            </StorefrontPageLayout>
        </>
    );
}
