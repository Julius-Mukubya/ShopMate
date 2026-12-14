import { AlertTriangle, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCentre, fieldClass } from '@/components/admin-centre/kit';
import {
    catalogueUrl,
    defaults,
    getJson,
    moduleUrl,
    params,
    readQuery,
} from './api';
import { SharedBlock } from './blocks';
import { Dashboard } from './dashboard';
import { FilterBar, FILTER_LABELS } from './filters';
import type { Labels } from './filters';
import { Exports, Insights, SettingsForm, Spend, Templates } from './panels';
import type { Block, Catalogue, Go, ModuleData, Query } from './types';
import { dateText } from './format';
import { InfoTip } from './info';
import { DEFAULT_PAGE, biPage, pageFor } from './pages';
import type { BiPage } from './pages';

const filterKeys = Object.keys(FILTER_LABELS);

/** Writes the choices into the address bar (replacing, not adding history) so the view can be shared. */
function syncUrl(query: Query) {
    const url = new URL(window.location.href);
    const keep = ['section', 'record'].map(
        (key) => [key, url.searchParams.get(key)] as const,
    );

    url.search = '';

    for (const [key, value] of keep) {
        if (value) {
            url.searchParams.set(key, value);
        }
    }

    for (const [key, value] of params(query).entries()) {
        url.searchParams.set(key, value);
    }

    window.history.replaceState(window.history.state, '', url);
}

const select = `${fieldClass} !min-h-9 !w-auto text-sm`;

/** The filters worth showing beside the period for each section; the rest wait behind "More filters". */
const PRIMARY: Record<string, string[]> = {
    sales: ['category', 'supplier', 'payment_method'],
    products: ['category', 'supplier', 'availability'],
    categories: ['category', 'city', 'channel'],
    businesses: ['business_type', 'business_category', 'district'],
    customers: ['category', 'channel', 'device'],
    demand: ['category', 'subcategory', 'district'],
    marketing: ['channel', 'campaign', 'device'],
    geography: ['city', 'category', 'payment_method'],
    time: ['category', 'supplier', 'city'],
    usage: ['device'],
    financial: ['category', 'supplier', 'payment_method', 'city'],
    operations: ['category', 'supplier', 'city'],
};

/** What the view dropdown means in each section. */
const VIEW_LABEL: Record<string, string> = {
    sales: 'Break down by',
    financial: 'Financial breakdown',
    products: 'Rank products by',
    businesses: 'Rank businesses by',
    insights: 'Status',
    reports: 'Show',
    health: 'Show',
};

/** The query a page opens with: its report module, default view and preset filters. */
function pageQuery(base: Query, entry: BiPage): Query {
    return {
        ...base,
        module: entry.module,
        view: entry.view,
        filters: { ...entry.filters },
    };
}

