import { Head, Link, useForm } from '@inertiajs/react';
import DeliveryPin, {
    type DeliveryPinValue,
} from '@/components/checkout/delivery-pin';
import { LockKeyhole } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Button } from '@/components/ui/button';
import { Errors, inputClass, money } from '@/lib/shop';
import { cn } from '@/lib/utils';
import type { CheckoutPageData } from '@/types/cart';

const NEW_ADDRESS = 'new';

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="rounded-xl border border-line bg-white p-3">
            <h2 className="mb-2 text-sm font-semibold text-ink">{title}</h2>
            {children}
        </section>
    );
}

function Choice({
    selected,
    onSelect,
    disabled = false,
    children,
}: {
    selected: boolean;
    onSelect: () => void;
    disabled?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={disabled}
            disabled={disabled}
            onClick={onSelect}
            className={cn(
                'w-full rounded-lg border p-3 text-left text-sm transition-colors',
                disabled &&
                    'cursor-not-allowed bg-slate-50 text-muted-ink opacity-70',
                selected
                    ? 'border-primary bg-blue-50/60 ring-1 ring-primary'
                    : 'border-line bg-white hover:border-slate-300',
            )}
        >
            {children}
        </button>
    );
}

type AddressField = 'shipping_address' | 'shipping_city' | 'shipping_phone';

