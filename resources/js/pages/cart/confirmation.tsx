import { Head, Link } from '@inertiajs/react';
import { useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Button } from '@/components/ui/button';
import { money } from '@/lib/shop';
import type { ConfirmationPageData } from '@/types/cart';

/** Shown once, right after an order is placed. */
export default function ConfirmationPage({
    cashOnDelivery,
    paid,
    total,
    deliveryTo,
    phone,
    orders,
}: ConfirmationPageData) {
    // The order is placed, so Back must not lead into the checkout that was just finished. One extra history entry
    // catches the first Back, and it takes the shopper to where shopping starts instead.
    useEffect(() => {
        window.history.pushState(null, '', window.location.href);
        const leave = () => window.location.replace('/');
        window.addEventListener('popstate', leave);

        return () => window.removeEventListener('popstate', leave);
    }, []);

    return (
        <StorefrontPageLayout flow={{ title: 'Order placed', backHref: '/' }}>
            <Head title="Order placed — Aire" />
            <div className="min-h-[60vh] bg-slate-50/70 pb-10">
                <div className="mx-auto max-w-2xl space-y-3 px-3 py-4">
                    <div className="rounded-xl border border-line bg-white p-5 text-center">
                        <CheckCircle2
                            className="mx-auto size-12 text-green-600"
                            aria-hidden="true"
                        />
                        <h2 className="mt-2 text-lg font-semibold text-ink">
                            Thank you, your order is confirmed
                        </h2>
                        {cashOnDelivery ? (
                            <>
                                <p className="mt-3 text-xs text-muted-ink">
                                    Amount to pay on delivery
                                </p>
                                <p
                                    className="text-3xl font-bold tracking-tight text-ink tabular-nums"
                                    data-testid="amount-on-delivery"
                                >
                                    {money(total)}
                                </p>
                                <p className="mt-1 text-sm text-muted-ink">
                                    Pay in cash when your order arrives. Nothing
                                    has been charged.
                                </p>
                            </>
                        ) : (
                            <p className="mt-2 text-sm text-muted-ink">
                                {paid
                                    ? `Payment of ${money(total)} received.`
                                    : 'We are confirming your payment.'}
                            </p>
                        )}
                    </div>

                    <section className="rounded-xl border border-line bg-white p-3">
                        <h2 className="mb-2 text-sm font-semibold text-ink">
                            Your {orders.length === 1 ? 'order' : 'orders'}
                        </h2>
                        <ul className="divide-y divide-line">
                            {orders.map((order) => (
                                <li key={order.id} className="py-2.5 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <span className="font-medium text-ink">
                                            {order.number}
                                        </span>
                                        <span className="shrink-0 tabular-nums">
                                            {money(order.amount)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-ink">
                                        {order.product}
                                        {order.variant &&
                                            ` · ${order.variant}`}{' '}
                                        × {order.quantity}
                                    </p>
                                    <p className="text-xs text-muted-ink">
                                        Delivered by {order.deliveredBy}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="rounded-xl border border-line bg-white p-3 text-sm">
                        <h2 className="mb-1 text-sm font-semibold text-ink">
                            Delivery
                        </h2>
                        <p className="text-muted-ink">{deliveryTo}</p>
                        <p className="text-muted-ink">{phone}</p>
                        <p className="mt-2 text-xs text-muted-ink">
                            The seller will contact you to arrange delivery.
                        </p>
                    </section>

                    <div className="grid grid-cols-2 gap-2">
                        <Button asChild className="h-11 rounded-xl">
                            <Link href="/orders">View my orders</Link>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="h-11 rounded-xl"
                        >
                            <Link href="/products">Keep shopping</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
