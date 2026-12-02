import { Link, router, useForm, usePage } from '@inertiajs/react';
import { LoaderCircle, LockKeyhole, ShoppingBag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    CartProductImage,
    CartQuantity,
    EmptyCart,
} from '@/components/cart/cart-visuals';
import { Button } from '@/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    closeMiniCart,
    focusCartTrigger,
    useMiniCart,
} from '@/hooks/use-mini-cart';
import { useIsMobile } from '@/hooks/use-mobile';
import { Errors, money } from '@/lib/shop';
import { readStorefrontPage } from '@/lib/storefront-page-data';
import type { CartItemRow, CartPageData } from '@/types/cart';

export default function MiniCart() {
    const open = useMiniCart();
    const mobile = useIsMobile();
    const page = usePage();
    const [items, setItems] = useState<CartItemRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const requestId = useRef(0);
    const form = useForm({});
    const load = useCallback(async () => {
        const id = ++requestId.current;
        setLoading(true);
        setError(false);
        try {
            const data = await readStorefrontPage<CartPageData>(
                '/cart',
                page.version,
            );
            if (id === requestId.current) setItems(data.items);
        } catch {
            if (id === requestId.current) setError(true);
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [page.version]);
    useEffect(() => {
        if (open) void load();
        return () => {
            requestId.current++;
        };
    }, [open, load]);
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const update = (item: CartItemRow, quantity: number) => {
        form.transform(() => ({ quantity }));
        form.patch(`/cart/${encodeURIComponent(item.id)}`, {
            preserveScroll: true,
            onSuccess: () => {
                void load();
            },
        });
    };
    const remove = (item: CartItemRow) =>
        form.delete(`/cart/${encodeURIComponent(item.id)}`, {
            preserveScroll: true,
            onSuccess: () => {
                void load();
            },
        });

    return (
        <Sheet
            open={open}
            onOpenChange={(next) => {
                if (!next) closeMiniCart();
            }}
        >
            <SheetContent
                id="mini-cart"
                side={mobile ? 'bottom' : 'right'}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    focusCartTrigger();
                }}
                className={
                    mobile
                        ? 'max-h-[92dvh] min-h-[50dvh] w-full gap-0 rounded-t-2xl bg-white [&>button]:top-3 [&>button]:right-3 [&>button]:flex [&>button]:size-11 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-lg'
                        : 'h-dvh w-full gap-0 bg-white sm:max-w-[460px] [&>button]:top-3 [&>button]:right-3 [&>button]:flex [&>button]:size-11 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-lg'
                }
            >
                <SheetHeader className="shrink-0 border-b border-line px-5 py-6 pr-16">
                    <SheetTitle className="flex items-center gap-2 text-xl font-semibold">
                        <ShoppingBag className="size-5" />
                        Your cart
                        {!loading && !error && (
                            <span className="text-sm font-normal text-muted-ink">
                                ({count})
                            </span>
                        )}
                    </SheetTitle>
                    <SheetDescription>
                        Good finds, all in one place.
                    </SheetDescription>
                    {loading && items.length > 0 && (
                        <p role="status" className="sr-only">
                            Updating your cart…
                        </p>
                    )}
                </SheetHeader>
                <div
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5"
                    aria-busy={loading}
                >
                    <Errors errors={form.errors} />
                    {loading && items.length === 0 ? (
                        <div
                            role="status"
                            className="flex items-center justify-center gap-2 py-16 text-sm text-muted-ink"
                        >
                            <LoaderCircle className="size-5 animate-spin" />
                            Updating your cart…
                        </div>
                    ) : error ? (
                        <div role="alert" className="py-12 text-center">
                            <p className="text-sm text-muted-ink">
                                We couldn’t load your cart.
                            </p>
                            <Button
                                variant="outline"
                                className="mt-4 h-11"
                                onClick={() => {
                                    void load();
                                }}
                            >
                                Try again
                            </Button>
                            <Button
                                asChild
                                variant="link"
                                className="mt-4 h-11"
                            >
                                <Link href="/cart" onClick={closeMiniCart}>
                                    View cart
                                </Link>
                            </Button>
                        </div>
                    ) : items.length === 0 ? (
                        <EmptyCart compact onBrowse={closeMiniCart} />
                    ) : (
                        <ul className="divide-y divide-line">
                            {items.map((item) => (
                                <li key={item.id} className="flex gap-3 py-5">
                                    <Link
                                        href={`/product/${item.productId}`}
                                        onClick={closeMiniCart}
                                        className="self-start"
                                    >
                                        <CartProductImage
                                            src={item.image}
                                            name={item.productName}
                                            className="size-20"
                                        />
                                    </Link>
                                    <div className="min-w-0 flex-1">
                                        <Link
                                            href={`/product/${item.productId}`}
                                            onClick={closeMiniCart}
                                            className="line-clamp-2 text-sm leading-5 font-semibold text-ink"
                                        >
                                            {item.productName}
                                        </Link>
                                        <p className="mt-1 text-xs text-muted-ink">
                                            {item.variantLabel ??
                                                item.brokerName ??
                                                item.sellerName}
                                        </p>
                                        {item.unavailable && (
                                            <p className="mt-1 text-xs text-red-600">
                                                No longer available
                                            </p>
                                        )}
                                        <p className="mt-2 text-sm font-semibold text-ink">
                                            {money(item.lineTotal)}
                                        </p>
                                        <div className="mt-3 flex items-center justify-between gap-2">
                                            <CartQuantity
                                                name={item.productName}
                                                quantity={item.quantity}
                                                disabled={
                                                    form.processing ||
                                                    loading ||
                                                    item.unavailable
                                                }
                                                onChange={(quantity) =>
                                                    update(item, quantity)
                                                }
                                            />
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-11 text-muted-ink hover:text-red-600"
                                                aria-label={`Remove ${item.productName} from cart`}
                                                disabled={
                                                    form.processing || loading
                                                }
                                                onClick={() => remove(item)}
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                {!error && items.length > 0 && (
                    <SheetFooter className="shrink-0 gap-4 border-t border-line bg-slate-50/70 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                        <div className="flex justify-between text-base font-semibold">
                            <span>Subtotal</span>
                            <span>{money(subtotal)}</span>
                        </div>
                        <p className="-mt-2 text-xs text-muted-ink">
                            Delivery calculated at checkout.
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <Button
                                asChild
                                variant="outline"
                                className="h-12 rounded-xl bg-white"
                            >
                                <Link href="/cart" onClick={closeMiniCart}>
                                    View cart
                                </Link>
                            </Button>
                            <Button
                                className="h-12 rounded-xl"
                                disabled={
                                    form.processing ||
                                    loading ||
                                    items.every((item) => item.unavailable)
                                }
                                onClick={() => {
                                    closeMiniCart();
                                    router.visit('/cart/checkout');
                                }}
                            >
                                Checkout
                            </Button>
                        </div>
                        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-ink">
                            <LockKeyhole className="size-3.5" />
                            Secure payment with Flutterwave
                        </p>
                    </SheetFooter>
                )}
            </SheetContent>
        </Sheet>
    );
}
