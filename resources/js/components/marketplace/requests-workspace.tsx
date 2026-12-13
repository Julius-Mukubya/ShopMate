import { Link } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { inputClass, money } from '@/lib/shop';

type Section = 'relevant' | 'offers' | 'confirmations' | 'products';

type Row = Record<string, unknown> & { id: number };

type Page = {
    items: Row[];
    page: number;
    hasMore: boolean;
    total: number;
    counts?: Record<string, number>;
};

const text = (value: unknown) =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const num = (value: unknown) => Number(value ?? 0);

const states: Record<Section, { id: string; label: string }[]> = {
    relevant: [],
    offers: [
        { id: 'active', label: 'Active' },
        { id: 'converted', label: 'Ordered' },
        { id: 'history', label: 'History' },
    ],
    confirmations: [
        { id: 'pending', label: 'Waiting for you' },
        { id: 'decided', label: 'Previous decisions' },
    ],
    products: [],
};

/**
 * What a supplier or a broker works from on buyer requests: the requests that fit their products, their own offers
 * (active, ordered and past), broker offers waiting for a supplier's answer, and products made for one request.
 * Every list is loaded a page at a time from the real records.
 */
export default function RequestsWorkspace({
    supplier,
    base,
}: {
    /** Where a request opens: inside the centre the list is shown in. */
    base: string;
    /** Suppliers also confirm broker-sourced offers. */
    supplier: boolean;
}) {
    const [section, setSection] = useState<Section>('relevant');
    const [state, setState] = useState('active');
    const [search, setSearch] = useState('');
    const [rows, setRows] = useState<Row[]>([]);
    const [meta, setMeta] = useState<Page | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const token = useRef(0);

    const load = useCallback(
        (next: number, replace: boolean) => {
            const mine = ++token.current;
            setLoading(true);
            setFailed(false);
            const query = new URLSearchParams({
                section,
                state,
                search,
                page: String(next),
            });

            void fetch(`/requests-workspace?${query}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            })
                .then((response) => {
                    if (!response.ok) throw new Error('failed');

                    return response.json() as Promise<Page>;
                })
                .then((data) => {
                    if (mine !== token.current) return;

                    setRows((current) =>
                        replace ? data.items : [...current, ...data.items],
                    );
                    setMeta(data);
                })
                .catch(() => mine === token.current && setFailed(true))
                .finally(() => mine === token.current && setLoading(false));
        },
        [section, state, search],
    );

    useEffect(() => {
        const timer = window.setTimeout(() => load(1, true), 250);

        return () => window.clearTimeout(timer);
    }, [load]);

    const pick = (next: Section) => {
        setSection(next);
        setState(states[next][0]?.id ?? 'active');
        setRows([]);
        setMeta(null);
    };

    const tabs: { id: Section; label: string }[] = [
        { id: 'relevant', label: 'Requests for you' },
        { id: 'offers', label: 'My offers' },
        ...(supplier
            ? [{ id: 'confirmations' as const, label: 'Pending confirmations' }]
            : []),
        { id: 'products', label: 'Request only' },
    ];

    return (
        <div className="space-y-3">
            <div
                role="tablist"
                aria-label="Buyer requests"
                className="flex gap-1 overflow-x-auto"
            >
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        role="tab"
                        aria-selected={section === tab.id}
                        onClick={() => pick(tab.id)}
                        className={`shrink-0 rounded-full border px-3 py-2 text-sm font-medium ${section === tab.id ? 'border-primary bg-primary/10 text-primary' : 'border-gray-300 text-gray-700'}`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {states[section].length > 0 && (
                <div className="flex flex-wrap gap-1 text-sm">
                    {states[section].map((item) => (
                        <button
                            key={item.id}
                            onClick={() => {
                                setState(item.id);
                                setRows([]);
                            }}
                            className={`rounded-lg px-2.5 py-1 ${state === item.id ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}
                        >
                            {item.label}
                            {meta?.counts?.[item.id] !== undefined &&
                                ` (${meta.counts[item.id]})`}
                        </button>
                    ))}
                </div>
            )}

            {(section === 'relevant' || section === 'offers') && (
                <input
                    type="search"
                    value={search}
                    onChange={(event) => {
                        setSearch(event.target.value);
                        setRows([]);
                    }}
                    placeholder="Search by request title"
                    aria-label="Search requests"
                    className={inputClass}
                />
            )}

            {failed && (
                <p className="text-sm text-red-700">
                    This list could not be loaded. Try again in a moment.
                </p>
            )}
            {!loading && !failed && rows.length === 0 && (
                <p className="py-6 text-center text-sm text-gray-600">
                    Nothing here yet.
                </p>
            )}

            <ul className="grid gap-2 md:grid-cols-2">
                {rows.map((row) => (
                    <li
                        key={`${section}-${row.id}`}
                        className="rounded-xl border border-gray-200 bg-white p-3 text-sm"
                    >
                        {section === 'relevant' && (
                            <>
                                <p className="font-semibold">
                                    {text(row.title)}
                                </p>
                                <p className="text-gray-600">
                                    {num(row.quantity)} wanted · budget{' '}
                                    {money(num(row.budgetMin))} –{' '}
                                    {money(num(row.budgetMax))} ·{' '}
                                    {num(row.offersCount)} offers
                                </p>
                                <Link
                                    href={`${base}/${row.id}`}
                                    className="mt-2 inline-block font-semibold text-primary"
                                >
                                    {row.answered
                                        ? 'View your offer'
                                        : 'View and make an offer'}
                                </Link>
                            </>
                        )}
                        {section === 'offers' && (
                            <>
                                <p className="font-semibold">
                                    {text(row.title)}
                                </p>
                                <p className="text-gray-600">
                                    {text(row.name) || 'Existing product'} ·{' '}
                                    {money(num(row.unitPrice))} each ·{' '}
                                    {text(row.statusLabel)}
                                </p>
                                {Boolean(row.needsReconfirmation) && (
                                    <p className="text-amber-700">
                                        Confirm your offer again.
                                    </p>
                                )}
                                {Boolean(row.awaitingStock) && (
                                    <p className="text-amber-700">
                                        The customer chose this. The supplier
                                        confirms the stock next.
                                    </p>
                                )}
                                <Link
                                    href={`${base}/${num(row.requestId)}`}
                                    className="mt-2 inline-block font-semibold text-primary"
                                >
                                    Open request
                                </Link>
                            </>
                        )}
                        {section === 'confirmations' && (
                            <>
                                <p className="font-semibold">
                                    {text(row.title)}
                                </p>
                                <p className="text-gray-600">
                                    {text(row.brokerName)} offers{' '}
                                    {text(row.name)} · {num(row.quantity)} at{' '}
                                    {money(num(row.unitPrice))} ·{' '}
                                    {text(row.statusLabel)}
                                </p>
                                <Link
                                    href={`${base}/${num(row.requestId)}`}
                                    className="mt-2 inline-block font-semibold text-primary"
                                >
                                    {state === 'pending'
                                        ? row.awaitingStock
                                            ? 'Confirm the stock'
                                            : 'Review and confirm or decline'
                                        : 'View'}
                                </Link>
                            </>
                        )}
                        {section === 'products' && (
                            <>
                                <p className="font-semibold">
                                    {text(row.name)}{' '}
                                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium">
                                        Request only
                                    </span>
                                </p>
                                <p className="text-gray-600">
                                    {money(num(row.price))} ·{' '}
                                    {row.stock === null
                                        ? 'stock not tracked'
                                        : `${text(row.stock)} in stock`}
                                </p>
                                {row.requestId ? (
                                    <Link
                                        href={`${base}/${num(row.requestId)}`}
                                        className="mt-2 inline-block font-semibold text-primary"
                                    >
                                        Open request
                                    </Link>
                                ) : null}
                            </>
                        )}
                    </li>
                ))}
            </ul>

            {meta?.hasMore && (
                <button
                    type="button"
                    disabled={loading}
                    onClick={() => load((meta?.page ?? 1) + 1, false)}
                    className="w-full rounded-lg border border-gray-300 py-2 text-sm font-medium"
                >
                    {loading ? 'Loading…' : 'Show more'}
                </button>
            )}
        </div>
    );
}
