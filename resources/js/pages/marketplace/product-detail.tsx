import { Head, Link, router, useForm } from '@inertiajs/react';
import { BadgeCheck, Heart, MessageCircle, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import RecentlyViewed from '@/components/home/recently-viewed';
import Disclosure from '@/components/marketplace/disclosure';
import ProductCard from '@/components/marketplace/product-card';
import ProductGallery from '@/components/marketplace/product-gallery';
import ProductTopBar from '@/components/marketplace/product-top-bar';
import { useAccount } from '@/components/navigation/account-links';
import ReportButton from '@/components/report-button';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { openMiniCart } from '@/hooks/use-mini-cart';
import { Errors, money } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';
import { rememberViewed } from '@/lib/shopper';
import { cn } from '@/lib/utils';
import type { ProductDetail } from '@/types/product-detail';

type Props = {
    productId: number;
    isWishlisted: boolean;
    /** The broker offer a shared link asked for, if it can still be bought. */
    selectedListingId: number | null;
    /** The shop in the link can no longer sell it. Nothing is bought from another shop here. */
    listingUnavailable: boolean;
    product: ProductDetail;
    related: ProductCardData[];
};

function Stars({ rating, className }: { rating: number; className?: string }) {
    return (
        <span
            className={cn('inline-flex gap-px text-amber-500', className)}
            aria-label={`${rating} out of 5 stars`}
            role="img"
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    aria-hidden="true"
                    className={cn(
                        'size-3',
                        star <= Math.round(rating)
                            ? 'fill-current'
                            : 'text-gray-300',
                    )}
                />
            ))}
        </span>
    );
}

export default function ProductDetailPage(props: Props) {
    // Reset local selections when Inertia visits another product.
    return <ProductDetailView key={props.product.id} {...props} />;
}

