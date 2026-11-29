import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Heart, ShoppingCart } from 'lucide-react';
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
        image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=400&h=400&fit=crop',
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
                <p className="text-xl font-bold text-primary sm:text-2xl">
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
                className="mt-4 flex w-full items-center justify-center rounded-lg bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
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
        const galleryImages =
            'image' in dbProduct &&
            typeof dbProduct.image === 'string' &&
            dbProduct.image
                ? [dbProduct.image, ...productImages.slice(1)]
                : productImages;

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
                        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
                        data-product-id={productId}
                    >
                        <div className="mb-10 grid gap-8 sm:mb-12 md:grid-cols-2 lg:gap-12">
                            {/* Image Gallery */}
                            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
                                <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-col sm:pb-0">
                                    {galleryImages.map((img, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() =>
                                                setSelectedImage(idx)
                                            }
                                            aria-label={`View image ${idx + 1}`}
                                            aria-pressed={selectedImage === idx}
                                            className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all sm:h-20 sm:w-20 ${
                                                selectedImage === idx
                                                    ? 'border-primary'
                                                    : 'border-gray-200'
                                            }`}
                                        >
                                            <img
                                                src={img}
                                                alt={`Thumbnail ${idx + 1}`}
                                                className="h-full w-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                                <div className="aspect-square flex-1 overflow-hidden rounded-lg bg-gray-100">
                                    <img
                                        src={
                                            galleryImages[selectedImage] ??
                                            galleryImages[0]
                                        }
                                        alt={dbProduct.name}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                            </div>

                            {/* Product Info */}
                            <div>
                                <div className="mb-4 flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                        <div className="mb-2 flex flex-wrap items-center gap-2">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                                                {dbProduct.sellerName
                                                    .charAt(0)
                                                    .toUpperCase()}
                                            </div>
                                            <span className="font-semibold text-gray-900">
                                                {dbProduct.sellerName}
                                            </span>
                                            <span className="text-yellow-500">
                                                ★
                                            </span>
                                            <span className="text-sm text-gray-600">
                                                4.8 (
                                                {dbProduct.reviews?.length ?? 0}{' '}
                                                Reviews)
                                            </span>
                                        </div>
                                        <h1 className="mb-2 text-2xl font-bold text-gray-900 sm:text-3xl">
                                            {dbProduct.name}
                                        </h1>
                                        <div className="mb-2 flex items-center gap-2">
                                            <span className="text-lg text-yellow-500">
                                                ★★★★★
                                            </span>
                                            <span className="text-sm text-gray-600 sm:text-base">
                                                4.8 (
                                                {dbProduct.reviews?.length ?? 0}
                                                )
                                            </span>
                                        </div>
                                    </div>
                                    {isAuthenticated ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(
                                                    '/wishlist/toggle',
                                                    {
                                                        product_id:
                                                            dbProduct.id,
                                                    },
                                                    { preserveScroll: true },
                                                )
                                            }
                                            aria-label={
                                                isWishlisted
                                                    ? 'Remove from wishlist'
                                                    : 'Add to wishlist'
                                            }
                                            aria-pressed={isWishlisted}
                                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-12 sm:w-12 ${
                                                isWishlisted
                                                    ? 'border-red-500 text-red-500'
                                                    : 'border-gray-300 text-gray-600 hover:border-primary hover:text-primary'
                                            }`}
                                        >
                                            <Heart
                                                className={`h-5 w-5 ${isWishlisted ? 'fill-current' : ''}`}
                                            />
                                        </button>
                                    ) : (
                                        <Link
                                            href="/login"
                                            aria-label="Sign in to save to wishlist"
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-gray-300 text-gray-600 transition-colors hover:border-primary hover:text-primary sm:h-12 sm:w-12"
                                        >
                                            <Heart className="h-5 w-5" />
                                        </Link>
                                    )}
                                </div>

                                <div className="mb-6 flex flex-wrap items-baseline gap-3">
                                    <span className="text-2xl font-bold text-primary sm:text-3xl">
                                        UGX{' '}
                                        {activeOffer?.price ?? dbProduct.price}
                                    </span>
                                </div>

                                {/* Select Offer */}
                                <div className="mb-4">
                                    <p className="mb-2 text-sm font-medium text-gray-700">
                                        Select Offer ({dbProduct.offers.length})
                                    </p>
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
                                                        ? 'border-primary bg-sky-50/50'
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
                                </div>

                                {isAuthenticated ? (
                                    <form
                                        onSubmit={handleCheckout}
                                        className="mb-6 space-y-3"
                                    >
                                        <div>
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                                Quantity
                                            </label>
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
                                                className="block w-28 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-3">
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
                                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
                                            >
                                                <ShoppingCart className="h-5 w-5" />
                                                Add to cart
                                            </button>
                                            <div className="flex gap-3">
                                                <button
                                                    type="submit"
                                                    disabled={
                                                        checkoutForm.processing
                                                    }
                                                    className="flex-1 rounded-lg border-2 border-gray-300 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 disabled:opacity-50"
                                                >
                                                    Buy now (Flutterwave)
                                                </button>
                                                <Link
                                                    href="/cart"
                                                    className="inline-flex items-center justify-center rounded-lg border-2 border-gray-300 px-4 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50"
                                                >
                                                    View Cart
                                                </Link>
                                            </div>
                                        </div>
                                    </form>
                                ) : (
                                    <div className="mb-6 flex flex-col gap-3">
                                        <Link
                                            href="/login"
                                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 font-semibold text-white transition-colors hover:bg-primary/90"
                                        >
                                            <ShoppingCart className="h-5 w-5" />
                                            Add to cart
                                        </Link>
                                        <Link
                                            href="/login"
                                            className="flex w-full items-center justify-center rounded-lg border-2 border-gray-300 py-3 font-semibold text-gray-900 transition-colors hover:bg-gray-50"
                                        >
                                            Buy now
                                        </Link>
                                    </div>
                                )}

                                <div className="flex items-start gap-2 text-sm text-gray-600">
                                    <span>
                                        🚚 Enjoy fast delivery across Uganda
                                        with verified suppliers.
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Tabs: Description / Reviews / Support */}
                        <div className="mb-8 border-b border-gray-200">
                            <div className="flex gap-6 overflow-x-auto sm:gap-8">
                                {(
                                    [
                                        'description',
                                        'reviews',
                                        'support',
                                    ] as const
                                ).map((tab) => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        className={`shrink-0 border-b-2 pb-3 text-sm font-medium capitalize transition-colors ${
                                            activeTab === tab
                                                ? 'border-primary text-primary'
                                                : 'border-transparent text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        {tab === 'reviews'
                                            ? `Reviews (${dbProduct.reviews?.length ?? 0})`
                                            : tab}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mb-12">
                            {activeTab === 'description' && (
                                <div className="max-w-3xl space-y-4">
                                    <p className="leading-relaxed text-gray-700">
                                        {dbProduct.description ||
                                            'Approved marketplace product fulfilled by verified Ugandan sellers.'}
                                    </p>
                                    <div>
                                        <h3 className="mb-2 font-bold text-gray-900">
                                            Product Details:
                                        </h3>
                                        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
                                            <li>
                                                Sold &amp; Fulfilled by:{' '}
                                                {dbProduct.sellerName}
                                            </li>
                                            <li>
                                                Available Offers:{' '}
                                                {dbProduct.offers.length}
                                            </li>
                                            <li>
                                                Payment: MTN MoMo, Airtel Money,
                                                or Card via Flutterwave
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'reviews' && (
                                <div className="max-w-2xl space-y-4">
                                    {(dbProduct.reviews ?? []).length > 0 ? (
                                        (dbProduct.reviews ?? []).map(
                                            (review) => (
                                                <div
                                                    key={review.id}
                                                    className="border-b border-gray-100 pb-3 text-sm"
                                                >
                                                    <div className="flex justify-between">
                                                        <span className="font-semibold text-gray-900">
                                                            {review.author}
                                                        </span>
                                                        <span className="text-amber-500">
                                                            {'★'.repeat(
                                                                review.rating,
                                                            )}
                                                        </span>
                                                    </div>
                                                    {review.comment && (
                                                        <p className="mt-1 text-gray-600">
                                                            {review.comment}
                                                        </p>
                                                    )}
                                                </div>
                                            ),
                                        )
                                    ) : (
                                        <p className="text-sm text-gray-600">
                                            No reviews yet for this product.
                                        </p>
                                    )}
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
                                                    value={
                                                        reviewForm.data.rating
                                                    }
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
                                                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
                                            >
                                                Submit Review
                                            </button>
                                        </form>
                                    )}
                                </div>
                            )}

                            {activeTab === 'support' && (
                                <div className="max-w-xl space-y-4">
                                    <p className="text-sm leading-relaxed text-gray-700">
                                        Have questions about {dbProduct.name},
                                        bulk pricing, or delivery? Send a
                                        message to {dbProduct.sellerName} or
                                        contact ShopMate support.
                                    </p>
                                    {isAuthenticated ? (
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                messageForm.transform(
                                                    (data) => ({
                                                        ...data,
                                                        recipient_id:
                                                            dbProduct.sellerId,
                                                    }),
                                                );
                                                messageForm.post('/messages', {
                                                    preserveScroll: true,
                                                    onSuccess: () =>
                                                        messageForm.reset(
                                                            'body',
                                                        ),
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
                                                disabled={
                                                    messageForm.processing
                                                }
                                                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
                                            >
                                                Send Message
                                            </button>
                                        </form>
                                    ) : (
                                        <a
                                            href={`mailto:support@shopmate.ug?subject=${encodeURIComponent(dbProduct.name + ' product support')}`}
                                            className="inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                                        >
                                            Contact Support
                                        </a>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* More like this */}
                        <section>
                            <h2 className="mb-4 text-lg font-bold text-gray-900 sm:mb-6 sm:text-2xl">
                                More like this
                            </h2>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
                                {relatedProducts.map((product) => (
                                    <Link
                                        key={product.id}
                                        href={`/product/${product.id}`}
                                        className="group block"
                                    >
                                        <div className="mb-2 aspect-square overflow-hidden rounded-lg bg-gray-100">
                                            <img
                                                src={product.image}
                                                alt={product.name}
                                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                        </div>
                                        <h3 className="line-clamp-2 min-h-9 text-xs text-gray-900">
                                            {product.name}
                                        </h3>
                                        <p className="mt-1 text-sm font-bold text-primary">
                                            UGX {product.price}
                                        </p>
                                        <p className="mt-1 truncate text-[10px] text-gray-600">
                                            {product.seller}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        </section>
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
                                                ? 'border-primary'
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
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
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
                                            ? 'border-primary text-primary'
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
                                <span className="text-2xl font-bold text-primary sm:text-3xl">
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
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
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
                                    className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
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
                                    className="flex items-center justify-center gap-2 rounded-lg bg-primary py-3.5 font-semibold text-white transition-colors hover:bg-primary/90 sm:py-4"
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
                                        ? 'border-primary text-primary'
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
                                className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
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
                                        <p className="mt-1 text-sm font-bold text-primary">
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
