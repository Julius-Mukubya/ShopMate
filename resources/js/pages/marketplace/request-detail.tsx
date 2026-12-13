import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import OfferForm from '@/components/marketplace/offer-form';
import type { OfferOptions } from '@/components/marketplace/offer-form';
import OfferCard, {
    StockConfirmation,
} from '@/components/marketplace/offer-card';
import type { Offer } from '@/components/marketplace/offer-card';
import ReportButton from '@/components/report-button';
import SupplierConfirmation from '@/components/marketplace/supplier-confirmation';
import type { RequestLimits } from '@/components/marketplace/request-form';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import SellerShell from '@/components/seller/seller-shell';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { buttonClass, label, money, secondaryButtonClass } from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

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
    canReopen: boolean;
    suppliers?: { id: number; name: string }[];
    budgetMin: number;
    budgetMax: number;
    holdHours: number;
};

export default function RequestDetailPage({
    workspace = 'customer',
    dbRequest,
    limits,
}: {
    requestId: number;
    workspace?: 'customer' | 'seller' | 'broker';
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

    const business = workspace !== 'customer';
    const body = (
        <>
            <div
                className={
                    business
                        ? 'space-y-4'
                        : 'mx-auto max-w-3xl space-y-4 px-4 py-5'
                }
            >
                {business && (
                    <Link
                        href={
                            workspace === 'seller'
                                ? '/seller/dashboard?view=requests'
                                : '/broker/dashboard?section=requests'
                        }
                        className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-gray-700"
                    >
                        <ArrowLeft className="size-4" /> Buyer requests
                    </Link>
                )}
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
                        {dbRequest.budgetMax > 0 && (
                            <p className="mt-3 font-semibold text-primary">
                                Budget per item: {money(dbRequest.budgetMin)} –{' '}
                                {money(dbRequest.budgetMax)}
                            </p>
                        )}
                        {dbRequest.expiresAt && dbRequest.acceptsOffers && (
                            <p className="mt-1 text-xs text-gray-600">
                                Open until {dbRequest.expiresAt}
                            </p>
                        )}
                        {!dbRequest.isOwner && (
                            <div className="mt-2">
                                <ReportButton
                                    type="request"
                                    id={dbRequest.id}
                                    label="Report this request"
                                />
                            </div>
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
                                {dbRequest.canReopen && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            act(
                                                `/requests/${dbRequest.id}/reopen`,
                                                'Reopen this request? Traders must confirm their offers again.',
                                            )
                                        }
                                        className={buttonClass}
                                    >
                                        Reopen request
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

                {dbRequest.confirmations.map((offer) =>
                    offer.awaitingStock ? (
                        <StockConfirmation
                            key={offer.id}
                            requestId={dbRequest.id}
                            quantity={dbRequest.quantity}
                            offer={offer}
                        />
                    ) : (
                        <SupplierConfirmation
                            key={offer.id}
                            requestId={dbRequest.id}
                            quantity={dbRequest.quantity}
                            offer={offer}
                        />
                    ),
                )}

                {dbRequest.canOffer && dbRequest.offerOptions && (
                    <OfferForm
                        key={active?.id ?? 'new'}
                        requestId={dbRequest.id}
                        quantity={dbRequest.quantity}
                        isBroker={dbRequest.isBroker}
                        options={dbRequest.offerOptions}
                        suppliers={dbRequest.suppliers ?? []}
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
                        <OfferCard
                            key={offer.id}
                            requestId={dbRequest.id}
                            offer={offer}
                            isOwner={dbRequest.isOwner}
                            canChoose={dbRequest.status === 'offers_received'}
                            onAct={act}
                            inWorkspace={business}
                        />
                    ))}
                    {dbRequest.isOwner && dbRequest.offers.length > 0 && (
                        <p className="text-xs text-gray-600">
                            Compare the offers, then choose one. Your choice is
                            held for {dbRequest.holdHours} hours; other offers
                            stay open until you place an order. The cheapest is
                            never chosen for you, and your budget is only a
                            guide.
                        </p>
                    )}
                    {dbRequest.offers.length === 0 && (
                        <p className="text-sm text-gray-600">
                            {dbRequest.isOwner ? 'No offers yet.' : ''}
                        </p>
                    )}
                </section>
            </div>
        </>
    );

    // Where the page sits depends on the route it was opened from, not on who is signed in.
    if (workspace === 'seller') {
        return (
            <SellerShell title="Product request" active="requests">
                {body}
            </SellerShell>
        );
    }

    if (workspace === 'broker') {
        return (
            <BrokerCentreLayout section="requests" title="Buyer Requests">
                <Head title={`${dbRequest.title} — Aire`} />
                {body}
            </BrokerCentreLayout>
        );
    }

    return (
        <StorefrontPageLayout>
            <Head title={`${dbRequest.title} — Aire`} />
            {body}
        </StorefrontPageLayout>
    );
}