export default function CheckoutPage({
    lines,
    subtotal,
    blocked,
    deliveryOptions,
    paymentMethods,
    addresses,
    defaults,
    lastDelivery,
}: CheckoutPageData) {
    const first = addresses.find((a) => a.isDefault) ?? addresses[0];
    const form = useForm({
        delivery_option: deliveryOptions[0]?.key ?? '',
        // Cash on delivery is first and chosen for you; the others are shown but off.
        payment_method: paymentMethods.find((m) => m.enabled)?.key ?? '',
        address_choice: first ? String(first.id) : NEW_ADDRESS,
        shipping_address: first
            ? first.address
            : defaults.address || lastDelivery?.address || '',
        shipping_city: first
            ? first.city
            : defaults.city || lastDelivery?.city || '',
        shipping_phone: first ? first.phone : defaults.phone,
        save_address: false,
        // Where this order goes starts empty every time: a position or directions from an earlier order are never reused.
        delivery_location_source: '',
        delivery_latitude: '',
        delivery_longitude: '',
        delivery_accuracy: '',
        delivery_confirmed: false,
        delivery_note: '',
        idempotency_key: '',
    });

    // A promo code is checked by the server, which works the discount out again when the order is placed.
    const [codeText, setCodeText] = useState('');
    const [coupon, setCoupon] = useState<{
        code: string;
        discount: number;
    } | null>(null);
    const [couponNote, setCouponNote] = useState<string | null>(null);
    const [checking, setChecking] = useState(false);

    const checkCode = async (code: string, quiet = false) => {
        setChecking(true);

        try {
            const token = decodeURIComponent(
                document.cookie
                    .split('; ')
                    .find((row) => row.startsWith('XSRF-TOKEN='))
                    ?.split('=')[1] ?? '',
            );
            const response = await fetch('/checkout/coupon', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': token,
                },
                body: JSON.stringify({
                    code,
                    payment_method: form.data.payment_method,
                }),
            });
            const body = (await response.json()) as {
                ok?: boolean;
                code?: string | null;
                discount?: string;
                message?: string | null;
            };

            if (body.ok && body.code) {
                setCoupon({
                    code: body.code,
                    discount: Number(body.discount ?? 0),
                });
                setCouponNote(null);
                setCodeText('');
            } else {
                setCoupon(null);
                setCouponNote(
                    quiet
                        ? 'Your code no longer applies to this payment method.'
                        : (body.message ?? 'This code can’t be used.'),
                );
            }
        } catch {
            setCouponNote('We could not check the code. Try again.');
        } finally {
            setChecking(false);
        }
    };

    // The discount depends on how you pay, so a code that is on is checked again when the method changes.
    useEffect(() => {
        if (coupon) {
            void checkCode(coupon.code, true);
        }
        // Only when the payment method changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.data.payment_method]);

    const option = deliveryOptions.find(
        (o) => o.key === form.data.delivery_option,
    );
    const delivery = Number(option?.cost ?? 0);
    // Shown from the server's own figures; the server works the amount out again when you pay.
    const discount = coupon?.discount ?? 0;
    const total = Number(subtotal) + delivery - discount;
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const method = paymentMethods.find(
        (m) => m.key === form.data.payment_method,
    );
    const cash = method?.key === 'cod';

    // One key per checkout: sending it twice (double tap, retry) gives the same payment.
    const key = useRef({ fingerprint: '', value: '' });
    const fingerprint = useMemo(
        () =>
            JSON.stringify([
                lines.map((l) => [l.id, l.quantity, l.lineTotal]),
                form.data.delivery_option,
                form.data.shipping_address,
                form.data.shipping_city,
                form.data.shipping_phone,
                coupon?.code ?? '',
            ]),
        [
            lines,
            form.data.delivery_option,
            form.data.shipping_address,
            form.data.shipping_city,
            form.data.shipping_phone,
            coupon?.code,
        ],
    );

    function chooseAddress(choice: string) {
        const saved = addresses.find((a) => String(a.id) === choice);

        form.setData((data) =>
            saved
                ? {
                      ...data,
                      address_choice: choice,
                      shipping_address: saved.address,
                      shipping_city: saved.city,
                      shipping_phone: saved.phone,
                      save_address: false,
                  }
                : {
                      ...data,
                      address_choice: NEW_ADDRESS,
                      shipping_address: '',
                      shipping_city: '',
                      shipping_phone: defaults.phone,
                  },
        );
    }

    const canPay =
        !blocked &&
        method?.enabled === true &&
        deliveryOptions.length > 0 &&
        !form.processing;

    function pay(event: FormEvent) {
        event.preventDefault();

        if (!canPay) return;

        if (key.current.fingerprint !== fingerprint) {
            key.current = {
                fingerprint,
                value: crypto.randomUUID().replaceAll('-', ''),
            };
        }

        const idempotencyKey = key.current.value;

        form.transform((data) => ({
            delivery_option: data.delivery_option,
            payment_method: data.payment_method,
            shipping_address:
                data.delivery_location_source === 'gps' &&
                data.delivery_confirmed
                    ? ''
                    : data.shipping_address,
            shipping_city:
                data.delivery_location_source === 'gps' &&
                data.delivery_confirmed
                    ? ''
                    : data.shipping_city,
            shipping_phone: data.shipping_phone,
            save_address: data.save_address,
            coupon_code: coupon?.code ?? '',
            // A pinned position counts only once confirmed, and typed directions only if there are some.
            delivery_location_source:
                (data.delivery_location_source === 'gps' &&
                    data.delivery_confirmed) ||
                (data.delivery_location_source === 'manual' &&
                    data.delivery_note.trim() !== '')
                    ? data.delivery_location_source
                    : '',
            delivery_latitude: data.delivery_latitude,
            delivery_longitude: data.delivery_longitude,
            delivery_accuracy: data.delivery_accuracy,
            delivery_confirmed: data.delivery_confirmed,
            delivery_note: data.delivery_note,
            idempotency_key: idempotencyKey,
        }));
        form.post('/checkout');
    }

    const error = (name: AddressField) =>
        form.errors[name] && (
            <p className="mt-1 text-xs text-red-600">{form.errors[name]}</p>
        );

    // A confirmed position or written directions are enough, so the typed address and town become optional.
    const located =
        (form.data.delivery_location_source === 'gps' &&
            form.data.delivery_confirmed) ||
        (form.data.delivery_location_source === 'manual' &&
            form.data.delivery_note.trim() !== '');
    // The device's position, read just now, is this order's destination: no saved address is shown or sent.
    const pinned =
        form.data.delivery_location_source === 'gps' &&
        form.data.delivery_confirmed;
    const input = (name: AddressField, label: string, extra?: object) => (
        <div>
            <label htmlFor={name} className="mb-1 block text-xs font-medium">
                {label}
                {located && name !== 'shipping_phone' && (
                    <span className="font-normal text-muted-ink">
                        {' '}
                        (optional)
                    </span>
                )}
            </label>
            <input
                id={name}
                className={inputClass}
                value={form.data[name]}
                onChange={(e) => form.setData(name, e.target.value)}
                {...extra}
            />
            {error(name)}
        </div>
    );

    return (
        <StorefrontPageLayout flow={{ title: 'Checkout', backHref: '/cart' }}>
            <Head title="Checkout — Aire" />
            <form onSubmit={pay} className="min-h-[60vh] bg-slate-50/70 pb-32">
                <div className="mx-auto max-w-2xl space-y-3 px-3 py-3">
                    <div className="rounded-xl bg-primary p-4 text-white">
                        <p className="text-xs text-blue-100">
                            {cash
                                ? 'Amount payable on delivery'
                                : 'Amount payable'}
                        </p>
                        <p
                            className="text-3xl font-bold tracking-tight tabular-nums"
                            data-testid="amount-payable"
                        >
                            {money(total)}
                        </p>
                        <p className="mt-1 text-xs text-blue-100">
                            {count} {count === 1 ? 'item' : 'items'} · products{' '}
                            {money(subtotal)}
                        </p>
                    </div>

                    {blocked && (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                        >
                            <p className="font-medium">
                                Something in your cart can’t be bought right
                                now.
                            </p>
                            <ul className="mt-1 list-disc pl-4 text-xs">
                                {lines
                                    .filter((line) => line.problem)
                                    .map((line) => (
                                        <li key={line.id}>
                                            {line.name}: {line.problem}
                                        </li>
                                    ))}
                            </ul>
                            <Link
                                href="/cart"
                                className="mt-2 inline-block text-xs font-semibold underline"
                            >
                                Back to cart
                            </Link>
                        </div>
                    )}

                    <Section title="Delivery">
                        <div
                            role="radiogroup"
                            aria-label="Delivery options"
                            className="space-y-2"
                        >
                            {deliveryOptions.map((o) => (
                                <Choice
                                    key={o.key}
                                    selected={
                                        form.data.delivery_option === o.key
                                    }
                                    onSelect={() =>
                                        form.setData('delivery_option', o.key)
                                    }
                                >
                                    <span className="flex justify-between gap-3">
                                        <span className="font-medium">
                                            {o.label}
                                        </span>
                                        <span className="shrink-0 text-muted-ink">
                                            {Number(o.cost) === 0
                                                ? 'No charge'
                                                : money(o.cost)}
                                        </span>
                                    </span>
                                    <span className="mt-1 block text-xs text-muted-ink">
                                        {o.detail}
                                    </span>
                                    {o.notes.map((note) => (
                                        <span
                                            key={note}
                                            className="mt-1 block text-xs text-muted-ink"
                                        >
                                            {note}
                                        </span>
                                    ))}
                                </Choice>
                            ))}
                        </div>

                        <h3 className="mt-4 mb-2 text-xs font-semibold text-muted-ink uppercase">
                            Deliver to
                        </h3>
                        <div
                            role="radiogroup"
                            aria-label="Delivery address"
                            className={cn('space-y-2', pinned && 'hidden')}
                        >
                            {addresses.map((a) => (
                                <Choice
                                    key={a.id}
                                    selected={
                                        form.data.address_choice ===
                                        String(a.id)
                                    }
                                    onSelect={() => chooseAddress(String(a.id))}
                                >
                                    <span className="font-medium">
                                        {a.label ?? a.name ?? 'Address'}
                                    </span>
                                    <span className="block text-xs text-muted-ink">
                                        {a.address}, {a.city} · {a.phone}
                                    </span>
                                </Choice>
                            ))}
                            {addresses.length > 0 && (
                                <Choice
                                    selected={
                                        form.data.address_choice === NEW_ADDRESS
                                    }
                                    onSelect={() => chooseAddress(NEW_ADDRESS)}
                                >
                                    <span className="font-medium">
                                        Use a different address
                                    </span>
                                </Choice>
                            )}
                        </div>

                        <DeliveryPin
                            value={{
                                source: form.data
                                    .delivery_location_source as DeliveryPinValue['source'],
                                latitude: form.data.delivery_latitude,
                                longitude: form.data.delivery_longitude,
                                accuracy: form.data.delivery_accuracy,
                                confirmed: form.data.delivery_confirmed,
                                note: form.data.delivery_note,
                            }}
                            onChange={(next) => {
                                const wasPinned =
                                    form.data.delivery_location_source ===
                                    'gps';

                                form.setData((data) => ({
                                    ...data,
                                    delivery_location_source: next.source,
                                    delivery_latitude: next.latitude,
                                    delivery_longitude: next.longitude,
                                    delivery_accuracy: next.accuracy,
                                    delivery_confirmed: next.confirmed,
                                    delivery_note: next.note,
                                    // Using the current location clears the saved address from the boxes: only a landmark is asked.
                                    ...(next.source === 'gps'
                                        ? {
                                              address_choice: NEW_ADDRESS,
                                              shipping_address: '',
                                              shipping_city: '',
                                              save_address: wasPinned
                                                  ? data.save_address
                                                  : false,
                                          }
                                        : {}),
                                }));

                                // Leaving the pin brings the usual address back.
                                if (wasPinned && next.source !== 'gps') {
                                    chooseAddress(
                                        first ? String(first.id) : NEW_ADDRESS,
                                    );
                                }
                            }}
                        />

                        {pinned && (
                            <div className="mt-3 space-y-3">
                                {input('shipping_phone', 'Phone', {
                                    type: 'tel',
                                    autoComplete: 'tel',
                                })}
                                <label className="flex items-center gap-2 text-xs text-muted-ink">
                                    <input
                                        type="checkbox"
                                        checked={form.data.save_address}
                                        onChange={(e) =>
                                            form.setData(
                                                'save_address',
                                                e.target.checked,
                                            )
                                        }
                                    />
                                    Save this as one of my addresses (needs a
                                    nearby landmark)
                                </label>
                            </div>
                        )}

                        {!pinned &&
                            form.data.address_choice === NEW_ADDRESS && (
                                <div className="mt-3 space-y-3">
                                    {input(
                                        'shipping_address',
                                        'Delivery address',
                                        {
                                            autoComplete: 'street-address',
                                        },
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        {input(
                                            'shipping_city',
                                            'Town or city',
                                            {
                                                autoComplete: 'address-level2',
                                            },
                                        )}
                                        {input('shipping_phone', 'Phone', {
                                            type: 'tel',
                                            autoComplete: 'tel',
                                        })}
                                    </div>
                                    <label className="flex items-center gap-2 text-xs text-muted-ink">
                                        <input
                                            type="checkbox"
                                            checked={form.data.save_address}
                                            onChange={(e) =>
                                                form.setData(
                                                    'save_address',
                                                    e.target.checked,
                                                )
                                            }
                                        />
                                        Save this address to my account
                                    </label>
                                </div>
                            )}
                    </Section>

                    <Section title="Payment">
                        {paymentMethods.length === 0 ? (
                            <p className="text-sm text-muted-ink">
                                Payments are unavailable right now. Please try
                                again later.
                            </p>
                        ) : (
                            <div
                                role="radiogroup"
                                aria-label="Payment methods"
                                className="space-y-2"
                            >
                                {paymentMethods.map((m) => (
                                    <Choice
                                        key={m.key}
                                        disabled={!m.enabled}
                                        selected={
                                            form.data.payment_method === m.key
                                        }
                                        onSelect={() =>
                                            form.setData(
                                                'payment_method',
                                                m.key,
                                            )
                                        }
                                    >
                                        <span className="flex justify-between gap-3">
                                            <span className="font-medium">
                                                {m.label}
                                            </span>
                                            {m.note && (
                                                <span className="shrink-0 text-xs">
                                                    {m.note}
                                                </span>
                                            )}
                                        </span>
                                        {m.detail && (
                                            <span className="block text-xs text-muted-ink">
                                                {m.detail}
                                            </span>
                                        )}
                                    </Choice>
                                ))}
                            </div>
                        )}
                    </Section>

                    <Section title="Promo code">
                        {coupon ? (
                            <div className="flex items-center justify-between gap-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">
                                <span>
                                    <strong>{coupon.code}</strong> applied. You
                                    save {money(coupon.discount)}.
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCoupon(null);
                                        setCouponNote(null);
                                    }}
                                    className="min-h-9 shrink-0 text-xs font-semibold underline"
                                >
                                    Remove
                                </button>
                            </div>
                        ) : (
                            <div>
                                <div className="flex gap-2">
                                    <label
                                        htmlFor="coupon_code"
                                        className="sr-only"
                                    >
                                        Promo code
                                    </label>
                                    <input
                                        id="coupon_code"
                                        className={inputClass}
                                        value={codeText}
                                        maxLength={40}
                                        autoComplete="off"
                                        autoCapitalize="characters"
                                        placeholder="Enter a promo code"
                                        onChange={(e) =>
                                            setCodeText(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();

                                                if (codeText.trim() !== '') {
                                                    void checkCode(
                                                        codeText.trim(),
                                                    );
                                                }
                                            }
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="h-11 shrink-0"
                                        disabled={
                                            checking || codeText.trim() === ''
                                        }
                                        onClick={() =>
                                            void checkCode(codeText.trim())
                                        }
                                    >
                                        {checking ? 'Checking…' : 'Apply'}
                                    </Button>
                                </div>
                                {couponNote && (
                                    <p
                                        role="alert"
                                        className="mt-1.5 text-xs text-red-600"
                                    >
                                        {couponNote}
                                    </p>
                                )}
                            </div>
                        )}
                    </Section>

                    <Section title="Summary">
                        <ul className="mb-3 space-y-1.5 text-sm">
                            {lines.map((line) => (
                                <li
                                    key={line.id}
                                    className="flex justify-between gap-3"
                                >
                                    <span className="min-w-0 truncate text-muted-ink">
                                        {line.name}
                                        {line.variantLabel &&
                                            ` · ${line.variantLabel}`}{' '}
                                        × {line.quantity}
                                    </span>
                                    <span className="shrink-0 tabular-nums">
                                        {money(line.lineTotal)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-muted-ink">
                                    Product subtotal
                                </dt>
                                <dd className="tabular-nums">
                                    {money(subtotal)}
                                </dd>
                            </div>
                            {discount > 0 && (
                                <div className="flex justify-between text-green-700">
                                    <dt>Promo code {coupon?.code}</dt>
                                    <dd className="tabular-nums">
                                        −{money(discount)}
                                    </dd>
                                </div>
                            )}
                            <div className="flex justify-between">
                                <dt className="text-muted-ink">Delivery</dt>
                                <dd className="tabular-nums">
                                    {delivery === 0
                                        ? 'No charge'
                                        : money(delivery)}
                                </dd>
                            </div>
                            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                                <dt>
                                    {cash
                                        ? 'Pay on delivery'
                                        : 'Amount payable'}
                                </dt>
                                <dd className="tabular-nums">{money(total)}</dd>
                            </div>
                        </dl>
                    </Section>

                    {cash && (
                        <p className="rounded-xl bg-blue-50 p-3 text-sm text-ink">
                            You pay <strong>{money(total)}</strong> in cash when
                            your order is delivered. Nothing is charged now.
                        </p>
                    )}

                    <Errors errors={form.errors} />
                </div>

                <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-line bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                    <div className="mx-auto max-w-2xl">
                        <Button
                            type="submit"
                            className="h-12 w-full rounded-xl text-base font-semibold"
                            disabled={!canPay}
                        >
                            {form.processing
                                ? cash
                                    ? 'Placing your order…'
                                    : 'Preparing your payment…'
                                : cash
                                  ? `Place order (${money(total)})`
                                  : `Pay ${money(total)}`}
                        </Button>
                        <p className="mt-1.5 flex items-center justify-center gap-1 text-[11px] text-muted-ink">
                            {cash ? (
                                'No online payment needed. Pay when it arrives.'
                            ) : (
                                <>
                                    <LockKeyhole className="size-3" /> Secure
                                    payment with Flutterwave
                                </>
                            )}
                        </p>
                    </div>
                </div>
            </form>
        </StorefrontPageLayout>
    );
}
