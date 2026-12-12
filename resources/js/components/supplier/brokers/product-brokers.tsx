import { Package } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { centreRequest } from '@/components/supplier/centre-api';
import {
    EmptyPanel,
    outlineButton,
    primaryButton,
    SearchField,
    Tabs,
} from '@/components/supplier/kit';
import { Badge } from '@/components/workspace/ui';
import { label } from '@/lib/shop';

export type BrokerProduct = {
    id: number;
    name: string;
    earningModel: 'markup' | 'commission';
    earningPercent: number | null;
    requiresApproval: boolean;
    limit: number;
    used: number;
    open: number;
    over: boolean;
    brokers: {
        id: number;
        name: string;
        status: string;
        price: number;
        earningModel: string;
        percent: number;
    }[];
};

type Filter =
    | 'all'
    | 'waiting'
    | 'full'
    | 'over'
    | 'open'
    | 'commission'
    | 'markup';

type Page = {
    products: BrokerProduct[];
    counts: Record<Filter, number>;
    page: number;
    lastPage: number;
};

const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'waiting', label: 'Waiting' },
    { id: 'full', label: 'Full' },
    { id: 'over', label: 'Over limit' },
    { id: 'open', label: 'Places open' },
    { id: 'commission', label: 'Commission' },
    { id: 'markup', label: 'Markup' },
];

/** Each product open to brokers, a page at a time: who sells it, who is waiting, and how many places are left. */
export default function ProductBrokers() {
    const [filter, setFilter] = useState<Filter>('all');
    const [search, setSearch] = useState('');
    const [products, setProducts] = useState<BrokerProduct[]>([]);
    const [counts, setCounts] = useState<Partial<Record<Filter, number>>>({});
    const [paging, setPaging] = useState({ page: 0, lastPage: 1 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(
        async (page: number, filterNow: Filter, searchNow: string) => {
            setLoading(true);
            try {
                const data = await centreRequest<Page>(
                    `/seller/centre/broker-products?filter=${filterNow}&search=${encodeURIComponent(searchNow)}&page=${page}`,
                );
                setProducts((current) =>
                    page === 1 ? data.products : [...current, ...data.products],
                );
                setCounts(data.counts);
                setPaging({ page: data.page, lastPage: data.lastPage });
                setError(null);
            } catch (caught) {
                setError(
                    caught instanceof Error
                        ? caught.message
                        : 'Products could not be loaded.',
                );
            } finally {
                setLoading(false);
            }
        },
        [],
    );

    // Back to the first page when the filter or search changes (search waits for a pause in typing).
    useEffect(() => {
        const timer = setTimeout(() => void load(1, filter, search), 250);

        return () => clearTimeout(timer);
    }, [filter, search, load]);

    const act = async (id: number, decision: 'approve' | 'decline' | 'end') => {
        try {
            await centreRequest(
                `/seller/broker-listings/${id}/${decision}`,
                'POST',
                {},
            );
            await load(1, filter, search);
        } catch (caught) {
            setError(
                caught instanceof Error ? caught.message : 'Please try again.',
            );
        }
    };

    return (
        <section aria-label="Brokers on each product" className="space-y-3">
            <h2 className="text-base font-bold">Brokers on each product</h2>
            <SearchField
                value={search}
                onChange={setSearch}
                placeholder="Search your products"
            />
            <Tabs
                label="Show products"
                value={filter}
                onChange={setFilter}
                tabs={filters.map((item) => ({
                    ...item,
                    count: counts[item.id],
                }))}
            />
            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}
            {products.length === 0 && !loading && (
                <EmptyPanel icon={Package} title="No products here">
                    {filter === 'all' && search === ''
                        ? 'Open a product to brokers in its form, under Delivery and broker settings.'
                        : 'No product matches. Try another search or filter.'}
                </EmptyPanel>
            )}
            <ul className="space-y-3">
                {products.map((product) => (
                    <li
                        key={product.id}
                        className="rounded-2xl border border-line bg-white p-3 sm:p-5"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{product.name}</p>
                            <Badge
                                tone={product.open === 0 ? 'amber' : 'green'}
                            >
                                {product.used} of {product.limit} brokers
                            </Badge>
                            <Badge tone="grey">
                                {product.earningModel === 'commission'
                                    ? `Commission ${product.earningPercent ?? '—'}%`
                                    : product.earningPercent === null
                                      ? 'Markup'
                                      : `Markup up to ${product.earningPercent}%`}
                            </Badge>
                            {product.requiresApproval && (
                                <Badge tone="grey">You approve each</Badge>
                            )}
                        </div>
                        {product.over && (
                            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                This product has more brokers than its limit.
                                Nobody was removed, but no new broker can join
                                until you raise the limit or end a place.
                            </p>
                        )}
                        {product.brokers.length === 0 ? (
                            <p className="mt-2 text-sm text-muted-ink">
                                No broker sells this yet.
                            </p>
                        ) : (
                            <ul className="mt-3 divide-y divide-line">
                                {product.brokers.map((broker) => (
                                    <li
                                        key={broker.id}
                                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                                    >
                                        <span>
                                            <span className="font-medium">
                                                {broker.name}
                                            </span>{' '}
                                            <Badge
                                                tone={
                                                    broker.status === 'active'
                                                        ? 'green'
                                                        : 'amber'
                                                }
                                            >
                                                {label(broker.status)}
                                            </Badge>
                                        </span>
                                        <span className="flex gap-2">
                                            {broker.status ===
                                            'awaiting_approval' ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className={
                                                            primaryButton
                                                        }
                                                        onClick={() =>
                                                            act(
                                                                broker.id,
                                                                'approve',
                                                            )
                                                        }
                                                    >
                                                        Approve
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={
                                                            outlineButton
                                                        }
                                                        onClick={() =>
                                                            act(
                                                                broker.id,
                                                                'decline',
                                                            )
                                                        }
                                                    >
                                                        Decline
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className={outlineButton}
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                `Remove ${broker.name} from this product?`,
                                                            )
                                                        ) {
                                                            void act(
                                                                broker.id,
                                                                'end',
                                                            );
                                                        }
                                                    }}
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
            </ul>
            {paging.page < paging.lastPage && (
                <button
                    type="button"
                    disabled={loading}
                    onClick={() => void load(paging.page + 1, filter, search)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-page"
                >
                    {loading ? 'Loading…' : 'Show more products'}
                </button>
            )}
        </section>
    );
}
