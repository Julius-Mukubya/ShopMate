import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import OfferForm from '@/components/marketplace/offer-form';
import type { OfferOptions } from '@/components/marketplace/offer-form';
import SupplierConfirmation from '@/components/marketplace/supplier-confirmation';
import type { RequestLimits } from '@/components/marketplace/request-form';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { buttonClass, label, money, secondaryButtonClass } from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

type Offer = {
    id: number;
    sellerName: string | null;
    offererType: string;
    kind: string;
    kindLabel: string;
    name: string | null;
    description: string | null;
    specifications: { label: string; value: string }[];
    quantity: number | null;
    unitPrice: number;
    deliveryEstimate: string;
    sourcingDays: number | null;
    notes: string | null;
    images: { url: string; thumb: string }[];
    productId: number | null;
    variant: string | null;
    status: string;
    statusLabel: string;
    needsReconfirmation: boolean;
    mine: boolean;
    publication: string | null;
    supplierId: number | null;
    supplierName: string | null;
    supplierStatus: string | null;
    brokerName?: string;
};

type Detail = RequestData & {
    images: { id: number; url: string | null; thumb: string | null }[];
    viewer: 'owner' | 'trader' | 'public';
    isOwner: boolean;
    isBroker: boolean;
    offers: Offer[];
    acceptsOffers: boolean;
    canOffer: boolean;
    confirmations: Offer[];
    offerOptions: OfferOptions | null;
    limits?: RequestLimits;
    canEdit: boolean;
    canCancel: boolean;
    canRenew: boolean;
};

export default function RequestDetailPage({
    dbRequest,
    limits,
}: {
    requestId: number;
    dbRequest: Detail;
    limits: RequestLimits;
}) {
    const [shown, setShown] = useState(0);
    const active = dbRequest.offers.find(
        (offer) =>
            offer.mine &&
            ['pending', 'awaiting_supplier'].includes(offer.status),
    );
    const act = (url: string, message?: string) => {
        if (message && !window.confirm(message)) return;

        router.post(url, {}, { preserveScroll: true });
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

                {dbRequest.confirmations.map((offer) => (
                    <SupplierConfirmation
                        key={offer.id}
                        requestId={dbRequest.id}
                        quantity={dbRequest.quantity}
                        offer={offer}
                    />
                ))}

                {dbRequest.canOffer && dbRequest.offerOptions && (
                    <OfferForm
                        key={active?.id ?? 'new'}
                        requestId={dbRequest.id}
                        quantity={dbRequest.quantity}
                        isBroker={dbRequest.isBroker}
                        options={dbRequest.offerOptions}
                        limits={limits}
                        offer={active}
                    />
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
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-gray-900">
                                    {offer.mine
                                        ? 'Your offer'
                                        : `${offer.sellerName} (${label(offer.offererType)})`}
                                </p>
                                <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${offer.kind === 'sourced' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}
                                >
                                    {offer.kindLabel}
                                </span>
                            </div>
                            {offer.images.length > 0 && (
                                <div className="flex gap-2 overflow-x-auto">
                                    {offer.images.map((image) => (
                                        <img
                                            key={image.url}
                                            src={image.thumb}
                                            alt=""
                                            width={64}
                                            height={64}
                                            className="size-16 shrink-0 rounded-lg object-cover"
                                        />
                                    ))}
                                </div>
                            )}
                            {offer.name && (
                                <p className="font-medium text-gray-900">
                                    {offer.productId ? (
                                        <Link
                                            href={`/products/${offer.productId}`}
                                            className="underline"
                                        >
                                            {offer.name}
                                        </Link>
                                    ) : (
                                        offer.name
                                    )}
                                    {offer.variant && ` · ${offer.variant}`}
                                </p>
                            )}
                            {offer.description && (
                                <p className="whitespace-pre-line text-gray-700">
                                    {offer.description}
                                </p>
                            )}
                            {offer.specifications.length > 0 && (
                                <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-gray-700">
                                    {offer.specifications.map((row) => (
                                        <div
                                            key={row.label}
                                            className="contents"
                                        >
                                            <dt className="text-gray-500">
                                                {row.label}
                                            </dt>
                                            <dd>{row.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                            <p className="text-gray-700">
                                {money(offer.unitPrice)} each
                                {offer.quantity
                                    ? ` × ${offer.quantity} = ${money(offer.unitPrice * offer.quantity)}`
                                    : ''}{' '}
                                · {offer.deliveryEstimate}
                                {offer.kind === 'sourced' && offer.sourcingDays
                                    ? ` · about ${offer.sourcingDays} days to source`
                                    : ''}{' '}
                                · {offer.statusLabel}
                            </p>
                            {offer.notes && (
                                <p className="text-gray-600">{offer.notes}</p>
                            )}
                            {offer.mine && offer.kind === 'sourced' && (
                                <p className="text-xs text-gray-600">
                                    {offer.publication === 'public'
                                        ? 'You asked to publish this product on Aire later.'
                                        : 'Private: only for this request.'}
                                    {offer.supplierName &&
                                        ` Supplier: ${offer.supplierName}.`}
                                </p>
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
                            {offer.mine &&
                                ['pending', 'awaiting_supplier'].includes(
                                    offer.status,
                                ) && (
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
