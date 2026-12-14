import { AlertTriangle, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    PageIntro,
    fieldClass,
    outlineButton,
} from '@/components/admin-centre/kit';
import {
    catalogueUrl,
    defaults,
    getJson,
    moduleUrl,
    params,
    readQuery,
} from './api';
import { SharedBlock, Tiles } from './blocks';
import { FilterBar, FILTER_LABELS } from './filters';
import type { Labels } from './filters';
import { Exports, Insights, SettingsForm, Spend, Templates } from './panels';
import type { Block, Catalogue, Go, ModuleData, Query } from './types';
import { dateText } from './format';

const filterKeys = Object.keys(FILTER_LABELS);

/** Writes the choices into the address bar (replacing, not adding history) so the view can be shared. */
function syncUrl(query: Query) {
    const url = new URL(window.location.href);
    const keep = url.searchParams.get('section');

    url.search = '';

    if (keep) {
        url.searchParams.set('section', keep);
    }

    url.searchParams.set('m', query.module);

    for (const [key, value] of params(query).entries()) {
        url.searchParams.set(key, value);
    }

    window.history.replaceState(window.history.state, '', url);
}

const select = `${fieldClass} !min-h-9 !w-auto text-sm`;

export function BiWorkspace() {
    const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
    const [query, setQuery] = useState<Query>(() =>
        readQuery(window.location.search, filterKeys),
    );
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
            const next = catalogue?.modules.find((m) => m.id === target.module);
            // Filters that the other section does not offer are dropped, so nothing is silently applied.
            update({
                module: target.module,
                view: target.view ?? '',
                filters: Object.fromEntries(
                    Object.entries(query.filters).filter(([k]) =>
                        next?.filters.includes(k),
                    ),
                ),
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [catalogue, query.filters, update],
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
                            update({ module: 'reports', view: 'files' })
                        }
                    />
                );
            case 'spend':
                return <Spend key={index} block={block} reload={reload} />;
            default:
                return <SharedBlock key={index} block={block} go={go} />;
        }
    };

    const views = meta ? Object.entries(meta.views) : [];
    const activeView = data?.view ?? query.view;
    const custom = query.period === 'custom';
    const compare = query.compare === 'custom';

    return (
        <div className="space-y-3 pb-8">
            <style>
                {
                    '@media print { aside, header, nav, [data-bi-controls] { display: none !important; } }'
                }
            </style>
            <PageIntro
                title="Aire BI"
                description={
                    meta?.description ??
                    'Business intelligence and market analytics for the whole marketplace.'
                }
                actions={
                    <>
                        <button
                            type="button"
                            onClick={reload}
                            className={outlineButton}
                            data-bi-controls
                        >
                            <RefreshCw
                                aria-hidden="true"
                                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                            />{' '}
                            Refresh
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className={outlineButton}
                            data-bi-controls
                        >
                            <Printer aria-hidden="true" className="h-4 w-4" />{' '}
                            Print
                        </button>
                    </>
                }
            />

            <div data-bi-controls className="space-y-3">
                {/* Sections: a menu on phones, tabs on larger screens. */}
                <div className="md:hidden">
                    <label className="block text-xs font-medium">
                        Section
                        <select
                            value={query.module}
                            onChange={(e) => go({ module: e.target.value })}
                            className={`${fieldClass} mt-1`}
                        >
                            {catalogue?.modules.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.label}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <nav
                    aria-label="Aire BI sections"
                    className="hidden flex-wrap gap-1 md:flex"
                >
                    {catalogue?.modules.map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            aria-current={
                                m.id === query.module ? 'page' : undefined
                            }
                            onClick={() => go({ module: m.id })}
                            className={`min-h-8 rounded-full px-3 text-xs font-semibold whitespace-nowrap ${m.id === query.module ? 'bg-navy text-white' : 'bg-white text-slate-700 ring-1 ring-line hover:bg-page'}`}
                        >
                            {m.label.replace(' Intelligence', '')}
                        </button>
                    ))}
                </nav>

                {catalogue && meta && (
                    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white p-2.5">
                        <label className="text-xs font-medium">
                            Period
                            <select
                                value={query.period}
                                onChange={(e) =>
                                    update({ period: e.target.value })
                                }
                                className={`${select} mt-1 block`}
                            >
                                {Object.entries(catalogue.periods).map(
                                    ([k, v]) => (
                                        <option key={k} value={k}>
                                            {v}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        {custom && (
                            <>
                                <label className="text-xs font-medium">
                                    From
                                    <input
                                        type="date"
                                        value={query.from}
                                        onChange={(e) =>
                                            update({ from: e.target.value })
                                        }
                                        className={`${select} mt-1 block`}
                                    />
                                </label>
                                <label className="text-xs font-medium">
                                    To
                                    <input
                                        type="date"
                                        value={query.to}
                                        onChange={(e) =>
                                            update({ to: e.target.value })
                                        }
                                        className={`${select} mt-1 block`}
                                    />
                                </label>
                            </>
                        )}
                        <label className="text-xs font-medium">
                            Compare with
                            <select
                                value={query.compare}
                                onChange={(e) =>
                                    update({ compare: e.target.value })
                                }
                                className={`${select} mt-1 block`}
                            >
                                {Object.entries(catalogue.compares).map(
                                    ([k, v]) => (
                                        <option key={k} value={k}>
                                            {v}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        {compare && (
                            <>
                                <label className="text-xs font-medium">
                                    Compare from
                                    <input
                                        type="date"
                                        value={query.compare_from}
                                        onChange={(e) =>
                                            update({
                                                compare_from: e.target.value,
                                            })
                                        }
                                        className={`${select} mt-1 block`}
                                    />
                                </label>
                                <label className="text-xs font-medium">
                                    Compare to
                                    <input
                                        type="date"
                                        value={query.compare_to}
                                        onChange={(e) =>
                                            update({
                                                compare_to: e.target.value,
                                            })
                                        }
                                        className={`${select} mt-1 block`}
                                    />
                                </label>
                            </>
                        )}
                        {meta.granularity && (
                            <label className="text-xs font-medium">
                                Group by
                                <select
                                    value={query.granularity}
                                    onChange={(e) =>
                                        update({ granularity: e.target.value })
                                    }
                                    className={`${select} mt-1 block`}
                                >
                                    {Object.entries(
                                        catalogue.granularities,
                                    ).map(([k, v]) => (
                                        <option key={k} value={k}>
                                            {v}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        {meta.basis && (
                            <label className="text-xs font-medium">
                                Count
                                <select
                                    value={query.basis}
                                    onChange={(e) =>
                                        update({ basis: e.target.value })
                                    }
                                    className={`${select} mt-1 block`}
                                >
                                    {Object.entries(catalogue.bases).map(
                                        ([k, v]) => (
                                            <option key={k} value={k}>
                                                {v}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                        )}
                        <p className="ml-auto text-xs text-muted-ink">
                            {data
                                ? `${dateText(data.period.from)} to ${dateText(data.period.to)}`
                                : ''}
                            {data?.period.compare?.from
                                ? ` against ${dateText(data.period.compare.from)} to ${dateText(data.period.compare.to)}`
                                : ''}
                            <br />
                            Uganda time ({catalogue.timezone})
                        </p>
                    </div>
                )}

                {views.length > 1 && (
                    <div
                        role="tablist"
                        aria-label="Views"
                        className="flex max-w-full gap-1 overflow-x-auto"
                    >
                        {views.map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={id === activeView}
                                onClick={() => update({ view: id })}
                                className={`min-h-9 shrink-0 rounded-lg px-3 text-sm font-semibold ${id === activeView ? 'bg-brand-light text-brand' : 'text-slate-600 hover:bg-white'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                )}

                {meta && (
                    <FilterBar
                        available={meta.filters}
                        query={query}
                        labels={labels}
                        remember={remember}
                        setFilter={setFilter}
                        clear={() => update({ filters: {} })}
                    />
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
                {data ? (
                    <div className="space-y-3">
                        <h2 className="sr-only">{data.title}</h2>
                        <Tiles tiles={data.tiles} go={go} />
                        {data.blocks.map(renderBlock)}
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
