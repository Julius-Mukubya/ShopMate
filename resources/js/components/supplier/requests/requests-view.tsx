import { Link } from '@inertiajs/react';
import { Calendar, ClipboardList, MapPin, Tag } from 'lucide-react';
import { useState } from 'react';
import {
    ConfirmDialog,
    DemoNotice,
    EmptyPanel,
    fieldClass,
    outlineButton,
    Pill,
    previewToast,
    primaryButton,
    Tabs,
} from '@/components/supplier/kit';
import { sampleRequests } from '@/data/supplier/business';
import type { SampleRequest } from '@/data/supplier/business';
import { money } from '@/lib/shop';

type Tab = 'open' | 'offered' | 'accepted' | 'closed';

const tabText: Record<Tab, string> = {
    open: 'Available',
    offered: 'Submitted',
    accepted: 'Accepted',
    closed: 'Closed',
};

export default function RequestsView() {
    const [tab, setTab] = useState<Tab>('open');
    const [offer, setOffer] = useState<SampleRequest | null>(null);
    const [price, setPrice] = useState('');
    const list = sampleRequests.filter((entry) => entry.status === tab);

    return (
        <div className="space-y-4">
            <DemoNotice>
                These requests are examples. The real board, where you can send
                real offers, is{' '}
                <Link href="/requests" className="font-semibold underline">
                    the Buyer Requests page
                </Link>
                .
            </DemoNotice>
            <Tabs
                label="Buyer requests"
                value={tab}
                onChange={setTab}
                tabs={(Object.keys(tabText) as Tab[]).map((id) => ({
                    id,
                    label: tabText[id],
                    count: sampleRequests.filter((entry) => entry.status === id)
                        .length,
                }))}
            />
            {list.length === 0 ? (
                <EmptyPanel icon={ClipboardList} title="Nothing here yet" />
            ) : (
                <ul className="grid gap-3 lg:grid-cols-2">
                    {list.map((request) => (
                        <li
                            key={request.id}
                            className="flex flex-col rounded-2xl border border-line bg-white p-3 sm:p-5"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h3 className="font-bold">{request.title}</h3>
                                {request.status === 'open' &&
                                    request.expiresInDays <= 3 && (
                                        <Pill tone="amber">Ends soon</Pill>
                                    )}
                            </div>
                            <p className="mt-1 text-sm text-muted-ink">
                                {request.requirements}
                            </p>
                            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                                <div className="flex items-center gap-1.5">
                                    <Tag
                                        aria-hidden="true"
                                        className="h-4 w-4 text-muted-ink"
                                    />
                                    <dd>Quantity {request.quantity}</dd>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <MapPin
                                        aria-hidden="true"
                                        className="h-4 w-4 text-muted-ink"
                                    />
                                    <dd>{request.area}</dd>
                                </div>
                                <div className="col-span-2">
                                    <dt className="text-xs text-muted-ink">
                                        Budget
                                    </dt>
                                    <dd className="font-medium">
                                        {request.budget ?? 'Not stated'}
                                    </dd>
                                </div>
                                <div className="flex items-center gap-1.5 text-muted-ink">
                                    <Calendar
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    <dd>
                                        Posted {request.postedDaysAgo}{' '}
                                        {request.postedDaysAgo === 1
                                            ? 'day'
                                            : 'days'}{' '}
                                        ago
                                    </dd>
                                </div>
                                <div className="text-muted-ink">
                                    {request.status === 'open' ||
                                    request.status === 'offered'
                                        ? `Closes in ${request.expiresInDays} days`
                                        : 'Closed'}
                                </div>
                            </dl>
                            <p className="mt-3 text-xs text-muted-ink">
                                {request.offers}{' '}
                                {request.offers === 1 ? 'offer' : 'offers'} so
                                far
                            </p>
                            {request.myOffer && (
                                <p className="mt-2 rounded-lg bg-brand-light px-3 py-2 text-sm">
                                    Your offer:{' '}
                                    <strong>
                                        {money(request.myOffer.price)}
                                    </strong>{' '}
                                    each · {request.myOffer.delivery}
                                    {request.status === 'accepted' &&
                                        ' · Accepted'}
                                </p>
                            )}
                            <div className="mt-auto pt-4">
                                {request.status === 'open' && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOffer(request);
                                            setPrice('');
                                        }}
                                        className={primaryButton}
                                    >
                                        Make an offer
                                    </button>
                                )}
                                {request.status === 'offered' && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            previewToast('Editing an offer')
                                        }
                                        className={outlineButton}
                                    >
                                        Change my offer
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {offer && (
                <ConfirmDialog
                    open
                    onClose={() => setOffer(null)}
                    title="Make an offer"
                    description={`${offer.title}. This is a preview, so nothing will be sent.`}
                    confirm="Send offer"
                    onConfirm={() => previewToast('Sending offers')}
                >
                    <label className="block text-sm font-medium">
                        Price for each (UGX)
                        <input
                            type="number"
                            inputMode="numeric"
                            value={price}
                            onChange={(event) => setPrice(event.target.value)}
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Delivery time
                        <input
                            placeholder="For example: within 3 days"
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                </ConfirmDialog>
            )}
        </div>
    );
}
