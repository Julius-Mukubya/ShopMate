import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    buttonClass,
    Errors,
    inputClass,
    label,
    money,
    secondaryButtonClass,
} from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

type Offer = {
    id: number;
    sellerName: string | null;
    offererType: string;
    unitPrice: number;
    deliveryEstimate: string;
    notes: string | null;
    status: string;
    statusLabel: string;
    needsReconfirmation: boolean;
    mine: boolean;
};

type Detail = RequestData & {
    images: { id: number; url: string | null; thumb: string | null }[];
    viewer: 'owner' | 'trader' | 'public';
    isOwner: boolean;
    offers: Offer[];
    acceptsOffers: boolean;
    canOffer: boolean;
    canEdit: boolean;
    canCancel: boolean;
    canRenew: boolean;
};

export default function RequestDetailPage({
    dbRequest,
}: {
    requestId: number;
    dbRequest: Detail;
}) {
    const [shown, setShown] = useState(0);
    const active = dbRequest.offers.find(
        (offer) => offer.mine && offer.status === 'pending',
    );
    const form = useForm({
        unit_price: active ? String(active.unitPrice) : '',
        delivery_estimate: active?.deliveryEstimate ?? '2-3 days',
        notes: active?.notes ?? '',
    });
    const act = (url: string, message?: string) => {
        if (message && !window.confirm(message)) return;

        router.post(url, {}, { preserveScroll: true });
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (active) {
            form.put(`/requests/${dbRequest.id}/offers/${active.id}`, {
                preserveScroll: true,
            });
        } else {
            form.post(`/requests/${dbRequest.id}/offers`, {
                preserveScroll: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    const main = dbRequest.images[shown] ?? dbRequest.images[0];

    return (
        <StorefrontPageLayout>
            <Head title={`${dbRequest.title} — Aire`} />
            <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    {main?.url && (
                        <img
                            src={main.url}
                            alt={dbRequest.title}
                            className="max-h-80 w-full bg-gray-100 object-contain"
                        />
                    )}
                    {dbRequest.images.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto px-4 pt-3">
                            {dbRequest.images.map((image, index) => (
                                <button
                                    key={image.id}
                                    type="button"
                                    onClick={() => setShown(index)}
                                    aria-label={`Photo ${index + 1}`}
                                    className={`shrink-0 rounded-lg border-2 ${index === shown ? 'border-primary' : 'border-transparent'}`}
                                >
                                    {image.thumb && (
                                        <img
                                            src={image.thumb}
                                            alt=""
                                            width={56}
                                            height={56}
                                            className="size-14 rounded-md object-cover"
                                        />
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="p-4">
                        <h1 className="text-xl font-bold text-gray-900">
                            {dbRequest.title}
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            {dbRequest.buyerName} · Quantity{' '}
                            {dbRequest.quantity} · {dbRequest.category}
                            {dbRequest.subcategory &&
                                ` / ${dbRequest.subcategory}`}{' '}
                            · {dbRequest.statusLabel ?? label(dbRequest.status)}
                        </p>
                        {dbRequest.description && (
                            <p className="mt-3 text-sm whitespace-pre-line text-gray-800">
                                {dbRequest.description}
                            </p>
                        )}
                        <p className="mt-3 font-semibold text-primary">
                            Budget per item: {money(dbRequest.budgetMin)} –{' '}
                            {money(dbRequest.budgetMax)}
                        </p>
                        {dbRequest.expiresAt && dbRequest.acceptsOffers && (
                            <p className="mt-1 text-xs text-gray-600">
                                Open until {dbRequest.expiresAt}
                            </p>
                        )}
                        {dbRequest.isOwner && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {dbRequest.canEdit && (
                                    <Link
                                        href={`/requests/${dbRequest.id}/edit`}
                                        className={secondaryButtonClass}
                                    >
                                        Edit request
                                    </Link>
                                )}
                                {dbRequest.canRenew && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            act(
                                                `/requests/${dbRequest.id}/renew`,
                                            )
                                        }
                                        className={buttonClass}
                                    >
                                        Renew request
                                    </button>
                                )}
                                {dbRequest.canCancel && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            act(
                                                `/requests/${dbRequest.id}/cancel`,
                                                'Cancel this request? Traders who answered will be told.',
                                            )
                                        }
                                        className={secondaryButtonClass}
                                    >
                                        Cancel request
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </section>

                {dbRequest.canOffer && (
                    <form
                        onSubmit={submit}
                        className="space-y-3 rounded-xl border border-gray-200 bg-white p-4"
                    >
                        <h2 className="font-bold text-gray-900">
                            {active ? 'Change your offer' : 'Send an offer'}
                        </h2>
                        <p className="text-xs text-gray-600">
                            Your offer must cover the full quantity asked for.
                            Only the customer can see all offers.
                        </p>
                        <label className="block text-sm">
                            Price per item (UGX)
                            <input
                                required
                                type="number"
                                min={1}
                                value={form.data.unit_price}
                                onChange={(event) =>
                                    form.setData(
                                        'unit_price',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            />
                        </label>
                        <label className="block text-sm">
                            Delivery time
                            <input
                                required
                                value={form.data.delivery_estimate}
                                onChange={(event) =>
                                    form.setData(
                                        'delivery_estimate',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            />
                        </label>
                        <label className="block text-sm">
                            Notes (optional)
                            <textarea
                                value={form.data.notes}
                                onChange={(event) =>
                                    form.setData('notes', event.target.value)
                                }
                                className={inputClass}
                            />
                        </label>
                        <Errors errors={form.errors} />
                        <button
                            disabled={form.processing}
                            className={buttonClass}
                        >
                            {active ? 'Save offer' : 'Send offer'}
                        </button>
                    </form>
                )}

                <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
                    <h2 className="font-bold text-gray-900">
                        Offers ({dbRequest.offersCount})
                    </h2>
                    {dbRequest.viewer === 'public' && (
                        <p className="text-sm text-gray-600">
                            Offers are private to the customer.
                        </p>
                    )}
                    {dbRequest.offers.map((offer) => (
                        <div
                            key={offer.id}
                            className="space-y-2 rounded-lg border border-gray-200 p-3 text-sm"
                        >
                            <p className="font-semibold text-gray-900">
                                {offer.mine
                                    ? 'Your offer'
                                    : `${offer.sellerName} (${label(offer.offererType)})`}
                            </p>
                            <p className="text-gray-700">
                                {money(offer.unitPrice)} each ·{' '}
                                {offer.deliveryEstimate} · {offer.statusLabel}
                            </p>
                            {offer.notes && (
                                <p className="text-gray-600">{offer.notes}</p>
                            )}
                            {offer.mine && offer.needsReconfirmation && (
                                <div className="space-y-2">
                                    <p className="text-amber-700">
                                        The customer changed this request. Check
                                        it and confirm your offer still stands.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            act(
                                                `/requests/${dbRequest.id}/offers/${offer.id}/reconfirm`,
                                            )
                                        }
                                        className={buttonClass}
                                    >
                                        Confirm my offer
                                    </button>
                                </div>
                            )}
                            {offer.mine && offer.status === 'pending' && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        act(
                                            `/requests/${dbRequest.id}/offers/${offer.id}/withdraw`,
                                            'Withdraw this offer?',
                                        )
                                    }
                                    className={secondaryButtonClass}
                                >
                                    Withdraw offer
                                </button>
                            )}
                        </div>
                    ))}
                    {dbRequest.isOwner && dbRequest.offers.length > 0 && (
                        <p className="text-xs text-gray-600">
                            Choosing an offer opens soon, together with
                            checkout. Your request and offers are kept.
                        </p>
                    )}
                    {dbRequest.offers.length === 0 && (
                        <p className="text-sm text-gray-600">
                            {dbRequest.isOwner ? 'No offers yet.' : ''}
                        </p>
                    )}
                </section>
            </div>
        </StorefrontPageLayout>
    );
}
