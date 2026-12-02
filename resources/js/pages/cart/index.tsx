import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CreditCard,
    MapPin,
    Minus,
    Plus,
    Smartphone,
    Store,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Errors, money, Photo } from '@/lib/shop';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type CartItemRow = {
    id: number;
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
    shippingDefaults?: {
        address: string;
        city: string;
        phone: string;
    };
};

const steps = ['Delivery', 'Payment', 'Review'] as const;

/**
 * Methods offered on Flutterwave's payment page. The choice tells the shopper
 * what to pick there; the server does not receive it.
 */
const methods = [
    {
        id: 'mtn',
        label: 'MTN Mobile Money',
        hint: 'Choose “Mobile Money” then MTN on the next page.',
        icon: Smartphone,
    },
    {
        id: 'airtel',
        label: 'Airtel Money',
        hint: 'Choose “Mobile Money” then Airtel on the next page.',
        icon: Smartphone,
    },
    {
        id: 'card',
        label: 'Visa or Mastercard',
        hint: 'Choose “Card” on the next page.',
        icon: CreditCard,
    },
] as const;

type MethodId = (typeof methods)[number]['id'];

/** "0772123456" or "256772123456" becomes "+256 772 123 456". */
function formatUgandaPhone(value: string): string {
    const digits = value.replace(/\D/g, '');
    const local = digits.startsWith('256')
        ? digits.slice(3)
        : digits.startsWith('0')
          ? digits.slice(1)
          : digits;

    if (local.length !== 9) {
        return value.trim();
    }

    return `+256 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/** Items in the order they were added, collected under the shop that ships them. */
function groupByShop(items: CartItemRow[]) {
    const shops = new Map<string, CartItemRow[]>();

    for (const item of items) {
        shops.set(item.sellerName, [
            ...(shops.get(item.sellerName) ?? []),
            item,
        ]);
    }

    return [...shops.entries()].map(([shop, shopItems]) => ({
        shop,
        items: shopItems,
        subtotal: shopItems.reduce((sum, item) => sum + item.lineTotal, 0),
    }));
}

const card = 'rounded-xl border border-line bg-white';
const primaryButton =
    'flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50';
const secondaryButton =
    'flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-page';
const field =
    'mt-1.5 block w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm';

export default function CartIndexPage({ items, shippingDefaults }: Props) {
    const [checkoutId, setCheckoutId] = useState<number | null>(null);
    const [step, setStep] = useState(0);
    const [method, setMethod] = useState<MethodId>('mtn');
    const actionForm = useForm({});
    const savedBrowserCity =
        typeof window !== 'undefined'
            ? (window.localStorage.getItem('shopmate_location') ?? '')
            : '';
    const checkoutForm = useForm({
        shipping_address: shippingDefaults?.address ?? '',
        shipping_city: shippingDefaults?.city || savedBrowserCity,
        shipping_phone: shippingDefaults?.phone ?? '',
    });

    const groups = groupByShop(items);
    const grandTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const checkoutItem = items.find((item) => item.id === checkoutId) ?? null;
    const chosen = methods.find((option) => option.id === method)!;

    // A delivery mistake from the server sends the shopper back to step 1.
    const { errors } = checkoutForm;
    useEffect(() => {
        if (
            errors.shipping_address ||
            errors.shipping_city ||
            errors.shipping_phone
        ) {
            setStep(0);
        }
    }, [errors.shipping_address, errors.shipping_city, errors.shipping_phone]);

    const startCheckout = (item: CartItemRow) => {
        setCheckoutId(item.id);
        setStep(0);
        checkoutForm.clearErrors();
    };

    const updateQuantity = (item: CartItemRow, quantity: number) => {
        if (quantity < 1) return;
        actionForm.transform(() => ({ quantity }));
        actionForm.patch(`/cart/${item.id}`, { preserveScroll: true });
    };

    const removeItem = (id: number) => {
        if (id === checkoutId) setCheckoutId(null);
        actionForm.delete(`/cart/${id}`, { preserveScroll: true });
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (step < steps.length - 1) {
            setStep(step + 1);

            return;
        }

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
            <Head title="Cart — ShopMate" />
            <AccountSidebarLayout breadcrumbLabel="Cart">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-bold text-ink">
                            Cart ({items.length})
                        </h1>
                        <p className="text-sm text-muted-ink">
                            Each shop packs and delivers its own items. Pay for
                            one item at a time.
                        </p>
                    </div>
                    {items.length > 0 && (
                        <p className="text-sm text-muted-ink">
                            Items total{' '}
                            <span className="text-lg font-bold text-ink">
                                {money(grandTotal)}
                            </span>
                        </p>
                    )}
                </div>

                {items.length === 0 ? (
                    <div className={`${card} p-8 text-center`}>
                        <p className="font-semibold text-ink">
                            Your cart is empty.
                        </p>
                        <p className="mt-1 text-sm text-muted-ink">
                            Add products from any shop and they will appear
                            here, grouped by shop.
                        </p>
                        <Link
                            href="/products"
                            className={`${primaryButton} mx-auto mt-4 w-fit`}
                        >
                            Browse products
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <Errors errors={actionForm.errors} />

                        {groups.map((group) => (
                            <section key={group.shop} className={card}>
                                <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
                                    <h2 className="flex min-w-0 items-center gap-2 font-semibold text-ink">
                                        <Store
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0 text-brand"
                                        />
                                        <span className="truncate">
                                            {group.shop}
                                        </span>
                                    </h2>
                                    <span className="shrink-0 text-sm text-muted-ink">
                                        Subtotal{' '}
                                        <span className="font-bold text-ink">
                                            {money(group.subtotal)}
                                        </span>
                                    </span>
                                </header>

                                <ul className="divide-y divide-line">
                                    {group.items.map((item) => (
                                        <li key={item.id} className="p-4">
                                            <CartLine
                                                item={item}
                                                selected={
                                                    item.id === checkoutId
                                                }
                                                busy={actionForm.processing}
                                                onQuantity={(quantity) =>
                                                    updateQuantity(
                                                        item,
                                                        quantity,
                                                    )
                                                }
                                                onRemove={() =>
                                                    removeItem(item.id)
                                                }
                                                onCheckout={() =>
                                                    startCheckout(item)
                                                }
                                            />
                                            {item.id === checkoutId && (
                                                <form
                                                    onSubmit={submit}
                                                    className="mt-4 rounded-lg border border-brand-soft bg-brand-light/40 p-4"
                                                >
                                                    <Stepper step={step} />

                                                    <div className="mt-4">
                                                        {step === 0 && (
                                                            <DeliveryStep
                                                                form={
                                                                    checkoutForm
                                                                }
                                                            />
                                                        )}
                                                        {step === 1 && (
                                                            <PaymentStep
                                                                method={method}
                                                                onChange={
                                                                    setMethod
                                                                }
                                                            />
                                                        )}
                                                        {step === 2 && (
                                                            <ReviewStep
                                                                item={item}
                                                                delivery={
                                                                    checkoutForm.data
                                                                }
                                                                method={
                                                                    chosen.label
                                                                }
                                                                hint={
                                                                    chosen.hint
                                                                }
                                                            />
                                                        )}
                                                    </div>

                                                    <div className="mt-3">
                                                        <Errors
                                                            errors={
                                                                checkoutForm.errors
                                                            }
                                                        />
                                                    </div>

                                                    <div className="mt-4 flex flex-wrap justify-between gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                step === 0
                                                                    ? setCheckoutId(
                                                                          null,
                                                                      )
                                                                    : setStep(
                                                                          step -
                                                                              1,
                                                                      )
                                                            }
                                                            className={
                                                                secondaryButton
                                                            }
                                                        >
                                                            <ArrowLeft
                                                                aria-hidden="true"
                                                                className="h-4 w-4"
                                                            />
                                                            {step === 0
                                                                ? 'Cancel'
                                                                : 'Back'}
                                                        </button>
                                                        <button
                                                            type="submit"
                                                            disabled={
                                                                checkoutForm.processing
                                                            }
                                                            className={`${primaryButton} flex-1 sm:flex-none`}
                                                        >
                                                            {step === 0 &&
                                                                'Continue to payment'}
                                                            {step === 1 &&
                                                                'Review order'}
                                                            {step === 2 &&
                                                                (checkoutForm.processing
                                                                    ? 'Opening secure payment…'
                                                                    : `Pay ${money(item.lineTotal)}`)}
                                                        </button>
                                                    </div>
                                                </form>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                )}
            </AccountSidebarLayout>
        </>
    );
}

function CartLine({
    item,
    selected,
    busy,
    onQuantity,
    onRemove,
    onCheckout,
}: {
    item: CartItemRow;
    selected: boolean;
    busy: boolean;
    onQuantity: (quantity: number) => void;
    onRemove: () => void;
    onCheckout: () => void;
}) {
    const stepper =
        'flex h-11 w-11 items-center justify-center text-ink hover:bg-page disabled:opacity-40';

    return (
        <div className="flex gap-3">
            <Link href={`/product/${item.productId}`} className="shrink-0">
                <Photo
                    src={item.image}
                    alt={item.productName}
                    className="h-20 w-20 rounded-lg bg-page"
                />
            </Link>
            <div className="min-w-0 flex-1">
                <Link
                    href={`/product/${item.productId}`}
                    className="line-clamp-2 text-sm font-medium text-ink hover:text-brand"
                >
                    {item.productName}
                </Link>
                {item.variantLabel && (
                    <p className="text-xs text-muted-ink">
                        {item.variantLabel}
                    </p>
                )}
                {item.brokerName && (
                    <p className="text-xs text-muted-ink">
                        Sold by {item.brokerName}
                    </p>
                )}
                {item.unavailable && (
                    <p className="text-xs font-medium text-danger">
                        No longer sold. Please remove it.
                    </p>
                )}
                <p className="mt-1 font-bold text-ink">
                    {money(item.lineTotal)}
                    {item.quantity > 1 && (
                        <span className="ml-1 text-xs font-normal text-muted-ink">
                            ({money(item.unitPrice)} each)
                        </span>
                    )}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <div className="flex items-center rounded-lg border border-line">
                        <button
                            type="button"
                            aria-label={`One fewer ${item.productName}`}
                            disabled={busy || item.quantity <= 1}
                            onClick={() => onQuantity(item.quantity - 1)}
                            className={stepper}
                        >
                            <Minus aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <span
                            aria-live="polite"
                            className="min-w-8 text-center text-sm font-semibold"
                        >
                            {item.quantity}
                        </span>
                        <button
                            type="button"
                            aria-label={`One more ${item.productName}`}
                            disabled={busy}
                            onClick={() => onQuantity(item.quantity + 1)}
                            className={stepper}
                        >
                            <Plus aria-hidden="true" className="h-4 w-4" />
                        </button>
                    </div>
                    <button
                        type="button"
                        aria-label={`Remove ${item.productName}`}
                        onClick={onRemove}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-ink hover:bg-page hover:text-danger"
                    >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                    </button>
                    {!selected && !item.unavailable && (
                        <button
                            type="button"
                            onClick={onCheckout}
                            className={`${primaryButton} ml-auto`}
                        >
                            Checkout
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function Stepper({ step }: { step: number }) {
    return (
        <ol className="flex items-center gap-2 text-xs font-medium sm:text-sm">
            {steps.map((name, index) => {
                const done = index < step;
                const current = index === step;

                return (
                    <li
                        key={name}
                        aria-current={current ? 'step' : undefined}
                        className="flex flex-1 items-center gap-2"
                    >
                        <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                                done || current
                                    ? 'bg-brand text-white'
                                    : 'bg-white text-muted-ink ring-1 ring-line'
                            }`}
                        >
                            {done ? (
                                <Check
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                            ) : (
                                index + 1
                            )}
                        </span>
                        <span
                            className={current ? 'text-ink' : 'text-muted-ink'}
                        >
                            {name}
                        </span>
                        {index < steps.length - 1 && (
                            <span className="h-px flex-1 bg-line" />
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

type Delivery = {
    shipping_address: string;
    shipping_city: string;
    shipping_phone: string;
};

function DeliveryStep({
    form,
}: {
    form: {
        data: Delivery;
        setData: (key: keyof Delivery, value: string) => void;
    };
}) {
    return (
        <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-ink sm:col-span-2">
                Delivery address
                <input
                    required
                    autoComplete="street-address"
                    placeholder="Plot 14, Kyanja Road"
                    value={form.data.shipping_address}
                    onChange={(e) =>
                        form.setData('shipping_address', e.target.value)
                    }
                    className={field}
                />
            </label>
            <label className="block text-sm font-medium text-ink">
                Town or city
                <input
                    required
                    autoComplete="address-level2"
                    placeholder="Kampala"
                    value={form.data.shipping_city}
                    onChange={(e) =>
                        form.setData('shipping_city', e.target.value)
                    }
                    className={field}
                />
            </label>
            <label className="block text-sm font-medium text-ink">
                Phone for delivery
                <input
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+256 700 123 456"
                    value={form.data.shipping_phone}
                    onChange={(e) =>
                        form.setData('shipping_phone', e.target.value)
                    }
                    onBlur={(e) =>
                        form.setData(
                            'shipping_phone',
                            formatUgandaPhone(e.target.value),
                        )
                    }
                    className={field}
                />
            </label>
        </div>
    );
}

function PaymentStep({
    method,
    onChange,
}: {
    method: MethodId;
    onChange: (method: MethodId) => void;
}) {
    return (
        <fieldset>
            <legend className="text-sm font-medium text-ink">
                How will you pay?
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {methods.map(({ id, label, icon: Icon }) => (
                    <label
                        key={id}
                        className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border bg-white px-3 text-sm font-medium text-ink ${
                            method === id
                                ? 'border-brand ring-1 ring-brand'
                                : 'border-line hover:border-brand'
                        }`}
                    >
                        <input
                            type="radio"
                            name="method"
                            value={id}
                            checked={method === id}
                            onChange={() => onChange(id)}
                            className="sr-only"
                        />
                        <Icon
                            aria-hidden="true"
                            className="h-5 w-5 shrink-0 text-brand"
                        />
                        {label}
                    </label>
                ))}
            </div>
            <p className="mt-2 text-xs text-muted-ink">
                You pay on Flutterwave’s secure page. ShopMate never sees your
                PIN or card number.
            </p>
        </fieldset>
    );
}

function ReviewStep({
    item,
    delivery,
    method,
    hint,
}: {
    item: CartItemRow;
    delivery: Delivery;
    method: string;
    hint: string;
}) {
    return (
        <dl className="divide-y divide-line rounded-lg border border-line bg-white text-sm">
            <Row label="Item">
                {item.productName}
                {item.variantLabel && ` (${item.variantLabel})`} ×{' '}
                {item.quantity}
            </Row>
            <Row label="Deliver to">
                <span className="flex items-start gap-1">
                    <MapPin
                        aria-hidden="true"
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-ink"
                    />
                    <span>
                        {delivery.shipping_address}, {delivery.shipping_city}
                        <span className="block text-muted-ink">
                            {delivery.shipping_phone}
                        </span>
                    </span>
                </span>
            </Row>
            <Row label="Payment">
                {method}
                <span className="block text-xs text-muted-ink">{hint}</span>
            </Row>
            <Row label="Delivery">
                <span className="text-muted-ink">
                    Arranged by {item.sellerName}. Not charged here.
                </span>
            </Row>
            <Row label="Total">
                <span className="text-base font-bold">
                    {money(item.lineTotal)}
                </span>
            </Row>
        </dl>
    );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="grid grid-cols-[6rem_1fr] gap-2 px-3 py-2.5">
            <dt className="text-muted-ink">{label}</dt>
            <dd className="min-w-0 text-ink">{children}</dd>
        </div>
    );
}
