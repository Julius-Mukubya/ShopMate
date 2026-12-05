import { useForm } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Errors, money } from '@/lib/shop';
import type { CartItemRow, CartPageData } from '@/types/cart';

export default function CartCheckoutForm({
    items,
    shippingDefaults,
    onCancel,
}: {
    items: CartItemRow[];
    shippingDefaults: CartPageData['shippingDefaults'];
    onCancel: () => void;
}) {
    const [selectedId, setSelectedId] = useState(
        String(items.find((item) => !item.unavailable)?.id ?? ''),
    );
    const selected =
        items.find(
            (item) => String(item.id) === selectedId && !item.unavailable,
        ) ?? items.find((item) => !item.unavailable);
    const savedCity =
        typeof window === 'undefined'
            ? ''
            : (window.localStorage.getItem('shopmate_location') ?? '');
    const form = useForm({
        shipping_address: shippingDefaults?.address ?? '',
        shipping_city: shippingDefaults?.city || savedCity,
        shipping_phone: shippingDefaults?.phone ?? '',
    });
    // One key per checkout. Sending it twice (double tap, retry) gives the same order.
    const checkoutKey = useRef({ fingerprint: '', key: '' });
    const keyFor = (fingerprint: string) => {
        if (checkoutKey.current.fingerprint !== fingerprint) {
            checkoutKey.current = {
                fingerprint,
                key: crypto.randomUUID().replaceAll('-', ''),
            };
        }

        return checkoutKey.current.key;
    };

    return (
        <section
            id="checkout-details"
            className="scroll-mt-36 rounded-2xl border border-line bg-white p-5 sm:p-6"
        >
            <h2 className="text-lg font-semibold">Checkout & delivery</h2>
            <p className="mt-1 text-sm text-muted-ink">
                Confirm your delivery details before continuing to secure
                payment.
            </p>
            {items.length > 1 && (
                <div className="mt-5 rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-950">
                    Items are currently checked out one at a time. Choose the
                    item below; the others will stay in your cart.
                </div>
            )}
            <form
                className="mt-5 space-y-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!selected) return;
                    form.transform((data) => ({
                        ...data,
                        product_id: selected.productId,
                        broker_listing_id: selected.brokerListingId,
                        product_variant_id: selected.variantId,
                        quantity: selected.quantity,
                        cart_item_id: selected.id,
                        idempotency_key: keyFor(
                            JSON.stringify([
                                selected.id,
                                selected.productId,
                                selected.variantId,
                                selected.quantity,
                                data.shipping_address,
                                data.shipping_city,
                                data.shipping_phone,
                            ]),
                        ),
                    }));
                    form.post('/orders/checkout');
                }}
            >
                {items.length > 1 && (
                    <div className="space-y-2">
                        <label
                            htmlFor="checkout-item"
                            className="text-sm font-medium"
                        >
                            Item to checkout
                        </label>
                        <Select
                            value={selected ? String(selected.id) : ''}
                            onValueChange={setSelectedId}
                        >
                            <SelectTrigger
                                id="checkout-item"
                                aria-label="Item to checkout"
                                className="min-h-12 w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {items
                                    .filter((item) => !item.unavailable)
                                    .map((item) => (
                                        <SelectItem
                                            key={item.id}
                                            value={String(item.id)}
                                        >
                                            {item.productName}
                                            {item.variantLabel
                                                ? ` · ${item.variantLabel}`
                                                : ''}{' '}
                                            · {money(item.lineTotal)}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                {selected && (
                    <div className="flex flex-wrap justify-between gap-2 border-b border-line pb-4 text-sm">
                        <span>
                            {selected.productName} × {selected.quantity}
                        </span>
                        <strong>{money(selected.lineTotal)}</strong>
                    </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    {[
                        [
                            'shipping_address',
                            'Delivery address',
                            'street-address',
                            'text',
                            'Plot, street, apartment or landmark',
                        ],
                        [
                            'shipping_city',
                            'Town or city',
                            'address-level2',
                            'text',
                            'Kampala',
                        ],
                        [
                            'shipping_phone',
                            'Delivery phone number',
                            'tel',
                            'tel',
                            '+256 700 000000',
                        ],
                    ].map(([field, label, autoComplete, type, placeholder]) => (
                        <label
                            key={field}
                            className={
                                field === 'shipping_address'
                                    ? 'space-y-2 text-sm font-medium sm:col-span-2'
                                    : 'space-y-2 text-sm font-medium'
                            }
                        >
                            {label}
                            <Input
                                required
                                type={type}
                                autoComplete={autoComplete}
                                placeholder={placeholder}
                                value={
                                    form.data[field as keyof typeof form.data]
                                }
                                onChange={(event) =>
                                    form.setData(
                                        field as keyof typeof form.data,
                                        event.target.value,
                                    )
                                }
                                className="mt-2 h-12 bg-white"
                            />
                        </label>
                    ))}
                </div>
                <Errors errors={form.errors} />
                <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                    <Button
                        variant="outline"
                        type="button"
                        className="h-12 rounded-xl"
                        onClick={onCancel}
                    >
                        Back to cart
                    </Button>
                    <Button
                        type="submit"
                        disabled={!selected || form.processing}
                        className="h-12 rounded-xl"
                    >
                        {form.processing ? (
                            <Spinner />
                        ) : (
                            <LockKeyhole className="size-4" />
                        )}
                        {form.processing
                            ? 'Preparing payment…'
                            : `Pay ${money(selected?.lineTotal ?? 0)}`}
                    </Button>
                </div>
            </form>
        </section>
    );
}
