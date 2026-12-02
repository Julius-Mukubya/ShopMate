import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAccount } from '@/components/navigation/account-links';
import { Errors, Photo } from '@/lib/shop';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type CartItemRow = {
    id: number | string;
    productId: number;
    brokerListingId: number | null;
    productName: string;
    sellerName: string;
    brokerName: string | null;
    variantId: number | null;
    variantLabel: string | null;
    image: string | null;
    unavailable: boolean;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
};

type Props = {
    items: CartItemRow[];
    notice?: string | null;
    shippingDefaults?: {
        address: string;
        city: string;
        phone: string;
    };
};

export default function CartIndexPage({
    items,
    shippingDefaults,
    notice,
}: Props) {
    const { user } = useAccount();
    const page = usePage();
    const [checkoutOpen, setCheckoutOpen] = useState(
        Boolean(user) &&
            new URLSearchParams(page.url.split('?')[1]).get('checkout') === '1',
    );
    const [selectedItemId, setSelectedItemId] = useState<
        number | string | null
    >(items[0]?.id ?? null);
    const actionForm = useForm({});
    const savedBrowserCity =
        typeof window !== 'undefined'
            ? (window.localStorage.getItem('shopmate_location') ?? '')
            : '';
    const checkoutForm = useForm({
        product_id: 0,
        broker_listing_id: null as number | null,
        quantity: 1,
        shipping_address: shippingDefaults?.address ?? '',
        shipping_city: shippingDefaults?.city || savedBrowserCity,
        shipping_phone: shippingDefaults?.phone ?? '',
    });

    const grandTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const checkoutItem =
        items.find((item) => item.id === selectedItemId) ?? items[0] ?? null;

    const updateQuantity = (item: CartItemRow, quantity: number) => {
        if (quantity < 1) return;
        actionForm.transform(() => ({ quantity }));
        actionForm.patch(`/cart/${encodeURIComponent(item.id)}`, {
            preserveScroll: true,
        });
    };

    const removeItem = (id: number | string) => {
        actionForm.delete(`/cart/${encodeURIComponent(id)}`, {
            preserveScroll: true,
        });
    };

    const submitCheckout = (event: FormEvent) => {
        event.preventDefault();
        if (!checkoutItem) return;

        checkoutForm.transform((data) => ({
            ...data,
            product_id: checkoutItem.productId,
            broker_listing_id: checkoutItem.brokerListingId,
            product_variant_id: checkoutItem.variantId,
            quantity: checkoutItem.quantity,
            cart_item_id: checkoutItem.id,
        }));
        checkoutForm.post('/orders/checkout');
    };

    return (
        <>
            <Head title="Shopping Cart — ShopMate" />
            <AccountSidebarLayout breadcrumbLabel="Shopping Cart">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">
                            Shopping Cart ({items.length})
                        </h1>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Review your items, enter your shipping address, and
                            proceed to checkout.
                        </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4">
                        <p className="text-base font-bold text-gray-900 sm:text-lg">
                            Total: UGX {grandTotal.toLocaleString()}
                        </p>
                        {items.length > 0 && (
                            <button
                                type="button"
                                onClick={() =>
                                    user
                                        ? setCheckoutOpen((open) => !open)
                                        : router.visit('/cart/checkout')
                                }
                                className="w-full rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 sm:w-auto"
                            >
                                {checkoutOpen
                                    ? 'Hide Checkout'
                                    : 'Proceed to Checkout'}
                            </button>
                        )}
                    </div>
                </div>

                {notice && (
                    <p
                        role="status"
                        className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                    >
                        {notice}
                    </p>
                )}

                {items.length > 0 ? (
                    <div className="space-y-4">
                        <Errors errors={actionForm.errors} />
                        {!user && (
                            <p className="text-sm text-gray-600">
                                Keep shopping freely. You’ll log in when you’re
                                ready to checkout.
                            </p>
                        )}
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                            >
                                <Photo
                                    src={item.image}
                                    alt={item.productName}
                                    className="h-20 w-20 rounded-lg"
                                />
                                <div className="min-w-0 flex-1">
                                    <Link
                                        href={`/product/${item.productId}`}
                                        className="font-semibold text-gray-900 hover:underline"
                                    >
                                        {item.productName}
                                        {item.variantLabel &&
                                            ` (${item.variantLabel})`}
                                    </Link>
                                    {item.unavailable && (
                                        <p className="text-sm font-medium text-red-600">
                                            No longer sold. Please remove it.
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-gray-500">
                                        {item.brokerName
                                            ? `Sold by ${item.brokerName} • Fulfilled by ${item.sellerName}`
                                            : `Sold by ${item.sellerName}`}
                                    </p>
                                    <p className="mt-1 text-sm font-bold text-gray-900">
                                        UGX {item.unitPrice.toLocaleString()}{' '}
                                        each
                                    </p>
                                </div>

                                <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
                                    <div className="flex items-center rounded-lg border border-gray-200">
                                        <button
                                            type="button"
                                            aria-label={`Decrease quantity of ${item.productName}`}
                                            disabled={
                                                actionForm.processing ||
                                                item.quantity <= 1 ||
                                                item.unavailable
                                            }
                                            onClick={() =>
                                                updateQuantity(
                                                    item,
                                                    item.quantity - 1,
                                                )
                                            }
                                            className="px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
                                        >
                                            −
                                        </button>
                                        <span className="px-3 py-1.5 text-sm font-medium">
                                            {item.quantity}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Increase quantity of ${item.productName}`}
                                            disabled={
                                                actionForm.processing ||
                                                item.unavailable
                                            }
                                            onClick={() =>
                                                updateQuantity(
                                                    item,
                                                    item.quantity + 1,
                                                )
                                            }
                                            className="px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
                                        >
                                            +
                                        </button>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900 sm:min-w-28 sm:text-right">
                                        UGX {item.lineTotal.toLocaleString()}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!user) {
                                                    router.visit(
                                                        '/cart/checkout',
                                                    );
                                                    return;
                                                }
                                                setSelectedItemId(item.id);
                                                setCheckoutOpen(true);
                                            }}
                                            className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
                                        >
                                            Checkout Item
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => removeItem(item.id)}
                                            disabled={actionForm.processing}
                                            aria-label="Remove item"
                                            className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 hover:text-red-600"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}

                        {user && checkoutOpen && checkoutItem && (
                            <form
                                onSubmit={submitCheckout}
                                className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900">
                                            Checkout & Shipping Address
                                        </h2>
                                        <p className="text-xs text-gray-500">
                                            Paying for:{' '}
                                            <strong>
                                                {checkoutItem.productName}
                                            </strong>{' '}
                                            (×{checkoutItem.quantity}) — UGX{' '}
                                            {checkoutItem.lineTotal.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
                                        Shipping Address
                                        <input
                                            required
                                            placeholder="e.g., Plot 14 Kyanja Road, Apt 3"
                                            value={
                                                checkoutForm.data
                                                    .shipping_address
                                            }
                                            onChange={(e) =>
                                                checkoutForm.setData(
                                                    'shipping_address',
                                                    e.target.value,
                                                )
                                            }
                                            className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-sm font-medium text-gray-700">
                                        City
                                        <input
                                            required
                                            value={
                                                checkoutForm.data.shipping_city
                                            }
                                            onChange={(e) =>
                                                checkoutForm.setData(
                                                    'shipping_city',
                                                    e.target.value,
                                                )
                                            }
                                            className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-sm font-medium text-gray-700 sm:col-span-2">
                                        Delivery Phone Number
                                        <input
                                            required
                                            placeholder="+256 700 000 000"
                                            value={
                                                checkoutForm.data.shipping_phone
                                            }
                                            onChange={(e) =>
                                                checkoutForm.setData(
                                                    'shipping_phone',
                                                    e.target.value,
                                                )
                                            }
                                            className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                </div>

                                <Errors errors={checkoutForm.errors} />

                                <div className="flex justify-end pt-2">
                                    <button
                                        disabled={checkoutForm.processing}
                                        className="rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                                    >
                                        {checkoutForm.processing
                                            ? 'Redirecting to Flutterwave…'
                                            : `Pay UGX ${checkoutItem.lineTotal.toLocaleString()} with Flutterwave`}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                        <p className="text-sm text-gray-600">
                            Your shopping cart is empty.
                        </p>
                        <Link
                            href="/products"
                            className="mt-4 inline-flex rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                        >
                            Browse Products
                        </Link>
                    </div>
                )}
            </AccountSidebarLayout>
        </>
    );
}
