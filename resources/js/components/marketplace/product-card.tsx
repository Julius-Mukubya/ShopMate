import { Link, router, usePage } from '@inertiajs/react';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import { BadgeCheck, Heart, ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { money, Photo } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';
import { openMiniCart } from '@/hooks/use-mini-cart';

/**
 * The look of a product card, shared by real products and the illustrative
 * preview. `open` wraps the image and text; `actions` sit over the image.
 */
export function ProductCardFrame({
    image,
    name,
    price,
    priceFrom = false,
    wasPrice = null,
    discountPercent = null,
    shop,
    shopTitle,
    location,
    verified = false,
    note,
    open,
    actions,
    imageContent,
    footer,
    track,
}: {
    image: string | null;
    name: string;
    price: number;
    priceFrom?: boolean;
    /** The price before a discount, shown struck through. */
    wasPrice?: number | null;
    discountPercent?: number | null;
    shop: string;
    /** Spoken and hover text for the shop line, to say who fulfils the order. */
    shopTitle?: string;
    location?: string | null;
    verified?: boolean;
    note?: ReactNode;
    open: (content: ReactNode) => ReactNode;
    actions?: ReactNode;
    imageContent?: ReactNode;
    /** Pinned to the bottom of the card, e.g. the add-to-cart button. */
    footer?: ReactNode;
    /** What Aire BI counts when this card is seen or opened: the product and, for a broker offer, the listing. */
    track?: { product: number; listing?: number | null };
}) {
    return (
        <article
            data-aire-product={track?.product}
            data-aire-listing={track?.listing ?? undefined}
            className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:shadow-md"
        >
            {open(
                <>
                    <span className="relative block">
                        {imageContent ?? (
                            <Photo
                                src={image}
                                alt={name}
                                className="aspect-square w-full bg-page"
                            />
                        )}
                        {discountPercent !== null && (
                            <span className="absolute top-2 left-2 rounded-md bg-orange-500 px-1.5 py-0.5 text-xs font-bold text-white">
                                -{discountPercent}%
                            </span>
                        )}
                    </span>
                    <span className="block p-2.5">
                        <span className="line-clamp-2 min-h-[2.5em] text-[13px] leading-tight text-ink md:text-sm md:leading-tight">
                            {name}
                        </span>
                        <span className="mt-1 block text-base font-bold text-ink md:text-[17px]">
                            {priceFrom && (
                                <span className="text-xs font-medium text-muted-ink">
                                    From{' '}
                                </span>
                            )}
                            {money(price)}
                        </span>
                        {/* The line is kept when there is no discount, so cards line up. */}
                        <span
                            aria-hidden={wasPrice === null}
                            className={`block h-4 text-xs text-muted-ink line-through ${wasPrice === null ? 'invisible' : ''}`}
                        >
                            {wasPrice !== null && money(wasPrice)}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-ink">
                            <span className="truncate" title={shopTitle}>
                                {shop}
                            </span>
                            {verified && (
                                <BadgeCheck
                                    aria-label="Verified shop"
                                    role="img"
                                    className="h-3.5 w-3.5 shrink-0 text-brand"
                                />
                            )}
                        </span>
                        {location && (
                            <span className="block truncate text-xs text-muted-ink">
                                {location}
                            </span>
                        )}
                        <span className="mt-0.5 block h-4">{note}</span>
                    </span>
                </>,
            )}
            {footer && <div className="mt-auto px-2.5 pb-2.5">{footer}</div>}
            {actions}
        </article>
    );
}

const cartButtonClass =
    'flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-brand bg-brand-light text-[13px] font-semibold text-brand hover:bg-brand hover:text-white';

export const cardActionClass =
    'absolute flex h-11 w-11 items-center justify-center rounded-full active:scale-95 motion-safe:transition-transform';

export function SaveButton({
    name,
    onClick,
    busy = false,
}: {
    name: string;
    onClick: () => void;
    /** True while the request is in progress; the button ignores taps. */
    busy?: boolean;
}) {
    return (
        <button
            type="button"
            aria-label={`Save ${name}`}
            aria-busy={busy}
            disabled={busy}
            onClick={onClick}
            className={`${cardActionClass} top-0.5 right-0.5`}
        >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm">
                {busy ? (
                    <Spinner className="h-4 w-4" />
                ) : (
                    <Heart aria-hidden="true" className="h-4 w-4" />
                )}
            </span>
        </button>
    );
}

export default function ProductCard({
    product,
    imageContent,
}: {
    product: ProductCardData;
    imageContent?: ReactNode;
}) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const signedIn = Boolean(page.props.auth?.user);
    // Every card offers "Add to cart". A size or colour has to be picked
    // first, so those open the product page at its options.
    const canQuickAdd = product.inStock && !product.hasOptions;
    // A broker's offer keeps the broker's identity and price into the cart.
    const productHref = product.offer?.href ?? `/product/${product.id}`;

    // Guests can fill a cart (it moves to their account at sign-in);
    // saving to the wishlist needs an account.
    const [busy, setBusy] = useState<'cart' | 'save' | null>(null);
    const send = (
        url: string,
        data: Record<string, number | null>,
        onSuccess?: () => void,
    ) =>
        signedIn || url === '/cart'
            ? router.post(url, data, {
                  preserveScroll: true,
                  headers: LOCAL_SPINNER,
                  onStart: () => setBusy(url === '/cart' ? 'cart' : 'save'),
                  onFinish: () => setBusy(null),
                  onError: () =>
                      toast.error(
                          url === '/cart'
                              ? 'Could not add this to your cart. Please try again.'
                              : 'Could not save this item. Please try again.',
                      ),
                  onSuccess: () => {
                      if (url === '/cart') openMiniCart();
                      onSuccess?.();
                  },
              })
            : router.visit('/login');

    // The guide's rule: never show a product without a real photo.
    if (!product.image) {
        return null;
    }

    return (
        <ProductCardFrame
            track={{ product: product.id, listing: product.offer?.listingId }}
            imageContent={imageContent}
            image={product.image}
            name={product.name}
            price={product.price}
            priceFrom={product.priceVaries}
            wasPrice={product.compareAtPrice}
            discountPercent={product.discountPercent}
            shop={product.seller}
            shopTitle={
                product.offer
                    ? `Sold by ${product.seller}. Delivered by ${product.offer.supplier}.`
                    : undefined
            }
            verified={product.isVerified}
            open={(content) => (
                <Link
                    href={productHref}
                    prefetch="hover"
                    className="block flex-1 text-left active:opacity-80"
                >
                    {content}
                </Link>
            )}
            note={
                <span className="flex items-center gap-x-2 overflow-hidden text-xs whitespace-nowrap">
                    {product.rating === null ? (
                        <span className="text-muted-ink">No reviews yet</span>
                    ) : (
                        <span className="flex items-center gap-0.5 text-ink">
                            <Star
                                aria-hidden="true"
                                className="h-3 w-3 fill-warning text-warning"
                            />
                            {product.rating} ({product.reviewCount})
                        </span>
                    )}
                    {product.stock !== 'Available' &&
                        product.stock !== 'In stock' && (
                            <span
                                className={`font-medium ${product.inStock ? 'text-amber-700' : 'text-danger'}`}
                            >
                                {product.stock}
                            </span>
                        )}
                    {product.minOrder > 1 && (
                        <span className="text-muted-ink">
                            Min {product.minOrder}
                        </span>
                    )}
                </span>
            }
            footer={
                canQuickAdd ? (
                    <button
                        type="button"
                        aria-label={`Add ${product.name} to cart`}
                        disabled={busy !== null}
                        aria-busy={busy === 'cart'}
                        onClick={() =>
                            send(
                                '/cart',
                                {
                                    product_id: product.id,
                                    broker_listing_id:
                                        product.offer?.listingId ?? null,
                                    // A minimum order goes in at that amount.
                                    quantity: Math.max(1, product.minOrder),
                                },
                                () =>
                                    toast.success('Added to your cart', {
                                        action: {
                                            label: 'View cart',
                                            onClick: () =>
                                                router.visit('/cart'),
                                        },
                                    }),
                            )
                        }
                        className={`${cartButtonClass} disabled:opacity-70`}
                    >
                        {busy === 'cart' ? (
                            <Spinner className="h-4 w-4" />
                        ) : (
                            <ShoppingCart
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        )}
                        {busy === 'cart' ? 'Adding…' : 'Add to cart'}
                    </button>
                ) : (
                    <Link
                        href={`${productHref}#options`}
                        aria-label={
                            product.inStock
                                ? `Add ${product.name} to cart: choose a size or colour first`
                                : `${product.name} is out of stock`
                        }
                        className={`${cartButtonClass} ${product.inStock ? '' : 'pointer-events-none opacity-50'}`}
                        aria-disabled={!product.inStock}
                    >
                        {product.inStock && (
                            <ShoppingCart
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        )}
                        {product.inStock ? 'Add to cart' : 'Out of stock'}
                    </Link>
                )
            }
            actions={
                <>
                    <SaveButton
                        name={product.name}
                        busy={busy === 'save'}
                        onClick={() =>
                            send('/wishlist/toggle', { product_id: product.id })
                        }
                    />
                </>
            }
        />
    );
}

