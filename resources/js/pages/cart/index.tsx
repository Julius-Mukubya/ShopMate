import { Head, Link, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import CartDiscovery from '@/components/cart/cart-discovery';
import {
    CartProductImage,
    CartQuantity,
    EmptyCart,
} from '@/components/cart/cart-visuals';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Button } from '@/components/ui/button';
import { Errors, money } from '@/lib/shop';
import type { CartItemRow, CartPageData } from '@/types/cart';

export default function CartIndexPage({ items, notice }: CartPageData) {
    const { user } = useAccount();
    const actionForm = useForm({});
    const busy = actionForm.processing;

    // What can be bought now. Unavailable lines are shown but never counted.
    const buyable = items.filter((item) => !item.unavailable);
    const subtotal = buyable.reduce((sum, item) => sum + item.lineTotal, 0);
    const count = buyable.reduce((sum, item) => sum + item.quantity, 0);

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

    return (
        <StorefrontPageLayout flow={{ title: 'Cart', backHref: '/products' }}>
            <Head title="Cart — Aire" />
            {items.length > 0 && (
                <div
                    className="sticky top-12 z-30 border-b border-line bg-white/95 backdrop-blur"
                    aria-live="polite"
                >
                    <div className="mx-auto flex h-10 max-w-2xl items-center justify-between px-3 text-sm">
                        <span className="text-muted-ink">
                            Subtotal ({count} {count === 1 ? 'item' : 'items'})
                        </span>
                        <span
                            className="font-semibold text-ink tabular-nums"
                            data-testid="cart-subtotal"
                        >
                            {money(subtotal)}
                        </span>
                    </div>
                </div>
            )}
            <div className="min-h-[50vh] bg-slate-50/70">
                <div className="mx-auto max-w-2xl px-3 py-3">
                    {notice && (
                        <p
                            role="status"
                            className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
                        >
                            {notice}
                        </p>
                    )}
                    {items.length === 0 ? (
                        <EmptyCart />
                    ) : (
                        <>
                            <Errors errors={actionForm.errors} />
                            <ul className="space-y-2">
                                {items.map((item) => (
                                    <li
                                        key={item.id}
                                        className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 rounded-xl border border-line bg-white p-2.5"
                                    >
                                        <Link
                                            href={
                                                item.requestId
                                                    ? `/requests/${item.requestId}`
                                                    : `/product/${item.productId}`
                                            }
                                            className="self-start"
                                        >
                                            <CartProductImage
                                                src={item.image}
                                                name={item.productName}
                                                className="size-16 rounded-lg"
                                            />
                                        </Link>
                                        <div className="min-w-0">
                                            <Link
                                                href={
                                                    item.requestId
                                                        ? `/requests/${item.requestId}`
                                                        : `/product/${item.productId}`
                                                }
                                                className="line-clamp-2 text-sm leading-5 font-medium text-ink"
                                            >
                                                {item.productName}
                                            </Link>
                                            {(item.variantLabel ||
                                                item.description) && (
                                                <p className="mt-0.5 line-clamp-1 text-xs text-muted-ink">
                                                    {item.variantLabel ??
                                                        item.description}
                                                </p>
                                            )}
                                            {item.requestOfferId && (
                                                <p className="mt-0.5 text-xs font-medium text-primary">
                                                    From your request · price
                                                    and quantity are agreed
                                                </p>
                                            )}
                                            {item.unavailable ? (
                                                <p className="mt-1 text-xs font-medium text-red-600">
                                                    {item.problem ??
                                                        'No longer available.'}{' '}
                                                    Remove it to continue.
                                                </p>
                                            ) : (
                                                <p className="mt-1 text-sm font-semibold text-ink tabular-nums">
                                                    {money(item.unitPrice)}
                                                </p>
                                            )}
                                            <div className="mt-2 flex items-center justify-between">
                                                <CartQuantity
                                                    compact
                                                    name={item.productName}
                                                    quantity={item.quantity}
                                                    disabled={
                                                        busy ||
                                                        item.unavailable ||
                                                        !!item.requestOfferId
                                                    }
                                                    onChange={(quantity) =>
                                                        updateQuantity(
                                                            item,
                                                            quantity,
                                                        )
                                                    }
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-9 text-muted-ink hover:text-red-600"
                                                    aria-label={`Remove ${item.productName} from cart`}
                                                    disabled={busy}
                                                    onClick={() => remove(item)}
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            <Button
                                className="mt-4 h-12 w-full rounded-xl text-base font-semibold"
                                disabled={busy || buyable.length === 0}
                                onClick={() =>
                                    router.visit(
                                        user ? '/checkout' : '/cart/checkout',
                                    )
                                }
                            >
                                Checkout ({money(subtotal)})
                            </Button>
                            {!user && (
                                <p className="mt-2 text-center text-xs text-muted-ink">
                                    You’ll sign in when you check out.
                                </p>
                            )}
                            <CartDiscovery
                                cartProductIds={items.map(
                                    (item) => item.productId,
                                )}
                            />
                        </>
                    )}
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