export function BiWorkspace() {
    const { go: goCentre, record } = useCentre();
    const entry = biPage(record) ?? DEFAULT_PAGE;
    const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
    const [query, setQuery] = useState<Query>(() => {
        const read = readQuery(window.location.search, filterKeys);
        const wanted = biPage(record);

        if (!wanted) {
            return read;
        }

        const view = read.view;
        const known =
            view === wanted.view || (wanted.views ?? []).includes(view);

        return {
            ...read,
            module: wanted.module,
            view: known ? view : wanted.view,
            filters: { ...read.filters, ...wanted.filters },
        };
    });
    const shown = useRef(entry.slug);
    const pending = useRef<{ view: string } | null>(null);
    const [data, setData] = useState<ModuleData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [tick, setTick] = useState(0);
    const [labels, setLabels] = useState<Labels>({});
    const run = useRef<AbortController | null>(null);

    useEffect(() => {
        getJson<Catalogue>(catalogueUrl)
            .then(setCatalogue)
            .catch((e: Error) => setError(e.message));
    }, []);

    // An address from before the sidebar (?m=sales) opens the page that now holds that report.
    useEffect(() => {
        if (record) {
            return;
        }

        const old = new URLSearchParams(window.location.search);
        const target = pageFor(
            old.get('m') ?? 'executive',
            old.get('view') ?? undefined,
        );

        shown.current = '';
        pending.current = { view: old.get('view') ?? target.view };
        goCentre('bi', target.slug);
    }, [record, goCentre]);

    // Opening another page from the sidebar starts that page's report; period, comparison and basis carry over.
    useEffect(() => {
        if (!record || shown.current === entry.slug) {
            return;
        }

        const previous = biPage(shown.current);
        shown.current = entry.slug;
        const view = pending.current?.view ?? entry.view;
        pending.current = null;

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setQuery((q) => {
            const kept = Object.fromEntries(
                Object.entries(q.filters).filter(
                    ([key]) => !(key in (previous?.filters ?? {})),
                ),
            );
            const next = pageQuery(q, entry);

            return {
                ...next,
                view,
                filters: { ...kept, ...entry.filters },
            };
        });
    }, [record, entry]);

    useEffect(() => {
        syncUrl(query);
        run.current?.abort();
        const controller = new AbortController();
        run.current = controller;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        getJson<ModuleData>(moduleUrl(query), controller.signal)
            .then((d) => {
                setData(d);
                setError(null);
                setLoading(false);
            })
            .catch((e: Error) => {
                if (e.name !== 'AbortError') {
                    setError(e.message);
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [query, tick]);

    const meta = useMemo(
        () => catalogue?.modules.find((m) => m.id === query.module),
        [catalogue, query.module],
    );
    const update = useCallback(
        (patch: Partial<Query>) => setQuery((q) => ({ ...q, ...patch })),
        [],
    );
    const reload = useCallback(() => setTick((t) => t + 1), []);

    const go = useCallback(
        (target: Go) => {
            const destination = pageFor(target.module, target.view);
            const view = target.view ?? destination.view;

            if (destination.slug === entry.slug) {
                update({ view });
                window.scrollTo({ top: 0, behavior: 'smooth' });

                return;
            }

            // Another page: the sidebar highlights it, and the page effect starts it at the requested view.
            pending.current = { view };
            goCentre('bi', destination.slug);
        },
        [entry.slug, goCentre, update],
    );

    const remember = useCallback(
        (type: string, options: { value: string; label: string }[]) => {
            setLabels((l) => ({
                ...l,
                [type]: {
                    ...l[type],
                    ...Object.fromEntries(
                        options.map((o) => [o.value, o.label]),
                    ),
                },
            }));
        },
        [],
    );

    const setFilter = (type: string, values: string[]) => {
        const filters = { ...query.filters };

        if (values.length === 0) {
            delete filters[type];
        } else {
            filters[type] = values;
        }

        // Subcategories belong to the chosen categories; a changed category clears them.
        if (type === 'category') {
            delete filters.subcategory;
        }

        update({ filters });
    };

    const renderBlock = (block: Block, index: number) => {
        switch (block.type) {
            case 'insights':
                return (
                    <Insights
                        key={index}
                        block={block}
                        query={query}
                        reload={reload}
                        go={go}
                    />
                );
            case 'settings':
                return (
                    <SettingsForm key={index} block={block} reload={reload} />
                );
            case 'exports':
                return <Exports key={index} block={block} />;
            case 'templates':
                return (
                    <Templates
                        key={index}
                        block={block}
                        query={query}
                        go={go}
                        onQueued={() =>
                            go({ module: 'reports', view: 'files' })
                        }
                    />
                );
            case 'spend':
                return <Spend key={index} block={block} reload={reload} />;
            default:
                return <SharedBlock key={index} block={block} go={go} />;
        }
    };

    const allowed = entry.views ?? [];
    const views = meta
        ? Object.entries(meta.views).filter(([id]) => allowed.includes(id))
        : [];
    const activeView = data?.view ?? query.view;
    const custom = query.period === 'custom';
    const compare = query.compare === 'custom';

    const field = 'min-w-0 text-xs font-medium';
    const control = `${select} mt-0.5 block !w-full !px-2`;
    const compact =
        'inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-medium hover:bg-page';

    return (
        <div className="space-y-2.5 pb-8">
            <style>
                {
                    '@media print { aside, header, nav, [data-bi-controls] { display: none !important; } }'
                }
            </style>
            <div className="flex items-center justify-between gap-2">
                <h1 className="flex min-w-0 items-center gap-1.5 text-xl font-semibold">
                    <span className="truncate">{entry.label}</span>
                    <InfoTip label="About this report">
                        {entry.description}
                    </InfoTip>
                </h1>
                <div className="flex shrink-0 gap-1.5" data-bi-controls>
                    <button type="button" onClick={reload} className={compact}>
                        <RefreshCw
                            aria-hidden="true"
                            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                        />
                        <span className="max-sm:sr-only">Refresh</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className={compact}
                    >
                        <Printer aria-hidden="true" className="h-3.5 w-3.5" />
                        <span className="max-sm:sr-only">Print</span>
                    </button>
                </div>
            </div>

            <div data-bi-controls>
                {meta && (
                    <div className="rounded-xl border border-line bg-white p-2.5">
                        <div className="grid grid-cols-2 items-end gap-2 md:[grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr))]">
                            {catalogue && (
                                <>
                                    <label className={field}>
                                        <span className="flex items-center gap-1">
                                            Reporting period
                                            {data && (
                                                <InfoTip>
                                                    {`${dateText(data.period.from)} to ${dateText(data.period.to)}. Dates and hours are Uganda time (${catalogue.timezone}).`}
                                                </InfoTip>
                                            )}
                                        </span>
                                        <select
                                            value={query.period}
                                            onChange={(e) =>
                                                update({
                                                    period: e.target.value,
                                                })
                                            }
                                            className={control}
                                        >
                                            {Object.entries(
                                                catalogue.periods,
                                            ).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {custom && (
                                        <>
                                            <label className={field}>
                                                From
                                                <input
                                                    type="date"
                                                    value={query.from}
                                                    onChange={(e) =>
                                                        update({
                                                            from: e.target
                                                                .value,
                                                        })
                                                    }
                                                    className={control}
                                                />
                                            </label>
                                            <label className={field}>
                                                To
                                                <input
                                                    type="date"
                                                    value={query.to}
                                                    onChange={(e) =>
                                                        update({
                                                            to: e.target.value,
                                                        })
                                                    }
                                                    className={control}
                                                />
                                            </label>
                                        </>
                                    )}
                                    <label className={field}>
                                        <span className="flex items-center gap-1">
                                            Comparison
                                            {data?.period.compare?.from && (
                                                <InfoTip>
                                                    {`Compared with ${dateText(data.period.compare.from)} to ${dateText(data.period.compare.to)}.`}
                                                </InfoTip>
                                            )}
                                        </span>
                                        <select
                                            value={query.compare}
                                            onChange={(e) =>
                                                update({
                                                    compare: e.target.value,
                                                })
                                            }
                                            className={control}
                                        >
                                            {Object.entries(
                                                catalogue.compares,
                                            ).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {compare && (
                                        <>
                                            <label className={field}>
                                                Compare from
                                                <input
                                                    type="date"
                                                    value={query.compare_from}
                                                    onChange={(e) =>
                                                        update({
                                                            compare_from:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={control}
                                                />
                                            </label>
                                            <label className={field}>
                                                Compare to
                                                <input
                                                    type="date"
                                                    value={query.compare_to}
                                                    onChange={(e) =>
                                                        update({
                                                            compare_to:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={control}
                                                />
                                            </label>
                                        </>
                                    )}
                                    {meta.basis && (
                                        <label className={field}>
                                            Count orders
                                            <select
                                                value={query.basis}
                                                onChange={(e) =>
                                                    update({
                                                        basis: e.target.value,
                                                    })
                                                }
                                                className={control}
                                            >
                                                {Object.entries(
                                                    catalogue.bases,
                                                ).map(([k, v]) => (
                                                    <option key={k} value={k}>
                                                        {v}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    )}
                                </>
                            )}
                            {views.length > 1 && (
                                <label className={field}>
                                    {VIEW_LABEL[meta.id] ?? 'Analysis'}
                                    <select
                                        value={activeView}
                                        onChange={(e) =>
                                            update({ view: e.target.value })
                                        }
                                        className={control}
                                    >
                                        {views.map(([id, label]) => (
                                            <option key={id} value={id}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <FilterBar
                                available={meta.filters}
                                primary={entry.primary ?? PRIMARY[meta.id]}
                                query={query}
                                labels={labels}
                                remember={remember}
                                setFilter={setFilter}
                                clear={() => update({ filters: {} })}
                            />
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <AlertTriangle
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0"
                    />{' '}
                    {error}
                </div>
            )}

            {data && data.coverage && !data.coverage.tracking && (
                <div
                    role="note"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    Behaviour tracking is switched off. Visit, search and funnel
                    figures stop at the last day it was on; orders and money are
                    unaffected.
                </div>
            )}

            <div
                className={
                    loading && data ? 'opacity-60 transition-opacity' : ''
                }
                aria-busy={loading}
            >
                {data && catalogue ? (
                    <div className="space-y-3">
                        <Dashboard
                            key={`${data.id}:${data.view}`}
                            data={data}
                            catalogue={catalogue}
                            granularity={query.granularity}
                            onGranularity={(value) =>
                                update({ granularity: value })
                            }
                            showGranularity={meta?.granularity ?? false}
                            go={go}
                            renderOther={renderBlock}
                        />
                        <p className="text-xs text-muted-ink">
                            {data.coverage.orders_since &&
                                `Orders since ${dateText(data.coverage.orders_since)}. `}
                            {data.coverage.behaviour_since
                                ? `Behaviour tracked since ${dateText(data.coverage.behaviour_since)}. `
                                : 'Behaviour tracking has not recorded anything yet. '}
                            Generated {dateText(data.generated_at)}.
                        </p>
                    </div>
                ) : (
                    !error && (
                        <p className="py-12 text-center text-sm text-muted-ink">
                            Loading Aire BI…
                        </p>
                    )
                )}
            </div>
        </div>
    );
}

export { defaults };
