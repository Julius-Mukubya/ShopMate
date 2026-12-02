import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Heart, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { ProductGrid } from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    buttonClass,
    Errors,
    inputClass,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';
import { rememberViewed } from '@/lib/shopper';

type Offer = {
    brokerListingId: number | null;
    seller: string;
    sellerType: 'supplier' | 'broker';
    price: number;
};

type Option = {
    variantId: number | null;
    label: string | null;
    available: number | null;
    stock: string;
    offers: Offer[];
};

type Product = ProductCardData & {
    description: string | null;
    categoryId: string;
    categoryName: string | null;
    subcategory: string | null;
    details: { label: string; value: string }[];
    images: { url: string; thumbnail: string }[];
    options: Option[];
    reviews: {
        id: number;
        author: string;
        rating: number;
        comment: string | null;
        createdAt: string | null;
    }[];
};

type Props = {
    productId: number;
    isWishlisted: boolean;
    product: Product;
    related: ProductCardData[];
};

export default function ProductDetailPage({
    isWishlisted,
    product,
    related,
}: Props) {
    const page = usePage<{
        auth?: {
            user?: {
                id: number;
                shipping_address?: string | null;
                shipping_city?: string | null;
                phone?: string | null;
            } | null;
        };
    }>();
    const user = page.props.auth?.user;

    // For "Recently viewed" on the homepage; stays on this device.
    useEffect(() => rememberViewed(product.id), [product.id]);
    const [imageIndex, setImageIndex] = useState(0);
    const [optionIndex, setOptionIndex] = useState(() =>
        Math.max(
            0,
            product.options.findIndex((option) => option.available !== 0),
        ),
    );
    const [offerIndex, setOfferIndex] = useState(0);
    const [buying, setBuying] = useState(false);
    const option = product.options[optionIndex];
    const offer = option.offers[offerIndex] ?? option.offers[0];
    const soldOut = option.available === 0;

    const order = useForm({
        quantity: product.minOrder,
        shipping_address: user?.shipping_address ?? '',
        shipping_city: user?.shipping_city ?? '',
        shipping_phone: user?.phone ?? '',
    });
    const review = useForm({ rating: 5, comment: '' });
    const message = useForm({ recipient_id: product.sellerId, body: '' });

    const send = (url: string, onSuccess?: () => void) => {
        order.transform((data) => ({
            ...data,
            product_id: product.id,
            product_variant_id: option.variantId,
            broker_listing_id: offer.brokerListingId,
        }));
        order.post(url, { preserveScroll: true, onSuccess });
    };

    const addToCart = () =>
        send('/cart', () =>
            toast.success('Added to your cart', {
                action: {
                    label: 'View cart',
                    onClick: () => router.visit('/cart'),
                },
            }),
        );

    const checkout = (event: FormEvent) => {
        event.preventDefault();
        send('/orders/checkout');
    };

    const delivery = [
        ['shipping_address', 'Delivery address', 'street-address', 'text'],
        ['shipping_city', 'Town or city', 'address-level2', 'text'],
        ['shipping_phone', 'Phone number', 'tel', 'tel'],
    ] as const;

    return (
        <StorefrontPageLayout>
            <Head title={`${product.name} — ShopMate`} />
            <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
                <nav className="mb-3 text-xs text-gray-600">
                    <Link
                        href={`/category/${product.categoryId}`}
                        className="underline"
                    >
                        {product.categoryName}
                    </Link>
                    {product.subcategory && ` · ${product.subcategory}`}
                </nav>

                <div className="grid gap-6 md:grid-cols-2">
                    <div>
                        <Photo
                            src={product.images[imageIndex]?.url ?? null}
                            alt={product.name}
                            className="aspect-square w-full rounded-xl"
                        />
                        {product.images.length > 1 && (
                            <div className="mt-2 flex gap-2 overflow-x-auto">
                                {product.images.map((image, index) => (
                                    <button
                                        key={image.url}
                                        type="button"
                                        aria-label={`Photo ${index + 1}`}
                                        aria-pressed={index === imageIndex}
                                        onClick={() => setImageIndex(index)}
                                        className={`shrink-0 rounded-lg border-2 ${index === imageIndex ? 'border-primary' : 'border-transparent'}`}
                                    >
                                        <Photo
                                            src={image.thumbnail}
                                            alt=""
                                            className="h-16 w-16 rounded-md"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="space-y-4">
                        <div>
                            <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                                {product.name}
                            </h1>
                            <p className="mt-1 text-sm text-gray-600">
                                {product.rating === null
                                    ? 'No reviews yet'
                                    : `★ ${product.rating} (${product.reviewCount})`}
                            </p>
                            <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-2xl font-bold text-primary">
                                {money(offer.price)}
                                {product.compareAtPrice !== null &&
                                    product.compareAtPrice > offer.price && (
                                        <>
                                            <span className="text-base font-normal text-muted-ink line-through">
                                                {money(product.compareAtPrice)}
                                            </span>
                                            <span className="rounded-md bg-orange-500 px-1.5 py-0.5 text-sm text-white">
                                                -
                                                {Math.round(
                                                    ((product.compareAtPrice -
                                                        offer.price) /
                                                        product.compareAtPrice) *
                                                        100,
                                                )}
                                                %
                                            </span>
                                        </>
                                    )}
                            </p>
                            <p
                                className={`text-sm font-medium ${soldOut ? 'text-red-600' : 'text-green-700'}`}
                            >
                                {option.stock}
                                {product.minOrder > 1 &&
                                    ` · Smallest order ${product.minOrder}`}
                            </p>
                            <p className="mt-1 text-sm text-gray-700">
                                Sold by{' '}
                                <Link
                                    href={`/suppliers/${product.sellerId}`}
                                    className="font-semibold underline"
                                >
                                    {product.seller}
                                </Link>
                                {product.isVerified && ' ✓ Verified'}
                            </p>
                        </div>

                        {product.hasOptions && (
                            <fieldset>
                                <legend className="mb-2 text-sm font-medium">
                                    Choose size or colour
                                </legend>
                                <div className="flex flex-wrap gap-2">
                                    {product.options.map((item, index) => (
                                        <button
                                            key={item.variantId}
                                            type="button"
                                            aria-pressed={index === optionIndex}
                                            onClick={() =>
                                                setOptionIndex(index)
                                            }
                                            className={`min-h-11 rounded-lg border px-3 text-sm ${index === optionIndex ? 'border-primary bg-sky-50 font-semibold' : 'border-gray-300'} ${item.available === 0 ? 'text-gray-400 line-through' : ''}`}
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                        )}

                        {option.offers.length > 1 && (
                            <fieldset>
                                <legend className="mb-2 text-sm font-medium">
                                    Choose who to buy from
                                </legend>
                                <div className="space-y-2">
                                    {option.offers.map((item, index) => (
                                        <button
                                            key={item.brokerListingId ?? 0}
                                            type="button"
                                            aria-pressed={index === offerIndex}
                                            onClick={() => setOfferIndex(index)}
                                            className={`flex min-h-12 w-full items-center justify-between rounded-lg border p-3 text-left text-sm ${index === offerIndex ? 'border-primary bg-sky-50' : 'border-gray-200'}`}
                                        >
                                            <span>
                                                <span className="font-semibold">
                                                    {item.seller}
                                                </span>
                                                <span className="block text-xs text-gray-600">
                                                    {item.sellerType ===
                                                    'broker'
                                                        ? `Broker · delivered by ${product.seller}`
                                                        : 'Supplier'}
                                                </span>
                                            </span>
                                            <span className="font-bold">
                                                {money(item.price)}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                        )}

                        {!user ? (
                            // The cart belongs to an account, so guests sign in first.
                            <div className="space-y-2">
                                <div className="flex flex-wrap gap-2">
                                    <Link
                                        href="/login"
                                        className={secondaryButtonClass}
                                    >
                                        <ShoppingCart className="h-4 w-4" />
                                        Add to cart
                                    </Link>
                                    <Link href="/login" className={buttonClass}>
                                        Buy now
                                    </Link>
                                    <Link
                                        href="/login"
                                        className={secondaryButtonClass}
                                    >
                                        <Heart className="h-4 w-4" />
                                        Save
                                    </Link>
                                </div>
                                <p className="text-xs text-gray-600">
                                    You will be asked to sign in or create an
                                    account first.
                                </p>
                            </div>
                        ) : (
                            <form onSubmit={checkout} className="space-y-3">
                                <label className="block text-sm font-medium">
                                    Quantity
                                    <input
                                        type="number"
                                        min={product.minOrder}
                                        max={option.available ?? 1000}
                                        value={order.data.quantity}
                                        onChange={(event) =>
                                            order.setData(
                                                'quantity',
                                                Number(event.target.value),
                                            )
                                        }
                                        className={`${inputClass} max-w-32`}
                                    />
                                </label>
                                {buying &&
                                    delivery.map(
                                        ([field, text, autoComplete, type]) => (
                                            <label
                                                key={field}
                                                className="block text-sm font-medium"
                                            >
                                                {text}
                                                <input
                                                    required
                                                    type={type}
                                                    autoComplete={autoComplete}
                                                    value={order.data[field]}
                                                    onChange={(event) =>
                                                        order.setData(
                                                            field,
                                                            event.target.value,
                                                        )
                                                    }
                                                    className={inputClass}
                                                />
                                            </label>
                                        ),
                                    )}
                                <Errors errors={order.errors} />
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        disabled={soldOut || order.processing}
                                        onClick={addToCart}
                                        className={secondaryButtonClass}
                                    >
                                        <ShoppingCart className="h-4 w-4" />
                                        Add to cart
                                    </button>
                                    {buying ? (
                                        <button
                                            disabled={
                                                soldOut || order.processing
                                            }
                                            className={buttonClass}
                                        >
                                            Pay{' '}
                                            {money(
                                                offer.price *
                                                    order.data.quantity,
                                            )}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={soldOut}
                                            onClick={() => setBuying(true)}
                                            className={buttonClass}
                                        >
                                            Buy now
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        aria-pressed={isWishlisted}
                                        onClick={() =>
                                            router.post(
                                                '/wishlist/toggle',
                                                { product_id: product.id },
                                                { preserveScroll: true },
                                            )
                                        }
                                        className={secondaryButtonClass}
                                    >
                                        <Heart
                                            className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
                                        />
                                        {isWishlisted ? 'Saved' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                <section className="mt-8">
                    <h2 className="text-lg font-bold">About this product</h2>
                    <p className="mt-2 text-sm whitespace-pre-line text-gray-700">
                        {product.description || 'No description yet.'}
                    </p>
                    {product.details.length > 0 && (
                        <dl className="mt-4 grid max-w-xl overflow-hidden rounded-lg border border-line text-sm">
                            {product.details.map((detail) => (
                                <div
                                    key={detail.label}
                                    className="grid grid-cols-[8rem_1fr] border-b border-line last:border-b-0"
                                >
                                    <dt className="bg-page px-3 py-2 font-medium text-ink">
                                        {detail.label}
                                    </dt>
                                    <dd className="px-3 py-2 text-ink">
                                        {detail.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </section>

                <section className="mt-8 space-y-3">
                    <h2 className="text-lg font-bold">
                        Reviews ({product.reviews.length})
                    </h2>
                    {product.reviews.map((item) => (
                        <div
                            key={item.id}
                            className="rounded-lg border border-gray-200 p-3 text-sm"
                        >
                            <p className="font-semibold">
                                ★ {item.rating} · {item.author}
                            </p>
                            <p className="text-gray-700">{item.comment}</p>
                        </div>
                    ))}
                    {user && (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                review.post(`/products/${product.id}/reviews`, {
                                    preserveScroll: true,
                                    onSuccess: () => review.reset(),
                                });
                            }}
                            className="max-w-md space-y-2"
                        >
                            <select
                                aria-label="Your rating"
                                value={review.data.rating}
                                onChange={(event) =>
                                    review.setData(
                                        'rating',
                                        Number(event.target.value),
                                    )
                                }
                                className={`${inputClass} max-w-32`}
                            >
                                {[5, 4, 3, 2, 1].map((value) => (
                                    <option key={value} value={value}>
                                        {value} ★
                                    </option>
                                ))}
                            </select>
                            <textarea
                                aria-label="Your review"
                                placeholder="Write a review"
                                value={review.data.comment}
                                onChange={(event) =>
                                    review.setData(
                                        'comment',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            />
                            <button className={secondaryButtonClass}>
                                Send review
                            </button>
                        </form>
                    )}
                </section>

                {user && user.id !== product.sellerId && (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            message.post('/messages', {
                                preserveScroll: true,
                                onSuccess: () => message.reset('body'),
                            });
                        }}
                        className="mt-8 max-w-md space-y-2"
                    >
                        <h2 className="text-lg font-bold">Ask the seller</h2>
                        <textarea
                            required
                            aria-label="Message to the seller"
                            value={message.data.body}
                            onChange={(event) =>
                                message.setData('body', event.target.value)
                            }
                            className={inputClass}
                        />
                        <Errors errors={message.errors} />
                        <button className={secondaryButtonClass}>
                            Send message
                        </button>
                    </form>
                )}

                {related.length > 0 && (
                    <section className="mt-10">
                        <h2 className="mb-3 text-lg font-bold">
                            More like this
                        </h2>
                        <ProductGrid products={related} />
                    </section>
                )}
            </div>
        </StorefrontPageLayout>
    );
}