export const productGridClass =
    'grid grid-cols-2 gap-x-2.5 gap-y-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5 min-[90rem]:grid-cols-6';

/** Same size as a ProductCard, shown while a list of products loads. */
export function ProductCardSkeleton() {
    return (
        <div
            aria-hidden="true"
            className="flex flex-col overflow-hidden rounded-xl border border-line bg-white"
        >
            <Skeleton className="aspect-square w-full rounded-none bg-page" />
            <div className="space-y-1.5 p-2.5">
                <Skeleton className="h-3.5 w-full bg-page" />
                <Skeleton className="h-3.5 w-2/3 bg-page" />
                <Skeleton className="h-5 w-1/2 bg-page" />
                <Skeleton className="h-3 w-3/4 bg-page" />
            </div>
        </div>
    );
}

export function ProductGridSkeleton({
    count = 12,
    className = productGridClass,
}: {
    count?: number;
    className?: string;
}) {
    return (
        <div role="status" aria-label="Loading products" className={className}>
            {Array.from({ length: count }, (_, index) => (
                <ProductCardSkeleton key={index} />
            ))}
        </div>
    );
}

export function ProductGrid({
    products,
    className = productGridClass,
}: {
    products: ProductCardData[];
    className?: string;
}) {
    return (
        <div className={className}>
            {products.map((product) => (
                <ProductCard key={product.key} product={product} />
            ))}
        </div>
    );
}
