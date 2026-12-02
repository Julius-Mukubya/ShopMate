import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Heart,
    LockKeyhole,
    ShieldCheck,
    Store,
    Trash2,
    Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import CartCheckoutForm from '@/components/cart/cart-checkout-form';
import {
    CartProductImage,
    CartQuantity,
    EmptyCart,
} from '@/components/cart/cart-visuals';
import ProductCard from '@/components/marketplace/product-card';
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
import { Button } from '@/components/ui/button';
import { Errors, money } from '@/lib/shop';
import type { ProductCardData } from '@/lib/shop';
import { readStorefrontPage } from '@/lib/storefront-page-data';
import type { CartItemRow, CartPageData } from '@/types/cart';

export default function CartIndexPage({
    items,
    shippingDefaults,
    notice,
}: CartPageData) {
    const { user, cartCount } = useAccount();
    const page = usePage();
    const [checkoutOpen, setCheckoutOpen] = useState(
        Boolean(user) &&
            new URLSearchParams(page.url.split('?')[1]).get('checkout') === '1',
    );
    const [catalog, setCatalog] = useState<ProductCardData[]>([]);
    const [savingId, setSavingId] = useState<CartItemRow['id'] | null>(null);
    const actionForm = useForm({});
    useEffect(() => {
        const controller = new AbortController();
        void readStorefrontPage<{ products?: { data: ProductCardData[] } }>(
            '/products',
            page.version,
            controller.signal,
        )
            .then((data) => setCatalog(data.products?.data ?? []))
            .catch(() => {
                /* Optional catalogue details and recommendations stay hidden when unavailable. */
            });
        return () => controller.abort();
    }, [page.version]);
    useEffect(() => {
        if (checkoutOpen)
            document
                .getElementById('checkout-details')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [checkoutOpen]);

    const metadata = new Map(catalog.map((product) => [product.id, product]));
    const groups = new Map<
        string,
        {
            name: string;
            location: string | null;
            items: CartItemRow[];
        }
    >();
    for (const item of items) {
        const product = metadata.get(item.productId);
        const name = item.brokerName ?? product?.seller ?? item.sellerName;
        const key = item.brokerName
            ? `broker:${item.brokerName}:${item.sellerName}`
            : `seller-name:${item.sellerName}`;
        const group = groups.get(key) ?? {
            name,
            location: product?.location ?? null,
            items: [],
        };
        if (product && !item.brokerName) {
            group.name = product.seller;
            group.location = product.location;
        }
        group.items.push(item);
        groups.set(key, group);
    }
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const cartProductIds = new Set(items.map((item) => item.productId));
    const recommendations = catalog
        .filter((product) => !cartProductIds.has(product.id) && product.inStock)
        .slice(0, 3);
    const busy = actionForm.processing || savingId !== null;
    function checkout() {
        if (!user) {
            router.visit('/cart/checkout');
            return;
        }
        setCheckoutOpen(true);
        document
            .getElementById('checkout-details')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function updateQuantity(item: CartItemRow, quantity: number) {
        if (quantity < 1) return;
        actionForm.transform(() => ({ quantity }));
        actionForm.patch(`/cart/${encodeURIComponent(item.id)}`, {
            preserveScroll: true,
        });
    }
    function remove(item: CartItemRow) {
        actionForm.delete(`/cart/${encodeURIComponent(item.id)}`, {
            preserveScroll: true,
        });
    }
    async function saveForLater(item: CartItemRow) {
        if (!user || busy) return;
        setSavingId(item.id);
        try {
            // The existing API toggles a saved product. Read it first so an already-saved item stays saved.
            const wishlist = await readStorefrontPage<{
                items: { productId: number }[];
            }>('/wishlist', page.version);
            if (
                !wishlist.items.some(
                    (saved) => saved.productId === item.productId,
                )
            ) {
                await new Promise<void>((resolve, reject) =>
                    router.post(
                        '/wishlist/toggle',
                        { product_id: item.productId },
                        {
                            preserveScroll: true,
                            onSuccess: () => resolve(),
                            onError: () => reject(new Error('save')),
                            onCancel: () => reject(new Error('cancel')),
                        },
                    ),
                );
            }
            actionForm.delete(`/cart/${encodeURIComponent(item.id)}`, {
                preserveScroll: true,
                onSuccess: () => toast.success('Saved to your wishlist'),
                onFinish: () => setSavingId(null),
            });
        } catch {
            toast.error(
                'We couldn’t save this item. It is still in your cart.',
            );
            setSavingId(null);
        }
    }

    return (
        <StorefrontPageLayout
            hasMobileActions={items.length > 0 && !checkoutOpen}
        >
            <Head title="Shopping Cart — ShopMate" />
            <div className="min-h-[60vh] bg-slate-50/70">
                <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/">Home</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage>Shopping Cart</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                    <div className="mt-6 mb-7 flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-[32px]">
                                Shopping Cart
                            </h1>
                            <p className="mt-1 text-sm text-muted-ink">
                                {items.length > 0
                                    ? `${cartCount} ${cartCount === 1 ? 'item' : 'items'} from ${groups.size} ${groups.size === 1 ? 'shop' : 'shops'}. A few good finds, ready to go.`
                                    : 'Your next good find starts here.'}
                            </p>
                        </div>
                        {items.length > 0 && (
                            <Link
                                href="/products"
                                className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
                            >
                                Continue shopping
                            </Link>
                        )}
                    </div>
                    {notice && (
                        <p
                            role="status"
                            className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                        >
                            {notice}
                        </p>
                    )}
                    {items.length === 0 ? (
                        <EmptyCart />
                    ) : (
                        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(300px,1fr)] lg:gap-8">
                            <div className="min-w-0 space-y-5">
                                <Errors errors={actionForm.errors} />
                                {Array.from(groups.entries()).map(
                                    ([key, group]) => (
                                        <section
                                            key={key}
                                            aria-label={`Items sold by ${group.name}`}
                                            className="overflow-hidden rounded-2xl border border-line bg-white"
                                        >
                                            <div className="border-b border-line bg-slate-50/60 px-4 py-4 sm:px-5">
                                                <div className="flex items-center gap-2">
                                                    <Store className="size-4 shrink-0 text-muted-ink" />
                                                    <h2 className="text-sm font-semibold">
                                                        Sold by {group.name}
                                                    </h2>
                                                </div>
                                                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-ink">
                                                    <Truck className="size-3.5 shrink-0" />
                                                    Delivery calculated at
                                                    checkout
                                                    {group.location && (
                                                        <span>
                                                            · Ships from{' '}
                                                            {group.location}
                                                        </span>
                                                    )}
                                                </p>
                                            </div>
                                            <ul className="divide-y divide-line">
                                                {group.items.map((item) => (
                                                    <li
                                                        key={item.id}
                                                        className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-5 sm:p-5"
                                                    >
                                                        <Link
                                                            href={`/product/${item.productId}`}
                                                            className="self-start"
                                                        >
                                                            <CartProductImage
                                                                src={item.image}
                                                                name={
                                                                    item.productName
                                                                }
                                                                className="size-20 sm:size-24"
                                                            />
                                                        </Link>
                                                        <div className="min-w-0">
                                                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:gap-4">
                                                                <Link
                                                                    href={`/product/${item.productId}`}
                                                                    className="line-clamp-2 text-sm leading-6 font-semibold text-ink hover:text-primary"
                                                                >
                                                                    {
                                                                        item.productName
                                                                    }
                                                                </Link>
                                                                <span className="shrink-0 text-base font-bold text-ink tabular-nums">
                                                                    {money(
                                                                        item.lineTotal,
                                                                    )}
                                                                </span>
                                                            </div>
                                                            <p className="mt-1 text-xs text-muted-ink">
                                                                {item.brokerName
                                                                    ? `Fulfilled by ${item.sellerName}`
                                                                    : group.name}
                                                                {item.variantLabel &&
                                                                    ` · ${item.variantLabel}`}
                                                            </p>
                                                            <p className="mt-2 text-sm text-slate-600">
                                                                {money(
                                                                    item.unitPrice,
                                                                )}{' '}
                                                                <span className="text-xs text-muted-ink">
                                                                    each
                                                                </span>
                                                            </p>
                                                            {item.unavailable && (
                                                                <p className="mt-2 text-xs font-medium text-red-600">
                                                                    This item is
                                                                    no longer
                                                                    available.
                                                                    Please
                                                                    remove it.
                                                                </p>
                                                            )}
                                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                                                                <CartQuantity
                                                                    name={
                                                                        item.productName
                                                                    }
                                                                    quantity={
                                                                        item.quantity
                                                                    }
                                                                    disabled={
                                                                        busy ||
                                                                        item.unavailable
                                                                    }
                                                                    onChange={(
                                                                        quantity,
                                                                    ) =>
                                                                        updateQuantity(
                                                                            item,
                                                                            quantity,
                                                                        )
                                                                    }
                                                                />
                                                                <div className="flex items-center gap-1">
                                                                    {user &&
                                                                        !item.unavailable && (
                                                                            <Button
                                                                                variant="ghost"
                                                                                className="h-11 px-2 text-xs text-muted-ink"
                                                                                disabled={
                                                                                    busy
                                                                                }
                                                                                onClick={() => {
                                                                                    void saveForLater(
                                                                                        item,
                                                                                    );
                                                                                }}
                                                                            >
                                                                                <Heart className="size-3.5" />
                                                                                {savingId ===
                                                                                item.id
                                                                                    ? 'Saving…'
                                                                                    : 'Save for later'}
                                                                            </Button>
                                                                        )}
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-11 text-muted-ink hover:text-red-600"
                                                                        aria-label={`Remove ${item.productName} from cart`}
                                                                        disabled={
                                                                            busy
                                                                        }
                                                                        onClick={() =>
                                                                            remove(
                                                                                item,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>
                                        </section>
                                    ),
                                )}
                                {!user && (
                                    <p className="px-1 text-sm leading-6 text-muted-ink">
                                        Keep shopping freely. You’ll log in when
                                        you’re ready to checkout.
                                    </p>
                                )}
                                {user && checkoutOpen && (
                                    <CartCheckoutForm
                                        items={items}
                                        shippingDefaults={shippingDefaults}
                                        onCancel={() => setCheckoutOpen(false)}
                                    />
                                )}
                            </div>
                            <aside
                                className={
                                    'min-w-0 rounded-2xl border border-line bg-white p-5 sm:p-6 lg:sticky lg:top-36 lg:col-start-2 lg:row-start-1 ' +
                                    (recommendations.length > 0
                                        ? 'lg:row-span-2'
                                        : '')
                                }
                                aria-label="Order summary"
                            >
                                <h2 className="text-lg font-semibold tracking-tight">
                                    Order summary
                                </h2>
                                <dl className="mt-6 space-y-4 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-muted-ink">
                                            Subtotal ({cartCount}{' '}
                                            {cartCount === 1 ? 'item' : 'items'}
                                            )
                                        </dt>
                                        <dd className="font-medium tabular-nums">
                                            {money(subtotal)}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="shrink-0 text-muted-ink">
                                            Total delivery
                                        </dt>
                                        <dd className="text-right text-xs leading-5 text-muted-ink">
                                            Calculated at checkout
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3 border-t border-line pt-5">
                                        <dt className="font-semibold">
                                            Grand total
                                        </dt>
                                        <dd className="text-xl font-bold tracking-tight tabular-nums">
                                            {money(subtotal)}
                                        </dd>
                                    </div>
                                </dl>
                                <p className="mt-2 text-right text-xs text-muted-ink">
                                    Excludes delivery until confirmed.
                                </p>
                                <Button
                                    className="mt-6 hidden h-12 w-full rounded-xl font-semibold md:flex"
                                    disabled={
                                        busy ||
                                        items.every((item) => item.unavailable)
                                    }
                                    onClick={checkout}
                                >
                                    Checkout
                                </Button>
                                <div className="mt-5 border-t border-line pt-4">
                                    <p className="flex items-center justify-center gap-1.5 text-xs text-muted-ink">
                                        <LockKeyhole className="size-3.5" />
                                        Secure payment with Flutterwave
                                    </p>
                                    <p className="mt-2 text-center text-xs text-muted-ink">
                                        <a
                                            href="mailto:support@shopmate.ug?subject=Returns%20and%20refunds"
                                            className="underline underline-offset-3"
                                        >
                                            Returns & refunds
                                        </a>
                                        <span
                                            className="px-2"
                                            aria-hidden="true"
                                        >
                                            ·
                                        </span>
                                        <Link
                                            href="/help"
                                            className="underline underline-offset-3"
                                        >
                                            Need help?
                                        </Link>
                                    </p>
                                </div>
                                <div className="mt-5 flex gap-2 rounded-xl bg-slate-50 p-3">
                                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-ink" />
                                    <p className="text-xs leading-5 text-muted-ink">
                                        Shop with confidence. Contact your
                                        seller or our support team if you need a
                                        hand.
                                    </p>
                                </div>
                            </aside>
                            {recommendations.length > 0 && (
                                <section className="min-w-0 pt-4 lg:col-start-1">
                                    <div className="mb-4 flex items-center justify-between">
                                        <h2 className="text-lg font-semibold tracking-tight">
                                            You may also like
                                        </h2>
                                        <Link
                                            href="/products"
                                            className="inline-flex min-h-11 items-center text-sm text-primary"
                                        >
                                            View all
                                        </Link>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                        {recommendations.map((product) => (
                                            <ProductCard
                                                key={product.id}
                                                product={product}
                                                imageContent={
                                                    <CartProductImage
                                                        src={product.image}
                                                        name={product.name}
                                                        className="aspect-square w-full rounded-none border-0"
                                                    />
                                                }
                                            />
                                        ))}
                                    </div>
                                </section>
                            )}
                        </div>
                    )}
                </div>
            </div>
            {items.length > 0 && !checkoutOpen && (
                <div className="fixed right-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 z-40 flex items-center justify-between gap-4 border-t border-line bg-white px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.04)] md:hidden">
                    <div className="min-w-0">
                        <p className="text-xs text-muted-ink">
                            Total · delivery at checkout
                        </p>
                        <p className="mt-0.5 text-lg font-bold tabular-nums">
                            {money(subtotal)}
                        </p>
                    </div>
                    <Button
                        className="h-12 min-w-28 rounded-xl px-6 font-semibold"
                        disabled={
                            busy || items.every((item) => item.unavailable)
                        }
                        onClick={checkout}
                    >
                        Checkout
                    </Button>
                </div>
            )}
        </StorefrontPageLayout>
    );
}
