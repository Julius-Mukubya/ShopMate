import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    BadgeCheck,
    Check,
    CheckCheck,
    ChevronRight,
    Heart,
    MapPin,
    MessageCircle,
    Minus,
    Package,
    Plus,
    RotateCcw,
    Share2,
    ShieldCheck,
    ShoppingCart,
    Star,
    Store,
    Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import ProductGallery from '@/components/marketplace/product-gallery';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { rememberViewed } from '@/lib/shopper';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    fragrancePreview,
    productPreviewGalleries,
    previewDelivery,
} from '@/data/product-detail-preview';
import type { DeliveryTown } from '@/data/product-detail-preview';
import { brokerListingHref, formatBrokerMoney } from '@/lib/broker';
import { Errors, money } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';
import { cn } from '@/lib/utils';
import type { ProductDetail, ProductOffer } from '@/types/product-detail';
import { openMiniCart } from '@/hooks/use-mini-cart';

type Props = {
    productId: number;
    isWishlisted: boolean;
    product: ProductDetail;
    related: ProductCardData[];
};

function Stars({ rating, className }: { rating: number; className?: string }) {
    return (
        <span
            className={cn('inline-flex gap-0.5 text-amber-500', className)}
            aria-label={`${rating} out of 5 stars`}
            role="img"
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    aria-hidden="true"
                    className={cn(
                        'size-3.5',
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
    const { url } = usePage();
    const query = new URL(url, 'https://shopmate.local').searchParams;
    const listingId = Number(query.get('brokerListingId'));
    const requestedListingId =
        Number.isSafeInteger(listingId) && listingId > 0 ? listingId : null;

    return (
        <ProductDetailView
            key={`${props.product.id}:${requestedListingId ?? 'direct'}`}
            requestedListingId={requestedListingId}
            {...props}
        />
    );
}

function ProductDetailView({
    product,
    isWishlisted,
    related,
    requestedListingId,
}: Props & { requestedListingId: number | null }) {
    // For "Recently viewed" on the homepage; stays on this device.
    useEffect(() => rememberViewed(product.id), [product.id]);
    const fragrance = product.id === 3;
    const { cartCount } = useAccount();
    const supplierOffer: ProductOffer = {
        brokerListingId: null,
        seller: product.seller,
        sellerType: 'supplier',
        price: product.price,
    };
    const sizes = product.options.map((option) => ({
        ...option,
        label: option.label ?? (fragrance ? '100 ml' : 'Standard'),
    }));
    const choices = sizes.length
        ? sizes
        : [
              {
                  variantId: null,
                  label: 'Standard',
                  offers: [supplierOffer],
                  available: product.inStock ? null : 0,
              },
          ];
    const [sizeIndex, setSizeIndex] = useState(() => {
        const requestedIndex =
            requestedListingId === null
                ? -1
                : choices.findIndex(
                      (choice) =>
                          choice.available !== 0 &&
                          choice.offers.some(
                              (offer) =>
                                  offer.brokerListingId === requestedListingId,
                          ),
                  );
        return requestedIndex >= 0
            ? requestedIndex
            : Math.max(
                  0,
                  choices.findIndex((choice) => choice.available !== 0),
              );
    });
    const [preferredListingId, setPreferredListingId] =
        useState(requestedListingId);
    const [quantity, setQuantity] = useState(product.minOrder);
    const [saved, setSaved] = useState(isWishlisted);
    const [town, setTown] = useState<DeliveryTown>('Kampala');
    const [draftTown, setDraftTown] = useState<DeliveryTown>('Kampala');
    const [townDialog, setTownDialog] = useState(false);
    const [activeTab, setActiveTab] = useState('details');
    const cartForm = useForm({
        product_id: product.id,
        product_variant_id: null as number | null,
        broker_listing_id: null as number | null,
        price: product.price,
        quantity: product.minOrder,
    });
    const [messageOpen, setMessageOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [shareOpen, setShareOpen] = useState(false);
    const selected = choices[sizeIndex] ?? choices[0];
    const offer =
        selected.offers.find(
            (item) => item.brokerListingId === preferredListingId,
        ) ??
        selected.offers.find((item) => item.sellerType === 'supplier') ??
        selected.offers[0] ??
        supplierOffer;
    const shareHref =
        offer.brokerListingId === null
            ? `/product/${product.id}`
            : brokerListingHref(product.id, offer.brokerListingId);
    const soldOut = !product.inStock || selected.available === 0;
    const limit = selected.available ?? 99;
    const delivery = previewDelivery[town];
    const rating = fragrance ? fragrancePreview.rating : product.rating;
    const reviewCount = fragrance
        ? fragrancePreview.reviewCount
        : product.reviewCount;
    const images = productPreviewGalleries[product.id] ?? product.images;
    const categoryHref = `/category/${product.categoryId}`;

    function addToCart(buyNow = false) {
        if (soldOut || cartForm.processing) return;
        cartForm.transform(() => ({
            product_id: product.id,
            product_variant_id: selected.variantId,
            broker_listing_id: offer.brokerListingId,
            price: offer.price,
            quantity,
        }));
        cartForm.post('/cart', {
            preserveScroll: true,
            onSuccess: () => {
                if (buyNow) {
                    router.visit('/cart/checkout');
                    return;
                }
                openMiniCart();
            },
        });
    }

    function showReviews() {
        setActiveTab('reviews');
        document
            .getElementById('product-information')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function changeSize(index: number) {
        setSizeIndex(index);
        setQuantity(product.minOrder);
    }

    const quantityControl = (
        <div className="inline-flex h-12 items-center rounded-xl border border-gray-200 bg-white">
            <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-l-xl"
                aria-label="Decrease quantity"
                disabled={quantity <= product.minOrder || soldOut}
                onClick={() => setQuantity(quantity - 1)}
            >
                <Minus />
            </Button>
            <span
                className="w-10 text-center text-sm font-semibold tabular-nums"
                aria-live="polite"
                aria-label="Quantity"
            >
                {quantity}
            </span>
            <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-r-xl"
                aria-label="Increase quantity"
                disabled={quantity >= limit || soldOut}
                onClick={() => setQuantity(quantity + 1)}
            >
                <Plus />
            </Button>
        </div>
    );

    return (
        <StorefrontPageLayout hasMobileActions>
            <Head title={`${product.name} — ShopMate`} />
            <div className="mx-auto max-w-[1280px] px-4 pt-5 pb-24 sm:px-6 sm:pt-6 md:pb-4 lg:px-8">
                <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
                    <Breadcrumb>
                        <BreadcrumbList className="gap-1 text-xs text-gray-500 sm:gap-2 sm:text-sm">
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/">Home</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href={categoryHref}>
                                        {product.categoryName ?? 'All products'}
                                    </Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            {fragrance && (
                                <>
                                    <BreadcrumbSeparator />
                                    <BreadcrumbItem>
                                        <BreadcrumbLink asChild>
                                            <Link
                                                href={`${categoryHref}?subcategory=Perfumes`}
                                            >
                                                Fragrances
                                            </Link>
                                        </BreadcrumbLink>
                                    </BreadcrumbItem>
                                </>
                            )}
                            <BreadcrumbSeparator />
                            <BreadcrumbItem className="min-w-0">
                                <BreadcrumbPage className="max-w-[230px] truncate font-medium text-gray-700">
                                    {product.name}
                                </BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">
                        Product preview
                    </span>
                </div>

                <div className="grid items-start gap-8 lg:grid-cols-[1.06fr_1fr] lg:gap-12">
                    <div className="min-w-0 space-y-6">
                        <ProductGallery images={images} name={product.name} />
                        <TrustStrip
                            verified={product.isVerified}
                            className="hidden lg:grid"
                        />
                    </div>

                    <div className="min-w-0">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <Link
                                href={categoryHref}
                                className="text-xs font-semibold tracking-[0.14em] text-gray-500 uppercase"
                            >
                                {fragrance
                                    ? 'The fragrance edit'
                                    : (product.categoryName ??
                                      'Discover something good')}
                            </Link>
                            <div className="flex gap-1">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-11 rounded-full"
                                    aria-label={
                                        saved
                                            ? 'Remove from saved items'
                                            : 'Save product'
                                    }
                                    aria-pressed={saved}
                                    onClick={() => {
                                        setSaved(!saved);
                                        toast.success(
                                            saved
                                                ? 'Removed from your saved preview'
                                                : 'Saved to your preview favourites',
                                        );
                                    }}
                                >
                                    <Heart
                                        className={cn(
                                            'size-5',
                                            saved &&
                                                'fill-primary text-primary',
                                        )}
                                    />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-11 rounded-full"
                                    aria-label="Share product"
                                    onClick={() => setShareOpen(true)}
                                >
                                    <Share2 className="size-5" />
                                </Button>
                            </div>
                        </div>
                        <h1 className="max-w-lg text-[28px] leading-tight font-semibold tracking-tight text-gray-950 sm:text-[32px]">
                            {product.name}
                        </h1>
                        <p className="mt-2 text-sm text-gray-500">
                            {fragrance
                                ? 'Eau de parfum · A little luxury, every day'
                                : product.description?.split('\n')[0]}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                            {rating !== null ? (
                                <>
                                    <Stars rating={rating} />
                                    <span className="font-semibold text-gray-900">
                                        {rating.toFixed(1)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={showReviews}
                                        className="text-gray-500 underline decoration-gray-300 underline-offset-4"
                                    >
                                        {reviewCount} reviews
                                    </button>
                                    <span
                                        className="text-gray-300"
                                        aria-hidden="true"
                                    >
                                        |
                                    </span>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    onClick={showReviews}
                                    className="text-gray-500 underline underline-offset-4"
                                >
                                    No reviews yet
                                </button>
                            )}
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1.5 text-xs font-medium',
                                    soldOut
                                        ? 'text-gray-500'
                                        : 'text-green-700',
                                )}
                            >
                                <Check className="size-3.5" />
                                {soldOut ? 'Out of stock' : 'In stock'}
                            </span>
                        </div>

                        <div className="mt-5 border-y border-gray-100 py-5">
                            <p
                                aria-live="polite"
                                className="flex flex-wrap items-baseline gap-x-2 text-[32px] leading-tight font-bold tracking-tight text-gray-950"
                            >
                                {formatBrokerMoney(offer.price)}
                                {/* Only real discounts show the old price. */}
                                {offer.sellerType === 'supplier' &&
                                    product.compareAtPrice !== null &&
                                    product.compareAtPrice > offer.price && (
                                        <>
                                            <span className="text-base font-normal text-gray-500 line-through">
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
                            <p className="mt-1.5 text-xs text-gray-500">
                                Price includes taxes. Delivery calculated below.
                            </p>
                        </div>

                        {(fragrance || choices.length > 1) && (
                            // Cards link here when a size or colour is needed.
                            <fieldset
                                id="options"
                                className="mt-5 scroll-mt-40"
                            >
                                <legend className="text-sm text-gray-600">
                                    {fragrance
                                        ? 'Bottle size'
                                        : 'Choose an option'}
                                    :{' '}
                                    <span className="font-semibold text-gray-950">
                                        {selected.label}
                                    </span>
                                </legend>
                                <div className="mt-3 flex flex-wrap gap-3">
                                    {choices.map((item, index) => (
                                        <Button
                                            key={item.label}
                                            variant="outline"
                                            aria-pressed={index === sizeIndex}
                                            disabled={item.available === 0}
                                            onClick={() => changeSize(index)}
                                            className={cn(
                                                'h-12 min-w-23 rounded-xl border-gray-200 bg-white px-5 shadow-none',
                                                index === sizeIndex &&
                                                    'border-primary bg-blue-50 text-primary ring-1 ring-primary hover:bg-blue-50 hover:text-primary',
                                            )}
                                        >
                                            {item.label}
                                            {index === sizeIndex && (
                                                <Check className="size-3.5" />
                                            )}
                                        </Button>
                                    ))}
                                </div>
                            </fieldset>
                        )}
                        {selected.offers.length > 1 && (
                            <label className="mt-5 block text-sm font-semibold text-gray-900">
                                Choose Seller / Offer
                                <select
                                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-3 text-base font-normal lg:text-sm"
                                    value={offer.brokerListingId ?? 'supplier'}
                                    onChange={(event) =>
                                        setPreferredListingId(
                                            event.target.value === 'supplier'
                                                ? null
                                                : Number(event.target.value),
                                        )
                                    }
                                >
                                    {selected.offers.map((item) => (
                                        <option
                                            key={
                                                item.brokerListingId ??
                                                'supplier'
                                            }
                                            value={
                                                item.brokerListingId ??
                                                'supplier'
                                            }
                                        >
                                            {item.sellerType === 'supplier'
                                                ? `Sold & fulfilled by ${item.seller}`
                                                : `Sold by ${item.seller} · Fulfilled by ${product.seller}`}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <div className="mt-5 flex items-center gap-4">
                            <span className="text-sm text-gray-600">
                                Quantity
                            </span>
                            {quantityControl}
                            <span className="text-xs text-gray-500">
                                {product.minOrder > 1
                                    ? `Minimum ${product.minOrder} per order`
                                    : 'Sold individually'}
                            </span>
                        </div>
                        <div className="mt-5 grid grid-cols-[1.25fr_1fr] gap-3">
                            <Button
                                className="h-13 rounded-xl text-sm font-semibold shadow-none"
                                disabled={soldOut || cartForm.processing}
                                onClick={() => addToCart()}
                            >
                                <ShoppingCart className="size-4.5" />
                                Add to cart
                            </Button>
                            <Button
                                variant="outline"
                                className="h-13 rounded-xl border-gray-300 bg-white font-semibold shadow-none"
                                disabled={soldOut || cartForm.processing}
                                onClick={() => addToCart(true)}
                            >
                                Buy now
                            </Button>
                        </div>
                        <Errors errors={cartForm.errors} />
                        {/* Phones: below the buttons, so name, price and
                            Add to cart come straight after the photos. */}
                        <TrustStrip
                            verified={product.isVerified}
                            className="mt-4 grid lg:hidden"
                        />
                        {cartCount > 0 && (
                            <Button
                                asChild
                                variant="link"
                                className="mt-1 h-11 w-full text-sm"
                            >
                                <Link href="/cart">
                                    <CheckCheck className="size-4" />
                                    View cart ({cartCount})
                                </Link>
                            </Button>
                        )}

                        <section
                            id="delivery"
                            className="mt-6 scroll-mt-36 overflow-hidden rounded-xl border border-gray-200"
                        >
                            <div className="flex items-center justify-between gap-2 bg-gray-50/80 px-4 py-3">
                                <p className="flex items-center gap-2 text-sm font-medium">
                                    <MapPin className="size-4 text-gray-500" />
                                    Deliver to{' '}
                                    <span className="font-semibold">
                                        {town}
                                    </span>
                                </p>
                                <Button
                                    variant="link"
                                    className="h-11 px-1 text-xs"
                                    onClick={() => {
                                        setDraftTown(town);
                                        setTownDialog(true);
                                    }}
                                >
                                    Change
                                </Button>
                            </div>
                            <div className="space-y-4 px-4 py-4">
                                <div className="flex gap-3">
                                    <Truck className="mt-0.5 size-5 shrink-0 text-gray-500" />
                                    <div className="flex-1">
                                        <p className="flex flex-wrap justify-between gap-2 text-sm font-medium">
                                            Standard delivery{' '}
                                            <span>{money(delivery.fee)}</span>
                                        </p>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Estimated arrival in{' '}
                                            {delivery.estimate}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <RotateCcw className="mt-0.5 size-5 shrink-0 text-gray-500" />
                                    <div>
                                        <p className="text-sm font-medium">
                                            7-day returns on unopened items
                                        </p>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Keep the original packaging and seal
                                            intact.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className="mt-5 rounded-xl border border-gray-200 p-4">
                            <div className="flex items-start gap-3">
                                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gray-100">
                                    <Store className="size-5 text-gray-600" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs text-gray-500">
                                        Sold by
                                    </p>
                                    <Link
                                        href={`/suppliers/${product.sellerId}`}
                                        className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold"
                                    >
                                        {product.seller}
                                        {product.isVerified && (
                                            <BadgeCheck
                                                className="size-4 shrink-0 text-primary"
                                                aria-label="Verified seller"
                                            />
                                        )}
                                    </Link>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {product.location ?? 'Uganda'}
                                        {fragrance &&
                                            ' · Usually replies within a day'}
                                    </p>
                                </div>
                            </div>
                            <div className="mt-4 grid grid-cols-2 gap-3">
                                <Button
                                    asChild
                                    variant="outline"
                                    className="h-11 rounded-lg border-gray-200 bg-white shadow-none"
                                >
                                    <Link
                                        href={`/suppliers/${product.sellerId}`}
                                    >
                                        Visit shop
                                        <ChevronRight className="size-4" />
                                    </Link>
                                </Button>
                                <Button
                                    variant="outline"
                                    className="h-11 rounded-lg border-gray-200 bg-white shadow-none"
                                    onClick={() => setMessageOpen(true)}
                                >
                                    <MessageCircle className="size-4" />
                                    Ask the seller
                                </Button>
                            </div>
                        </section>
                    </div>
                </div>

                <div
                    id="product-information"
                    className="mt-12 scroll-mt-36 border-t border-gray-200 lg:mt-16"
                >
                    <div
                        role="tablist"
                        aria-label="Product information"
                        className="flex [scrollbar-width:none] gap-6 overflow-x-auto border-b border-gray-200 text-sm sm:gap-9 [&::-webkit-scrollbar]:hidden"
                        onKeyDown={(event) => {
                            const tabs = Array.from(
                                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                                    '[role="tab"]',
                                ),
                            );
                            const current = tabs.indexOf(
                                document.activeElement as HTMLButtonElement,
                            );
                            const next =
                                event.key === 'Home'
                                    ? 0
                                    : event.key === 'End'
                                      ? tabs.length - 1
                                      : event.key === 'ArrowRight'
                                        ? (current + 1) % tabs.length
                                        : event.key === 'ArrowLeft'
                                          ? (current - 1 + tabs.length) %
                                            tabs.length
                                          : null;
                            if (next !== null) {
                                event.preventDefault();
                                tabs[next].focus();
                                tabs[next].click();
                            }
                        }}
                    >
                        {[
                            { id: 'details', label: 'Product details' },
                            {
                                id: 'reviews',
                                label: 'Reviews (' + reviewCount + ')',
                            },
                            { id: 'shipping', label: 'Delivery & returns' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                id={'product-tab-' + tab.id}
                                aria-selected={activeTab === tab.id}
                                aria-controls={'product-panel-' + tab.id}
                                tabIndex={activeTab === tab.id ? 0 : -1}
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    'flex min-h-14 shrink-0 items-center border-b-2 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset',
                                    activeTab === tab.id
                                        ? 'border-primary font-semibold text-gray-950'
                                        : 'border-transparent text-gray-500 hover:text-gray-950',
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <div
                        role="tabpanel"
                        id={'product-panel-' + activeTab}
                        aria-labelledby={'product-tab-' + activeTab}
                        tabIndex={0}
                        className="outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        {activeTab === 'details' && (
                            <section
                                id="overview"
                                className="grid scroll-mt-36 gap-8 py-8 md:grid-cols-[1.2fr_1fr] md:gap-16"
                            >
                                <div>
                                    <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-gray-500 uppercase">
                                        A closer look
                                    </p>
                                    <h2 className="text-xl font-semibold tracking-tight">
                                        {fragrance
                                            ? 'Find your signature scent.'
                                            : 'About this product'}
                                    </h2>
                                    <p className="mt-4 text-sm leading-7 whitespace-pre-line text-gray-600">
                                        {product.description ||
                                            'Explore the photos and contact the seller for more information about this product.'}
                                        {fragrance &&
                                            ' Bright notes give way to a soft floral heart and a warm, lingering finish. Made for slow mornings, special evenings, and all the moments in between.'}
                                    </p>
                                    {fragrance && (
                                        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
                                            {fragrancePreview.notes.map(
                                                (note) => (
                                                    <div
                                                        key={note.label}
                                                        className="border-l-2 border-gray-200 pl-3"
                                                    >
                                                        <p className="text-xs text-gray-500">
                                                            {note.label}
                                                        </p>
                                                        <p className="mt-2 text-sm font-semibold">
                                                            {note.name}
                                                        </p>
                                                        <p className="mt-1 text-xs leading-5 text-gray-500">
                                                            {note.detail}
                                                        </p>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <h3 className="mb-4 text-sm font-semibold">
                                        The details
                                    </h3>
                                    <dl className="text-sm">
                                        {[
                                            [
                                                'Product type',
                                                fragrance
                                                    ? 'Eau de parfum'
                                                    : (product.categoryName ??
                                                      'General'),
                                            ],
                                            ['Size / option', selected.label],
                                            [
                                                'Condition',
                                                'New, in original packaging',
                                            ],
                                            [
                                                'Ships from',
                                                product.location ?? 'Uganda',
                                            ],
                                            ['Seller', product.seller],
                                        ].map(([label, value]) => (
                                            <div
                                                key={label}
                                                className="grid grid-cols-[0.8fr_1.2fr] gap-4 border-b border-gray-100 py-3 first:pt-0"
                                            >
                                                <dt className="text-gray-500">
                                                    {label}
                                                </dt>
                                                <dd className="text-gray-800">
                                                    {value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            </section>
                        )}
                        {activeTab === 'reviews' && (
                            <section
                                id="reviews"
                                className="scroll-mt-36 border-t border-gray-200 py-8"
                            >
                                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="text-xl font-semibold tracking-tight">
                                        What our customers say
                                    </h2>
                                    {fragrance && (
                                        <span className="text-xs text-gray-500">
                                            Sample reviews for this preview
                                        </span>
                                    )}
                                </div>
                                <div className="grid gap-8 md:grid-cols-[280px_1fr] md:gap-12">
                                    <div className="self-start rounded-xl bg-gray-50 p-5">
                                        <div className="flex items-end gap-2">
                                            <span className="text-4xl font-semibold tracking-tight">
                                                {rating?.toFixed(1) ?? '—'}
                                            </span>
                                            <span className="pb-1 text-sm text-gray-500">
                                                out of 5
                                            </span>
                                        </div>
                                        <Stars
                                            rating={rating ?? 0}
                                            className="mt-3"
                                        />
                                        <p className="mt-2 text-xs text-gray-500">
                                            Based on {reviewCount}{' '}
                                            {fragrance ? 'sample ' : ''}reviews
                                        </p>
                                        {fragrance && (
                                            <div className="mt-5 space-y-3">
                                                {fragrancePreview.ratingBreakdown.map(
                                                    (count, index) => (
                                                        <div
                                                            key={index}
                                                            className="flex items-center gap-3 text-xs text-gray-500"
                                                        >
                                                            <span className="flex w-6 items-center gap-1">
                                                                {5 - index}
                                                                <Star className="size-3" />
                                                            </span>
                                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200">
                                                                <div
                                                                    className="h-full rounded-full bg-amber-400"
                                                                    style={{
                                                                        width: `${(count / fragrancePreview.reviewCount) * 100}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                            <span className="w-5 text-right">
                                                                {count}
                                                            </span>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="space-y-6">
                                        {fragrance ? (
                                            fragrancePreview.reviews.map(
                                                (review) => (
                                                    <article
                                                        key={review.id}
                                                        className="border-b border-gray-100 pb-6 last:border-0"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex size-10 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">
                                                                {
                                                                    review.initials
                                                                }
                                                            </div>
                                                            <div className="flex-1">
                                                                <p className="text-sm font-semibold">
                                                                    {
                                                                        review.author
                                                                    }
                                                                </p>
                                                                <p className="mt-0.5 text-xs text-gray-500">
                                                                    {
                                                                        review.size
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {
                                                                        review.date
                                                                    }
                                                                </p>
                                                            </div>
                                                            <Stars
                                                                rating={
                                                                    review.rating
                                                                }
                                                            />
                                                        </div>
                                                        <h3 className="mt-4 text-sm font-semibold">
                                                            {review.title}
                                                        </h3>
                                                        <p className="mt-2 text-sm leading-6 text-gray-600">
                                                            {review.comment}
                                                        </p>
                                                        <img
                                                            src={review.photo}
                                                            alt={`Product photo accompanying ${review.author}'s sample review`}
                                                            loading="lazy"
                                                            className="mt-3 size-18 rounded-lg border border-gray-100 object-cover"
                                                        />
                                                    </article>
                                                ),
                                            )
                                        ) : product.reviews.length ? (
                                            product.reviews.map((review) => (
                                                <article
                                                    key={review.id}
                                                    className="border-b border-gray-100 pb-5"
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <h3 className="text-sm font-semibold">
                                                            {review.author}
                                                        </h3>
                                                        <Stars
                                                            rating={
                                                                review.rating
                                                            }
                                                        />
                                                    </div>
                                                    <p className="mt-3 text-sm leading-6 text-gray-600">
                                                        {review.comment}
                                                    </p>
                                                </article>
                                            ))
                                        ) : (
                                            <p className="py-6 text-sm text-gray-500">
                                                No reviews yet. Have a question?
                                                Ask the seller before you buy.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </section>
                        )}
                        {activeTab === 'shipping' && (
                            <section className="grid gap-8 py-8 sm:grid-cols-2">
                                <div>
                                    <h2 className="flex items-center gap-2 text-lg font-semibold">
                                        <Truck className="size-5" />
                                        Delivery to {town}
                                    </h2>
                                    <p className="mt-3 text-sm leading-6 text-gray-600">
                                        Standard delivery is estimated at{' '}
                                        {delivery.estimate}, with a delivery fee
                                        of {money(delivery.fee)}. Items ship
                                        from {product.location ?? 'Uganda'}.
                                    </p>
                                    <Button
                                        variant="outline"
                                        className="mt-4 min-h-11"
                                        onClick={() => {
                                            setDraftTown(town);
                                            setTownDialog(true);
                                        }}
                                    >
                                        Change delivery location
                                    </Button>
                                </div>
                                <div>
                                    <h2 className="flex items-center gap-2 text-lg font-semibold">
                                        <RotateCcw className="size-5" />
                                        Returns & packaging
                                    </h2>
                                    <p className="mt-3 text-sm leading-6 text-gray-600">
                                        Return unopened items within 7 days.
                                        Keep the original packaging and seal
                                        intact, and contact the seller for help
                                        with your return.
                                    </p>
                                </div>
                            </section>
                        )}
                    </div>
                </div>

                {related.length > 0 && (
                    <section className="border-t border-gray-200 pt-8 pb-5">
                        <div className="mb-5 flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-xl font-semibold tracking-tight">
                                    More to fall in love with
                                </h2>
                                <p className="mt-1 text-sm text-gray-500">
                                    A few more finds from this collection.
                                </p>
                            </div>
                            <Link
                                href={categoryHref}
                                className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-primary"
                            >
                                View all
                                <ChevronRight className="size-4" />
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                            {related.map((item) => (
                                <Link
                                    key={item.id}
                                    href={`/product/${item.id}`}
                                    className="group overflow-hidden rounded-xl border border-gray-200 transition-shadow hover:shadow-md"
                                >
                                    <div className="aspect-square overflow-hidden bg-gray-50">
                                        {item.image && (
                                            <img
                                                src={
                                                    productPreviewGalleries[
                                                        item.id
                                                    ]?.[0]?.thumbnail ??
                                                    item.image
                                                }
                                                alt={item.name}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                                            />
                                        )}
                                    </div>
                                    <div className="p-4">
                                        <p className="line-clamp-2 text-sm font-medium">
                                            {item.name}
                                        </p>
                                        <p className="mt-2 text-base font-bold">
                                            {money(item.price)}
                                        </p>
                                        <p className="mt-1 truncate text-xs text-gray-500">
                                            {item.seller}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            <div className="fixed right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 z-40 flex items-center gap-3 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.04)] md:hidden">
                <button
                    type="button"
                    disabled={cartCount === 0}
                    aria-label={
                        cartCount > 0
                            ? `View cart, ${cartCount} items`
                            : 'Your selected total'
                    }
                    onClick={() => router.visit('/cart')}
                    className="min-h-12 shrink-0 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    <p className="text-xs text-gray-500">
                        {cartCount > 0
                            ? `View cart (${cartCount})`
                            : `${quantity} ${quantity === 1 ? 'item' : 'items'}${choices.length > 1 ? ` · ${selected.label}` : ''}`}
                    </p>
                    <p className="mt-0.5 text-base font-bold">
                        {formatBrokerMoney(offer.price * quantity)}
                    </p>
                </button>
                <Button
                    className="h-12 flex-1 rounded-xl font-semibold"
                    disabled={soldOut || cartForm.processing}
                    onClick={() => addToCart()}
                >
                    <ShoppingCart className="size-4" />
                    {soldOut ? 'Out of stock' : 'Add to cart'}
                </Button>
            </div>

            <Dialog open={townDialog} onOpenChange={setTownDialog}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Where are we delivering?</DialogTitle>
                        <DialogDescription>
                            Choose a town to see an estimated delivery time and
                            fee.
                        </DialogDescription>
                    </DialogHeader>
                    <Select
                        value={draftTown}
                        onValueChange={(value) =>
                            setDraftTown(value as DeliveryTown)
                        }
                    >
                        <SelectTrigger
                            className="h-12 w-full"
                            aria-label="Delivery town"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(previewDelivery).map((place) => (
                                <SelectItem key={place} value={place}>
                                    {place}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <p className="text-sm text-gray-600">
                        {money(previewDelivery[draftTown].fee)} ·{' '}
                        {previewDelivery[draftTown].estimate}
                    </p>
                    <Button
                        className="h-12 rounded-xl"
                        onClick={() => {
                            setTown(draftTown);
                            setTownDialog(false);
                        }}
                    >
                        Confirm location
                    </Button>
                </DialogContent>
            </Dialog>

            <Dialog open={messageOpen} onOpenChange={setMessageOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Ask the seller</DialogTitle>
                        <DialogDescription>
                            Write a question about {product.name}. Messages are
                            a preview and won’t be sent yet.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            toast.success(
                                'Your preview message is ready. Nothing has been sent.',
                            );
                            setMessage('');
                            setMessageOpen(false);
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
                            Preview message
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={shareOpen} onOpenChange={setShareOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Share a good find</DialogTitle>
                        <DialogDescription>
                            Send this product to someone who’ll love it.
                        </DialogDescription>
                    </DialogHeader>
                    <Input
                        aria-label="Product link"
                        readOnly
                        value={
                            typeof window === 'undefined'
                                ? ''
                                : `${window.location.origin}${shareHref}`
                        }
                        onFocus={(event) => event.target.select()}
                        className="h-12"
                    />
                    <Button
                        className="h-12 rounded-xl"
                        onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(
                                    `${window.location.origin}${shareHref}`,
                                );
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

/** Three promises shown with the photos on desktop, under Add to cart on phones. */
function TrustStrip({
    verified,
    className,
}: {
    verified: boolean;
    className: string;
}) {
    return (
        <div
            className={`grid-cols-3 gap-2 rounded-xl border border-gray-100 px-2 py-4 text-center text-xs text-gray-600 sm:text-sm ${className}`}
        >
            <div className="flex flex-col items-center gap-2">
                <ShieldCheck className="size-5 text-gray-500" />
                <span>Buyer protection</span>
            </div>
            <div className="flex flex-col items-center gap-2 border-x border-gray-100">
                <BadgeCheck className="size-5 text-gray-500" />
                <span>
                    {verified ? 'Verified seller' : 'Independent seller'}
                </span>
            </div>
            <div className="flex flex-col items-center gap-2">
                <Package className="size-5 text-gray-500" />
                <span>Carefully packed</span>
            </div>
        </div>
    );
}
