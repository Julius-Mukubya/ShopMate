import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { mockRequests } from '@/data/mock-requests';
import type { RequestOffer } from '@/data/mock-requests';

type Props = {
    requestId: number;
};

function CompareOffersDialog({
    offers,
    onClose,
}: {
    offers: RequestOffer[];
    onClose: () => void;
}) {
    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="compare-offers-title"
                className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-xl bg-white p-5 shadow-xl sm:p-7"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2
                            id="compare-offers-title"
                            className="text-xl font-bold text-gray-900"
                        >
                            Compare Offers
                        </h2>
                        <p className="mt-1 text-sm text-gray-600">
                            Review the total cost and terms from each seller.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close offer comparison"
                        className="rounded-full px-3 py-1 text-xl text-gray-600 hover:bg-gray-100"
                    >
                        ×
                    </button>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {offers.map((offer) => (
                        <article
                            key={offer.id}
                            className="rounded-lg border border-gray-200 p-4"
                        >
                            <h3 className="font-semibold text-gray-900">
                                {offer.sellerName}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500 capitalize">
                                {offer.sellerType} · ★ {offer.rating.toFixed(1)}
                            </p>
                            <dl className="mt-4 space-y-2 text-sm">
                                <div className="flex justify-between gap-3">
                                    <dt className="text-gray-600">
                                        Product price
                                    </dt>
                                    <dd>UGX {offer.price}</dd>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <dt className="text-gray-600">Delivery</dt>
                                    <dd>UGX {offer.deliveryFee}</dd>
                                </div>
                                <div className="flex justify-between gap-3 border-t border-gray-100 pt-2 font-semibold">
                                    <dt>Total</dt>
                                    <dd>UGX {offer.totalLandedCost}</dd>
                                </div>
                                <div>
                                    <dt className="text-gray-600">Warranty</dt>
                                    <dd className="mt-1">{offer.warranty}</dd>
                                </div>
                            </dl>
                            <Link
                                href="/login"
                                className="mt-4 flex justify-center rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
                            >
                                Accept this offer
                            </Link>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}

function OfferCard({ offer }: { offer: RequestOffer }) {
    return (
        <article className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-100 font-bold text-gray-700">
                        {offer.sellerName.charAt(0)}
                    </span>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-gray-900">
                                {offer.sellerName}
                            </h3>
                            {offer.isVerified && (
                                <span
                                    aria-label="Verified seller"
                                    className="text-sm font-bold text-black"
                                >
                                    ✓
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-500 capitalize">
                            {offer.sellerType}
                        </p>
                        <p className="mt-1 text-xs text-gray-600">
                            <span className="text-amber-500">★</span>{' '}
                            {offer.rating.toFixed(1)} (
                            {offer.reviewCount.toLocaleString()})
                        </p>
                    </div>
                </div>
                <div className="sm:text-right">
                    <p className="text-xl font-bold text-black sm:text-2xl">
                        UGX {offer.price}
                    </p>
                    <p className="text-xs text-gray-500">
                        + UGX {offer.deliveryFee} delivery
                    </p>
                </div>
            </div>

            <dl className="mb-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 sm:gap-4">
                <div>
                    <dt className="text-gray-600">Total Cost</dt>
                    <dd className="font-bold text-gray-900">
                        UGX {offer.totalLandedCost}
                    </dd>
                </div>
                <div>
                    <dt className="text-gray-600">Delivery</dt>
                    <dd className="font-medium">{offer.deliveryTime}</dd>
                </div>
                <div>
                    <dt className="text-gray-600">Warranty</dt>
                    <dd className="font-medium">{offer.warranty}</dd>
                </div>
                <div>
                    <dt className="text-gray-600">Expires</dt>
                    <dd className="font-medium">{offer.expiryDate}</dd>
                </div>
            </dl>
            {offer.notes && (
                <p className="mb-4 text-sm text-gray-600 italic">
                    Note: {offer.notes}
                </p>
            )}
            <Link
                href="/login"
                title="Sign in to accept this offer"
                className="flex w-full justify-center rounded-lg bg-black py-3 font-semibold text-white hover:bg-gray-800"
            >
                Accept This Offer
            </Link>
        </article>
    );
}

export default function RequestDetailPage({ requestId }: Props) {
    const [showComparison, setShowComparison] = useState(false);
    const request = mockRequests.find((item) => item.id === requestId);

    if (!request) {
        return (
            <>
                <Head title="Request not found — ShopMate" />
                <StorefrontPageLayout>
                    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
                        <h1 className="text-2xl font-bold text-gray-900">
                            Request not found
                        </h1>
                        <Link
                            href="/requests"
                            className="mt-4 inline-flex font-semibold text-black underline"
                        >
                            Back to requests
                        </Link>
                    </div>
                </StorefrontPageLayout>
            </>
        );
    }

    return (
        <>
            <Head title={`${request.title} — ShopMate`} />
            <StorefrontPageLayout>
                <section className="flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 py-10 sm:h-36">
                    <div className="px-4 text-center text-black">
                        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">
                            {request.title}
                        </h1>
                        <p className="text-sm sm:text-base">
                            Review offers and choose the best deal for your
                            request.
                        </p>
                    </div>
                </section>

                <div className="mx-auto mt-6 max-w-7xl px-4 sm:mt-8 sm:px-6 lg:px-8">
                    <div className="grid gap-6 sm:gap-8 lg:grid-cols-3">
                        <aside className="lg:col-span-1">
                            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:sticky sm:top-24 sm:p-6">
                                {request.images[0] && (
                                    <img
                                        src={request.images[0]}
                                        alt={request.title}
                                        className="mb-4 aspect-video w-full rounded-lg object-cover"
                                    />
                                )}
                                <h2 className="mb-2 text-lg font-bold text-gray-900 sm:text-xl">
                                    {request.title}
                                </h2>
                                <p className="mb-4 text-sm text-gray-600">
                                    {request.description}
                                </p>
                                <dl className="space-y-3 text-sm">
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Category:
                                        </dt>
                                        <dd className="text-right font-medium capitalize">
                                            {request.category.replace('-', ' ')}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Condition:
                                        </dt>
                                        <dd className="text-right font-medium capitalize">
                                            {request.condition}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Quantity:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            {request.quantity}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Budget:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            UGX {request.budgetMin} -{' '}
                                            {request.budgetMax}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Location:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            {request.deliveryLocation}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Posted:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            {request.postedDate}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-gray-600">
                                            Expires:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            {request.expiryDate}
                                        </dd>
                                    </div>
                                </dl>
                                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                                    <Link
                                        href="/login"
                                        className="flex justify-center rounded-lg border-2 border-gray-300 py-2 font-semibold text-gray-700 hover:bg-gray-50"
                                    >
                                        Edit Request
                                    </Link>
                                    <Link
                                        href="/login"
                                        className="flex justify-center rounded-lg bg-black py-2 font-semibold text-white hover:bg-gray-800"
                                    >
                                        Close Request
                                    </Link>
                                </div>
                            </section>
                        </aside>

                        <section className="lg:col-span-2">
                            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                                    Offers ({request.offers.length})
                                </h2>
                                {request.offers.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowComparison(true)}
                                        className="flex items-center justify-center gap-2 rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
                                    >
                                        Compare Offers
                                    </button>
                                )}
                            </div>
                            {request.offers.length > 0 ? (
                                <div className="space-y-4">
                                    {request.offers.map((offer) => (
                                        <OfferCard
                                            key={offer.id}
                                            offer={offer}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center sm:p-12">
                                    <h3 className="text-xl font-semibold text-gray-900">
                                        No offers yet
                                    </h3>
                                    <p className="mt-2 text-gray-600">
                                        Your request is still open. Sellers will
                                        submit offers soon.
                                    </p>
                                </div>
                            )}
                        </section>
                    </div>
                </div>
                {showComparison && (
                    <CompareOffersDialog
                        offers={request.offers}
                        onClose={() => setShowComparison(false)}
                    />
                )}
            </StorefrontPageLayout>
        </>
    );
}
