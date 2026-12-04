import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { buttonClass, Errors, inputClass, label, money } from '@/lib/shop';
import { categoryPhoto } from '@/lib/category-photos';
import type { RequestData } from '@/lib/shop';

type Offer = {
    id: number;
    sellerName: string;
    offererType: string;
    unitPrice: number;
    deliveryEstimate: string;
    notes: string | null;
    status: string;
};

type Props = {
    requestId: number;
    dbRequest: RequestData & { buyerId: number; offers: Offer[] };
};

export default function RequestDetailPage({ dbRequest }: Props) {
    const banner = categoryPhoto(dbRequest.categoryId, 'wide');
    const { user, canBroker } = useAccount();
    const { url } = usePage();
    const brokerMode =
        canBroker &&
        new URL(url, 'https://shopmate.local').searchParams.get('workspace') ===
            'broker';
    const form = useForm({
        unit_price: '',
        delivery_estimate: '2-3 days',
        notes: '',
    });
    const accept = useForm({});
    const closed = ['accepted', 'closed'].includes(dbRequest.status);
    const canOffer =
        !closed &&
        user &&
        (user.role === 'seller' || user.can_sell || canBroker);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(`/requests/${dbRequest.id}/offers`, {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    };

    const content = (
        <>
            <Head title={`${dbRequest.title} — ShopMate`} />
            <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
                {brokerMode && (
                    <Link
                        className={buttonClass}
                        href="/requests?workspace=broker"
                    >
                        Back to buyer requests
                    </Link>
                )}
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    {banner && (
                        // The category's photo; buyers do not add pictures.
                        <img
                            src={banner}
                            alt=""
                            width={960}
                            height={360}
                            className="h-28 w-full object-cover sm:h-36"
                        />
                    )}
                    <div className="p-4">
                        <h1 className="text-xl font-bold text-gray-900">
                            {dbRequest.title}
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            {dbRequest.buyerName} · Quantity{' '}
                            {dbRequest.quantity} · {dbRequest.category} ·{' '}
                            {label(dbRequest.status)}
                        </p>
                        {dbRequest.description && (
                            <p className="mt-3 text-sm text-gray-800">
                                {dbRequest.description}
                            </p>
                        )}
                        <p className="mt-3 font-semibold text-primary">
                            Budget per item: {money(dbRequest.budgetMin)} –{' '}
                            {money(dbRequest.budgetMax)}
                        </p>
                    </div>
                </section>

                {canOffer && (
                    <form
                        onSubmit={submit}
                        className="space-y-3 rounded-xl border border-gray-200 bg-white p-4"
                    >
                        <h2 className="font-bold text-gray-900">
                            Send an offer
                        </h2>
                        {brokerMode && (
                            <p className="text-sm text-slate-600">
                                Before you send an offer, confirm that an
                                approved supplier has the quantity available and
                                agree on delivery. Only quote an amount you can
                                honour.
                            </p>
                        )}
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
                            Send offer
                        </button>
                    </form>
                )}

                <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
                    <h2 className="font-bold text-gray-900">
                        Offers ({dbRequest.offers.length})
                    </h2>
                    {dbRequest.offers.map((offer) => (
                        <div
                            key={offer.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-3"
                        >
                            <div className="text-sm">
                                <p className="font-semibold text-gray-900">
                                    {offer.sellerName} (
                                    {label(offer.offererType)})
                                </p>
                                <p className="text-gray-700">
                                    {money(offer.unitPrice)} each ·{' '}
                                    {offer.deliveryEstimate} ·{' '}
                                    {label(offer.status)}
                                </p>
                                {offer.notes && (
                                    <p className="text-gray-600">
                                        {offer.notes}
                                    </p>
                                )}
                            </div>
                            {user?.id === dbRequest.buyerId &&
                                offer.status === 'pending' &&
                                !closed && (
                                    <button
                                        type="button"
                                        disabled={accept.processing}
                                        onClick={() =>
                                            accept.post(
                                                `/requests/${dbRequest.id}/offers/${offer.id}/accept`,
                                                { preserveScroll: true },
                                            )
                                        }
                                        className={buttonClass}
                                    >
                                        Accept offer
                                    </button>
                                )}
                        </div>
                    ))}
                    {dbRequest.offers.length === 0 && (
                        <p className="text-sm text-gray-600">No offers yet.</p>
                    )}
                </section>
            </div>
        </>
    );
    return brokerMode ? (
        <BrokerCentreLayout section="requests" title="Buyer request">
            {content}
        </BrokerCentreLayout>
    ) : (
        <StorefrontPageLayout>{content}</StorefrontPageLayout>
    );
}
