import { Link } from '@inertiajs/react';
import { AlertTriangle, ClipboardList } from 'lucide-react';
import { useState } from 'react';
import { useCentre } from '@/components/supplier/centre-api';
import { EmptyPanel, Panel, Pill, Tabs } from '@/components/supplier/kit';
import { money } from '@/lib/shop';

type Data = {
    open: {
        id: number;
        title: string;
        category: string;
        quantity: number;
        budgetMin: number;
        budgetMax: number;
        at: string | null;
    }[];
    offers: {
        id: number;
        requestId: number;
        title: string;
        unitPrice: number;
        status: string;
        at: string | null;
    }[];
};

/** Buyer requests you can answer, and the offers you have made. Offers are sent on the request page. */
export default function RequestsView() {
    const { data, error } = useCentre<Data>('/seller/centre/requests');
    const [tab, setTab] = useState<'open' | 'offers'>('open');

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Requests could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading requests…</p>;
    }

    return (
        <div className="space-y-4">
            <Tabs
                label="Buyer requests"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'open',
                        label: 'Open requests',
                        count: data.open.length,
                    },
                    {
                        id: 'offers',
                        label: 'My offers',
                        count: data.offers.length,
                    },
                ]}
            />
            {tab === 'open' &&
                (data.open.length === 0 ? (
                    <EmptyPanel icon={ClipboardList} title="No open requests">
                        New requests from shoppers appear here.
                    </EmptyPanel>
                ) : (
                    <ul className="grid gap-3 md:grid-cols-2">
                        {data.open.map((request) => (
                            <li
                                key={request.id}
                                className="flex flex-col rounded-2xl border border-line bg-white p-4"
                            >
                                <p className="font-semibold">{request.title}</p>
                                <p className="text-sm text-muted-ink">
                                    {request.quantity} wanted · budget{' '}
                                    {money(request.budgetMin)} to{' '}
                                    {money(request.budgetMax)}
                                </p>
                                <Link
                                    href={`/requests/${request.id}`}
                                    className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand"
                                >
                                    View and make an offer
                                </Link>
                            </li>
                        ))}
                    </ul>
                ))}
            {tab === 'offers' && (
                <Panel flush>
                    {data.offers.length === 0 ? (
                        <div className="p-3">
                            <EmptyPanel
                                icon={ClipboardList}
                                title="You have not made an offer yet"
                            />
                        </div>
                    ) : (
                        <ul className="divide-y divide-line">
                            {data.offers.map((offer) => (
                                <li
                                    key={offer.id}
                                    className="flex items-center gap-3 px-3 py-3 text-sm sm:px-5"
                                >
                                    <Link
                                        href={`/requests/${offer.requestId}`}
                                        className="min-w-0 flex-1 truncate font-semibold hover:underline"
                                    >
                                        {offer.title}
                                    </Link>
                                    <Pill
                                        tone={
                                            offer.status === 'accepted'
                                                ? 'green'
                                                : 'grey'
                                        }
                                    >
                                        {offer.status}
                                    </Pill>
                                    <span className="font-bold">
                                        {money(offer.unitPrice)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}
        </div>
    );
}