function ProductDetailView({
    product,
    isWishlisted,
    selectedListingId,
    listingUnavailable,
    related,
}: Props) {
    // For "Recently viewed"; stays on this device.
    useEffect(() => rememberViewed(product.id), [product.id]);
    const { cartCount, user } = useAccount();
    // The page belongs to one trader: the shop in the link, or the supplier.
    // That choice goes with the item to the cart and on to the order.
    const offerId = selectedListingId;
    const offers = product.options[0]?.offers ?? [];
    const sizes = product.options.map((option) => {
        const offer =
            option.offers.find((item) => item.brokerListingId === offerId) ??
            option.offers[0];

        return {
            variantId: option.variantId,
            brokerListingId: offer?.brokerListingId ?? null,
            label: option.label ?? 'Standard',
            price: offer?.price ?? product.price,
            available: option.available,
        };
    });
    const choices = sizes.length
        ? sizes
        : [
              {
                  variantId: null,
                  brokerListingId: null,
                  label: 'Standard',
                  price: product.price,
                  available: product.inStock ? null : 0,
              },
          ];
    const [sizeIndex, setSizeIndex] = useState(
        Math.max(
            0,
            choices.findIndex((item) => item.available !== 0),
        ),
    );
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [shopOpen, setShopOpen] = useState(false);
    const cartForm = useForm({
        product_id: product.id,
        product_variant_id: null as number | null,
        broker_listing_id: null as number | null,
        quantity: product.minOrder,
    });
    const [messageOpen, setMessageOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [shareOpen, setShareOpen] = useState(false);
    const selected = choices[sizeIndex];
    const trader =
        offers.find(
            (item) => item.brokerListingId === selected.brokerListingId,
        ) ?? offers[0];
    const byBroker = trader?.sellerType === 'broker';
    const traderHref = trader?.shopHref ?? `/suppliers/${product.sellerId}`;
    const soldOut =
        listingUnavailable || !product.inStock || selected.available === 0;
    const rating = product.rating;
    const reviewCount = product.reviewCount;
    const categoryHref = `/category/${product.categoryId}`;
    // Only a real discount shows the old price, worked out against the
    // price of the option and trader on this page.
    const wasPrice =
        product.compareAtPrice !== null &&
        product.compareAtPrice > selected.price
            ? product.compareAtPrice
            : null;
    const percentOff =
        wasPrice === null
            ? null
            : Math.round(((wasPrice - selected.price) / wasPrice) * 100);
    // The shop's own short text, or the start of the full description.
    const intro = (
        product.shortDescription ??
        product.description?.split('\n')[0] ??
        ''
    ).trim();
    const specifications = [
        ...(product.categoryName
            ? [{ label: 'Category', value: product.categoryName }]
            : []),
        ...product.details,
        ...product.specifications,
        ...(product.location
            ? [{ label: 'Ships from', value: product.location }]
            : []),
    ];

    function addToCart() {
        if (soldOut || cartForm.processing) return;
        // The cart is where the amount is changed, within the order minimum.
        cartForm.transform(() => ({
            product_id: product.id,
            product_variant_id: selected.variantId,
            broker_listing_id: selected.brokerListingId,
            quantity: product.minOrder,
        }));
        cartForm.post('/cart', {
            preserveScroll: true,
            onSuccess: () => openMiniCart(),
        });
    }

    function toggleWishlist() {
        if (!user) {
            router.visit('/login');

            return;
        }

        router.post(
            '/wishlist/toggle',
            { product_id: product.id },
            { preserveScroll: true },
        );
    }

    function showReviews() {
        setDetailsOpen(true);
        // Wait for the panel to open, then bring the reviews into view.
        window.setTimeout(
            () =>
                document
                    .getElementById('product-reviews')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
            50,
        );
    }

    // The link keeps the shop this page belongs to.
    const shareUrl = () =>
        `${window.location.origin}/product/${product.id}${selected.brokerListingId !== null ? `?brokerListingId=${selected.brokerListingId}` : ''}`;

    async function share() {
        const url = shareUrl();

        if (typeof navigator.share === 'function') {
            try {
                await navigator.share({ title: product.name, url });

                return;
            } catch {
                // Cancelled, or not allowed: fall through to the link box.
            }
        }

        setShareOpen(true);
    }

    return (
        <StorefrontPageLayout
            mobileBar={
                <ProductTopBar
                    fallbackHref={categoryHref}
                    cartCount={cartCount}
                    onShare={share}
                />
            }
        >
            <Head title={`${product.name} — Aire`} />
            <div className="mx-auto max-w-[1280px] pt-1 md:px-6 md:pt-5 lg:px-8">
                <div className="lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-10">
                    <div className="min-w-0">
                        <ProductGallery
                            images={product.images}
                            name={product.name}
                        />
                    </div>

                    <div className="min-w-0 px-2 pt-1 md:px-0">
                        <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                                <p className="flex flex-wrap items-baseline gap-x-2 text-[22px] leading-tight font-bold text-ink">
                                    {money(selected.price)}
                                    {wasPrice !== null && (
                                        <>
                                            <span className="text-sm font-normal text-muted-ink line-through">
                                                {money(wasPrice)}
                                            </span>
                                            <span className="rounded bg-orange-500 px-1.5 py-0.5 text-xs font-bold text-white">
                                                -{percentOff}%
                                            </span>
                                        </>
                                    )}
                                </p>
                                <h1 className="mt-1 text-[15px] leading-snug font-medium text-ink">
                                    {product.name}
                                </h1>
                            </div>
                            <button
                                type="button"
                                aria-label={
                                    isWishlisted
                                        ? 'Remove from wishlist'
                                        : 'Save to wishlist'
                                }
                                aria-pressed={isWishlisted}
                                onClick={toggleWishlist}
                                className="-mt-1 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-page"
                            >
                                <Heart
                                    aria-hidden="true"
                                    className={cn(
                                        'size-5',
                                        isWishlisted && 'fill-brand text-brand',
                                    )}
                                />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={showReviews}
                            className="mt-1 flex min-h-8 items-center gap-1.5 text-xs text-muted-ink"
                        >
                            {rating !== null ? (
                                <>
                                    <Stars rating={rating} />
                                    <span className="font-semibold text-ink">
                                        {rating.toFixed(1)}
                                    </span>
                                    <span className="underline underline-offset-2">
                                        ({reviewCount}{' '}
                                        {reviewCount === 1
                                            ? 'review'
                                            : 'reviews'}
                                        )
                                    </span>
                                </>
                            ) : (
                                <span>No reviews yet</span>
                            )}
                        </button>

                        {intro !== '' && (
                            <p className="mt-1 line-clamp-3 text-[13px] leading-5 text-muted-ink">
                                {intro}
                            </p>
                        )}

                        {listingUnavailable && (
                            <p
                                role="alert"
                                className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                            >
                                This shop is no longer selling this product.{' '}
                                <Link
                                    href={`/products?search=${encodeURIComponent(product.name)}`}
                                    className="font-semibold underline"
                                >
                                    Find it from other shops
                                </Link>
                            </p>
                        )}

                        {choices.length > 1 && (
                            // Only a product the shop has set up with options asks for a choice.
                            // Cards link here (#options) when one is needed.
                            <fieldset
                                id="options"
                                className="mt-2 scroll-mt-14"
                            >
                                <legend className="text-xs text-muted-ink">
                                    Choose an option:{' '}
                                    <span className="font-semibold text-ink">
                                        {selected.label}
                                    </span>
                                </legend>
                                <div className="mt-1.5 flex flex-wrap gap-2">
                                    {choices.map((item, index) => (
                                        <button
                                            key={item.label}
                                            type="button"
                                            aria-pressed={index === sizeIndex}
                                            disabled={item.available === 0}
                                            onClick={() => setSizeIndex(index)}
                                            className={cn(
                                                'h-10 min-w-12 rounded-lg border px-3 text-[13px] font-medium disabled:line-through disabled:opacity-40',
                                                index === sizeIndex
                                                    ? 'border-brand bg-brand-light text-brand'
                                                    : 'border-line bg-white text-ink',
                                            )}
                                        >
                                            {item.label}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                        )}

                        <Button
                            className="mt-3 h-11 w-full rounded-lg text-sm font-semibold shadow-none"
                            disabled={soldOut || cartForm.processing}
                            onClick={addToCart}
                        >
                            {listingUnavailable
                                ? 'Not available'
                                : soldOut
                                  ? 'Out of stock'
                                  : 'Add to cart'}
                        </Button>
                        {product.minOrder > 1 && !soldOut && (
                            <p className="mt-1 text-center text-xs text-muted-ink">
                                Minimum order: {product.minOrder}
                            </p>
                        )}
                        <Errors errors={cartForm.errors} />

                        <div className="mt-3">
                            <Disclosure
                                id="product-details"
                                title="Product details"
                                open={detailsOpen}
                                onToggle={setDetailsOpen}
                            >
                                <p className="text-[13px] leading-6 whitespace-pre-line text-ink/80">
                                    {product.description ||
                                        'No further description. Ask the seller for more information.'}
                                </p>
                                {specifications.length > 0 && (
                                    <dl className="mt-3 text-[13px]">
                                        {specifications.map((row) => (
                                            <div
                                                key={row.label}
                                                className="grid grid-cols-[0.8fr_1.2fr] gap-3 border-b border-line py-2 last:border-b-0"
                                            >
                                                <dt className="text-muted-ink">
                                                    {row.label}
                                                </dt>
                                                <dd className="text-ink">
                                                    {row.value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                )}
                                <div
                                    id="product-reviews"
                                    className="mt-4 scroll-mt-14"
                                >
                                    <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                                        Ratings and reviews
                                        {rating !== null && (
                                            <span className="flex items-center gap-1 font-normal text-muted-ink">
                                                <Stars rating={rating} />
                                                {rating.toFixed(1)} ·{' '}
                                                {reviewCount}
                                            </span>
                                        )}
                                    </p>
                                    {product.reviews.length > 0 ? (
                                        <ul className="mt-1 divide-y divide-line">
                                            {product.reviews.map((review) => (
                                                <li
                                                    key={review.id}
                                                    className="py-2.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[13px] font-medium text-ink">
                                                            {review.author}
                                                        </span>
                                                        <Stars
                                                            rating={
                                                                review.rating
                                                            }
                                                        />
                                                    </div>
                                                    {review.comment && (
                                                        <p className="mt-1 text-[13px] leading-5 text-ink/80">
                                                            {review.comment}
                                                        </p>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="mt-1 text-[13px] text-muted-ink">
                                            No reviews yet.
                                        </p>
                                    )}
                                </div>
                                <div className="mt-2">
                                    <ReportButton
                                        type="product"
                                        id={product.id}
                                        label="Report this product"
                                    />
                                </div>
                            </Disclosure>
                            <Disclosure
                                id="about-shop"
                                title={
                                    <span className="inline-flex items-center gap-1.5">
                                        About the shop ·{' '}
                                        <span className="font-normal">
                                            {trader?.seller ?? product.seller}
                                        </span>
                                        {!byBroker && product.isVerified && (
                                            <BadgeCheck
                                                className="size-4 shrink-0 text-brand"
                                                aria-label="Verified seller"
                                            />
                                        )}
                                    </span>
                                }
                                open={shopOpen}
                                onToggle={setShopOpen}
                            >
                                <p className="text-[13px] leading-5 text-ink/80">
                                    {byBroker
                                        ? `A broker's shop. The order is fulfilled by ${product.seller}.`
                                        : `Sold and delivered by ${product.seller}.`}
                                    {product.location
                                        ? ` Based in ${product.location}.`
                                        : ''}
                                </p>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="h-10 rounded-lg border-line bg-white text-[13px] shadow-none"
                                    >
                                        <Link href={traderHref}>
                                            Visit shop
                                        </Link>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        className="h-10 rounded-lg border-line bg-white text-[13px] shadow-none"
                                        onClick={() => setMessageOpen(true)}
                                    >
                                        <MessageCircle className="size-4" />
                                        Ask the seller
                                    </Button>
                                </div>
                            </Disclosure>
                            <div className="border-t border-line" />
                        </div>
                    </div>
                </div>

                {related.length > 0 && (
                    <section
                        aria-label="Similar products"
                        className="mt-4 px-2 md:px-0"
                    >
                        <h2 className="mb-2 text-sm font-semibold text-ink">
                            Similar products
                        </h2>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                            {related.map((item) => (
                                <ProductCard key={item.key} product={item} />
                            ))}
                        </div>
                    </section>
                )}

                <div className="mt-4 px-2 md:px-0">
                    <RecentlyViewed
                        exclude={[
                            product.id,
                            ...related.map((item) => item.id),
                        ]}
                        minimum={1}
                        compact
                    />
                </div>
            </div>

            <Dialog open={messageOpen} onOpenChange={setMessageOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Ask the seller</DialogTitle>
                        <DialogDescription>
                            Write a question about {product.name}. The seller
                            replies in their Aire inbox.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (!user) {
                                router.visit('/login');

                                return;
                            }
                            router.post(
                                '/messages',
                                {
                                    recipient_id: product.sellerId,
                                    body: `About ${product.name}: ${message.trim()}`,
                                },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        toast.success(
                                            'Message sent to the seller.',
                                        );
                                        setMessage('');
                                        setMessageOpen(false);
                                    },
                                },
                            );
                        }}
                    >
                        <label
                            className="block text-sm font-medium"
                            htmlFor="seller-question"
                        >
                            Your question
                        </label>
                        <textarea
                            id="seller-question"
                            required
                            maxLength={1000}
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                            placeholder="Ask about the product, packaging, or delivery…"
                            className="min-h-32 w-full rounded-xl border border-gray-300 p-3 text-sm focus-visible:outline-primary"
                        />
                        <Button
                            className="h-12 w-full rounded-xl"
                            disabled={!message.trim()}
                        >
                            {user ? 'Send message' : 'Sign in to send'}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={shareOpen} onOpenChange={setShareOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Share this product</DialogTitle>
                        <DialogDescription>
                            Send this link to someone who’ll like it.
                        </DialogDescription>
                    </DialogHeader>
                    <Input
                        aria-label="Product link"
                        readOnly
                        value={typeof window === 'undefined' ? '' : shareUrl()}
                        onFocus={(event) => event.target.select()}
                        className="h-12"
                    />
                    <Button
                        className="h-12 rounded-xl"
                        onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(shareUrl());
                                toast.success('Product link copied');
                                setShareOpen(false);
                            } catch {
                                toast.info(
                                    'Select the link above and copy it to share.',
                                );
                            }
                        }}
                    >
                        Copy link
                    </Button>
                </DialogContent>
            </Dialog>
        </StorefrontPageLayout>
    );
}
