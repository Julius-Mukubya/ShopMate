import { ChevronDown, Info, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Panel, StatTile, fieldClass } from '@/components/admin-centre/kit';
import { SharedBlock, Tiles, deltaNote } from './blocks';
import {
    BarChart,
    COLORS,
    ColumnChart,
    Doughnut,
    FunnelChart,
    LineChart,
    OTHER_COLOR,
} from './charts';
import {
    describeDistribution,
    describeFunnel,
    describeHeatmap,
    describeRanking,
    describeSequence,
    describeSeries,
} from './describe';
import { formatValue } from './format';
import type { Block, Catalogue, Go, ModuleData, Tile } from './types';

type Navigate = (go: Go) => void;
type Of<T extends Block['type']> = Extract<Block, { type: T }>;

const small = `${fieldClass} !min-h-9 !w-auto text-sm`;

/** The unit a figure is measured in, for chart titles and axes. */
const unitOf = (kind: string) =>
    kind === 'money'
        ? 'UGX'
        : kind === 'percent'
          ? '%'
          : kind === 'decimal'
            ? 'average'
            : 'count';

function Labelled({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="text-xs font-medium text-muted-ink">
            {label}
            <span className="mt-0.5 block text-ink">{children}</span>
        </label>
    );
}

function Pick({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <Labelled label={label}>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className={small}
            >
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
        </Labelled>
    );
}

/** A searchable multi-select over the items already drawn, for comparing a few of them side by side. */
function Compare({
    all,
    selected,
    onChange,
    noun,
}: {
    all: string[];
    selected: string[];
    onChange: (values: string[]) => void;
    noun: string;
}) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (e: MouseEvent) => {
            if (!box.current?.contains(e.target as Node)) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', close);

        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    if (all.length < 3) {
        return null;
    }

    const shown = all.filter((a) => a.toLowerCase().includes(q.toLowerCase()));

    return (
        <div ref={box} className="relative">
            <Labelled label={`Compare ${noun}`}>
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className={`${small} flex items-center gap-1.5 text-left`}
                >
                    {selected.length === 0
                        ? `Top ${noun} (choose to compare)`
                        : `${selected.length} chosen`}
                    <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
            </Labelled>
            {open && (
                <div className="absolute z-20 mt-1 w-64 rounded-xl border border-line bg-white p-2 shadow-lg">
                    <label className="relative block">
                        <span className="sr-only">Search {noun}</span>
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-ink"
                        />
                        <input
                            autoFocus
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search"
                            className={`${fieldClass} !min-h-9 !pl-8 text-sm`}
                        />
                    </label>
                    <ul className="mt-2 max-h-56 overflow-y-auto">
                        {shown.map((a) => (
                            <li key={a}>
                                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-page">
                                    <input
                                        type="checkbox"
                                        checked={selected.includes(a)}
                                        onChange={() =>
                                            onChange(
                                                selected.includes(a)
                                                    ? selected.filter(
                                                          (s) => s !== a,
                                                      )
                                                    : [...selected, a].slice(
                                                          -12,
                                                      ),
                                            )
                                        }
                                    />
                                    <span className="min-w-0 truncate">
                                        {a}
                                    </span>
                                </label>
                            </li>
                        ))}
                    </ul>
                    {selected.length > 0 && (
                        <button
                            type="button"
                            onClick={() => onChange([])}
                            className="mt-1 text-xs font-semibold text-brand hover:underline"
                        >
                            Back to the top {noun}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

/** What the chart shows, in words, always rebuilt from the figures on screen. */
function Reading({ children }: { children: ReactNode }) {
    return (
        <p className="mt-3 flex gap-2 rounded-lg bg-page px-3 py-2 text-sm leading-relaxed">
            <Info
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-brand"
            />
            <span>{children}</span>
        </p>
    );
}

function Controls({ children }: { children: ReactNode }) {
    return (
        <div className="mb-3 flex flex-wrap items-end gap-3">{children}</div>
    );
}

function Note({ children }: { children: ReactNode }) {
    return children ? (
        <p className="mt-2 text-xs text-muted-ink">{children}</p>
    ) : null;
}

/* --------------------------------------------------------------- trends */

function Trend({
    blocks,
    catalogue,
    granularity,
    onGranularity,
    showGranularity,
}: {
    blocks: Of<'series'>[];
    catalogue: Catalogue;
    granularity: string;
    onGranularity: (value: string) => void;
    showGranularity: boolean;
}) {
    const [index, setIndex] = useState(0);
    const block = blocks[Math.min(index, blocks.length - 1)];
    const has = block.points.some((p) => p.value !== 0);
    const grain = catalogue.granularities[granularity] ?? 'Day';
    const unit = `${block.title} (${unitOf(block.kind)})`;

    return (
        <Panel title="Performance over time">
            <Controls>
                {blocks.length > 1 && (
                    <Pick
                        label="Metric"
                        value={String(Math.min(index, blocks.length - 1))}
                        options={blocks.map((b, i) => ({
                            value: String(i),
                            label: b.title,
                        }))}
                        onChange={(v) => setIndex(Number(v))}
                    />
                )}
                {showGranularity && (
                    <Pick
                        label="Time grouping"
                        value={granularity}
                        options={Object.entries(catalogue.granularities).map(
                            ([value, label]) => ({ value, label }),
                        )}
                        onChange={onGranularity}
                    />
                )}
            </Controls>
            <h3 className="mb-1 text-sm font-semibold">{block.title}</h3>
            {has ? (
                <>
                    <LineChart
                        points={block.points}
                        kind={block.kind}
                        unit={unit}
                        xTitle={`${grain} (Uganda time)`}
                        compareLabel={
                            block.hasCompare ? block.compareLabel : null
                        }
                        label={`${block.title} by ${grain.toLowerCase()}`}
                    />
                    <Reading>
                        {describeSeries(
                            block.points,
                            block.kind,
                            block.title,
                            block.hasCompare ? block.compareLabel : null,
                        )}
                    </Reading>
                    <details className="mt-2 text-xs">
                        <summary className="cursor-pointer font-semibold text-brand">
                            View as a table
                        </summary>
                        <div className="mt-2 max-h-64 overflow-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="text-muted-ink">
                                        <th className="py-1 pr-3 font-medium">
                                            Period
                                        </th>
                                        <th className="py-1 pr-3 text-right font-medium">
                                            Value
                                        </th>
                                        {block.hasCompare && (
                                            <th className="py-1 text-right font-medium">
                                                Comparison
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody>
                                    {block.points.map((p) => (
                                        <tr
                                            key={p.label}
                                            className="border-t border-line"
                                        >
                                            <td className="py-1 pr-3">
                                                {p.label}
                                            </td>
                                            <td className="py-1 pr-3 text-right tabular-nums">
                                                {formatValue(
                                                    p.value,
                                                    block.kind,
                                                )}
                                            </td>
                                            {block.hasCompare && (
                                                <td className="py-1 text-right tabular-nums">
                                                    {formatValue(
                                                        p.compare ?? null,
                                                        block.kind,
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </details>
                </>
            ) : (
                <Reading>
                    Nothing was recorded for the selected period, so there is no
                    trend to show.
                </Reading>
            )}
            <Note>{block.note}</Note>
        </Panel>
    );
}

/* ---------------------------------------------------- ranked comparisons */

type Entity = { label: string; value: number; note?: string };

/** Compares entities (categories, suppliers, products …) in one bar chart, with an optional hand-picked comparison. */
function Entities({
    title,
    items,
    kind,
    noun,
    scope,
    metricLabel,
    measure,
    extra,
    total,
}: {
    title: string;
    items: Entity[];
    kind: string;
    noun: string;
    scope: string;
    metricLabel: string;
    /** Named in the reading when the list is about one measure among several, such as "orders". */
    measure?: string;
    extra?: ReactNode;
    total?: number;
}) {
    const [chosen, setChosen] = useState<string[]>([]);
    const sorted = useMemo(
        () => [...items].sort((a, b) => b.value - a.value),
        [items],
    );
    const present = chosen.filter((c) => items.some((i) => i.label === c));
    const shown = present.length
        ? sorted.filter((i) => present.includes(i.label))
        : sorted.filter((i) => i.value > 0).slice(0, 10);

    return (
        <div>
            <Controls>
                {extra}
                <Compare
                    all={sorted.map((i) => i.label)}
                    selected={present}
                    onChange={setChosen}
                    noun={noun}
                />
            </Controls>
            <h3 className="mb-1 text-sm font-semibold">{title}</h3>
            {shown.some((s) => s.value !== 0) ? (
                <>
                    <BarChart
                        items={shown}
                        kind={kind}
                        unit={`${metricLabel} (${unitOf(kind)})`}
                        label={`${title}: ${shown.map((s) => `${s.label} ${formatValue(s.value, kind)}`).join(', ')}`}
                    />
                    <Reading>
                        {describeRanking(items, kind, {
                            scope,
                            selected: present,
                            measure,
                            total,
                        })}
                    </Reading>
                </>
            ) : (
                <Reading>Nothing was recorded for the selected period.</Reading>
            )}
        </div>
    );
}

function Comparisons({ blocks }: { blocks: Of<'bars'>[] }) {
    const [index, setIndex] = useState(0);
    const block = blocks[Math.min(index, blocks.length - 1)];
    const sequence = block.shape === 'sequence';
    const noun = sequence ? 'time' : 'items';

    return (
        <Panel title={sequence ? 'Patterns' : 'Comparison'}>
            {sequence ? (
                <>
                    <Controls>
                        {blocks.length > 1 && (
                            <Pick
                                label="Show"
                                value={String(
                                    Math.min(index, blocks.length - 1),
                                )}
                                options={blocks.map((b, i) => ({
                                    value: String(i),
                                    label: b.title,
                                }))}
                                onChange={(v) => setIndex(Number(v))}
                            />
                        )}
                    </Controls>
                    <h3 className="mb-1 text-sm font-semibold">
                        {block.title}
                    </h3>
                    {block.items.some((i) => i.value > 0) ? (
                        <>
                            <ColumnChart
                                items={block.items}
                                kind={block.kind}
                                unit={`${block.title} (${unitOf(block.kind)})`}
                                xTitle={
                                    block.items.length === 24
                                        ? 'Hour of day (Uganda time)'
                                        : block.items.length === 7
                                          ? 'Day of week'
                                          : 'Position'
                                }
                                label={block.title}
                            />
                            <Reading>
                                {describeSequence(
                                    block.items,
                                    block.kind,
                                    block.items.length === 24
                                        ? 'hour'
                                        : block.items.length === 7
                                          ? 'day'
                                          : 'slot',
                                )}
                            </Reading>
                        </>
                    ) : (
                        <Reading>
                            Nothing was recorded for the selected period.
                        </Reading>
                    )}
                </>
            ) : (
                <Entities
                    key={block.title}
                    title={block.title}
                    items={block.items}
                    kind={block.kind}
                    noun={noun}
                    scope={`the ${block.items.filter((i) => i.value > 0).length} shown`}
                    metricLabel={block.title}
                    extra={
                        blocks.length > 1 ? (
                            <Pick
                                label="Show"
                                value={String(
                                    Math.min(index, blocks.length - 1),
                                )}
                                options={blocks.map((b, i) => ({
                                    value: String(i),
                                    label: b.title,
                                }))}
                                onChange={(v) => setIndex(Number(v))}
                            />
                        ) : null
                    }
                />
            )}
            <Note>{block.note}</Note>
        </Panel>
    );
}

/* ------------------------------------------------------- distribution */

function Distribution({ block }: { block: Of<'distribution'> }) {
    const keys = Object.keys(block.breakdowns);
    const [key, setKey] = useState(keys[0]);
    const [as, setAs] = useState<'doughnut' | 'bars'>('doughnut');
    const current = block.breakdowns[key] ?? block.breakdowns[keys[0]];
    const items = current.items.filter((i) => i.value > 0);
    const total = items.reduce((s, i) => s + i.value, 0);
    const sorted = [...items].sort((a, b) => b.value - a.value);
    const top = sorted.slice(0, 7);
    const rest = sorted.slice(7).reduce((s, i) => s + i.value, 0);
    const slices = [
        ...top.map((i, n) => ({ ...i, color: COLORS[n % COLORS.length] })),
        ...(rest > 0
            ? [
                  {
                      label: `Other (${sorted.length - 7})`,
                      value: rest,
                      color: OTHER_COLOR,
                  },
              ]
            : []),
    ];

    return (
        <Panel title={block.title}>
            {as === 'doughnut' ? (
                <Controls>
                    {keys.length > 1 && (
                        <Pick
                            label="Breakdown"
                            value={key}
                            options={keys.map((k) => ({
                                value: k,
                                label: block.breakdowns[k].label,
                            }))}
                            onChange={setKey}
                        />
                    )}
                    <Pick
                        label="Show as"
                        value={as}
                        options={[
                            { value: 'doughnut', label: 'Doughnut' },
                            { value: 'bars', label: 'Bars' },
                        ]}
                        onChange={(v) => setAs(v as 'doughnut' | 'bars')}
                    />
                </Controls>
            ) : null}
            {total === 0 ? (
                <Reading>Nothing was recorded for the selected period.</Reading>
            ) : as === 'doughnut' ? (
                <>
                    <Doughnut
                        slices={slices}
                        kind={current.kind}
                        unit={`${current.label} (${unitOf(current.kind)})`}
                        label={`${block.title}, ${current.label}`}
                    />
                    <Reading>
                        {describeDistribution(
                            items,
                            current.kind,
                            current.measure ?? 'the total',
                        )}
                    </Reading>
                </>
            ) : (
                <Entities
                    key={key}
                    title={`${block.title} · ${current.label}`}
                    items={items}
                    kind={current.kind}
                    noun="items"
                    scope="the total"
                    metricLabel={current.label}
                    total={total}
                    extra={
                        <>
                            {keys.length > 1 && (
                                <Pick
                                    label="Breakdown"
                                    value={key}
                                    options={keys.map((k) => ({
                                        value: k,
                                        label: block.breakdowns[k].label,
                                    }))}
                                    onChange={setKey}
                                />
                            )}
                            <Pick
                                label="Show as"
                                value={as}
                                options={[
                                    { value: 'doughnut', label: 'Doughnut' },
                                    { value: 'bars', label: 'Bars' },
                                ]}
                                onChange={(v) =>
                                    setAs(v as 'doughnut' | 'bars')
                                }
                            />
                        </>
                    }
                />
            )}
            <Note>{current.note ?? block.note}</Note>
        </Panel>
    );
}

/* ------------------------------------------------------ table → chart */

const NUMERIC = new Set(['count', 'money', 'percent', 'decimal']);

/** Draws a table's rows as a comparison chart: any numeric column can be the measure, and rows can be picked to compare. */
function TableChart({ block }: { block: Of<'table'> }) {
    const label = block.columns.find(
        (c) => !NUMERIC.has(c.kind) && c.kind !== 'delta' && c.kind !== 'flag',
    );
    const metrics = block.columns.filter(
        (c) =>
            NUMERIC.has(c.kind) &&
            block.rows.some(
                (r) => typeof r[c.key] === 'number' && r[c.key] !== 0,
            ),
    );
    const preferred =
        metrics.find((c) => c.kind === 'money') ??
        metrics.find((c) => c.key === block.sort) ??
        metrics[0];
    const [metricKey, setMetricKey] = useState(preferred?.key ?? '');
    const metric = metrics.find((c) => c.key === metricKey) ?? preferred;

    if (!label || !metric || block.rows.length < 2) {
        return null;
    }

    const items = block.rows
        .filter((r) => typeof r[metric.key] === 'number')
        .map((r) => ({
            label: String(r[label.key] ?? '–'),
            value: Number(r[metric.key]),
        }));

    return (
        <Panel title={block.title}>
            <Entities
                key={metric.key}
                title={`${metric.label} by ${label.label.toLowerCase()}`}
                items={items}
                kind={metric.kind}
                noun="items"
                scope={
                    block.truncated
                        ? `the ${block.rows.length} listed`
                        : `all ${block.rows.length} listed`
                }
                metricLabel={metric.label}
                measure={metric.label.toLowerCase()}
                extra={
                    metrics.length > 1 ? (
                        <Pick
                            label="Measure"
                            value={metric.key}
                            options={metrics.map((c) => ({
                                value: c.key,
                                label: c.label,
                            }))}
                            onChange={setMetricKey}
                        />
                    ) : null
                }
            />
            <Note>{block.note}</Note>
        </Panel>
    );
}

/* ---------------------------------------------------- funnel, heatmap */

function FunnelPanel({ block }: { block: Of<'funnel'> }) {
    const steps = block.steps.map((s) => ({
        label: s.label,
        value: s.sessions,
        rate: s.rate,
        drop: s.drop,
    }));

    return (
        <Panel title={block.title}>
            <FunnelChart steps={steps} label={block.title} />
            <Reading>{describeFunnel(block.steps)}</Reading>
            <Note>{block.note}</Note>
        </Panel>
    );
}

function HeatPanel({ block, go }: { block: Of<'heatmap'>; go: Navigate }) {
    return (
        <div>
            <SharedBlock block={block} go={go} />
            <Reading>
                {describeHeatmap(
                    block.rows,
                    block.cols,
                    block.cells,
                    block.money ? 'money' : 'count',
                )}
            </Reading>
        </div>
    );
}

/* ------------------------------------------------------------ layout */

const FULL_TILES = new Set(['health', 'reports', 'insights']);

/** A few large figures: roomy enough that no label is cut off. */
function HeadlineGrid({ tiles, go }: { tiles: Tile[]; go: Navigate }) {
    return (
        <div
            role="group"
            aria-label="Headline figures"
            className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        >
            {tiles.map((t) => (
                <span key={t.label} title={t.hint} className="block h-full">
                    <StatTile
                        label={t.label}
                        value={
                            t.value === null
                                ? null
                                : formatValue(t.value, t.kind)
                        }
                        note={deltaNote(t)}
                        tone={t.tone === 'warn' ? 'warn' : 'default'}
                        onClick={t.go ? () => go(t.go as Go) : undefined}
                    />
                </span>
            ))}
        </div>
    );
}

function Headline({
    tiles,
    id,
    go,
}: {
    tiles: Tile[];
    id: string;
    go: Navigate;
}) {
    if (tiles.length === 0) {
        return null;
    }

    const flagged = tiles.filter((t) => t.headline);
    const limit = FULL_TILES.has(id) ? tiles.length : 4;
    const head = (flagged.length > 0 ? flagged : tiles).slice(0, limit);
    const more = tiles.filter((t) => !head.includes(t));

    return (
        <div className="space-y-1">
            <HeadlineGrid tiles={head} go={go} />
            {more.length > 0 && (
                <details className="rounded-xl border border-line bg-white px-4 py-2">
                    <summary className="cursor-pointer text-sm font-semibold text-brand">
                        More figures ({more.length})
                    </summary>
                    <div className="mt-2">
                        <Tiles tiles={more} go={go} />
                    </div>
                </details>
            )}
        </div>
    );
}

export function Dashboard({
    data,
    catalogue,
    granularity,
    onGranularity,
    showGranularity,
    go,
    renderOther,
}: {
    data: ModuleData;
    catalogue: Catalogue;
    granularity: string;
    onGranularity: (value: string) => void;
    showGranularity: boolean;
    go: Navigate;
    renderOther: (block: Block, index: number) => ReactNode;
}) {
    const series = data.blocks.filter(
        (b): b is Of<'series'> => b.type === 'series',
    );
    const bars = data.blocks.filter((b): b is Of<'bars'> => b.type === 'bars');
    const tables = data.blocks.filter(
        (b): b is Of<'table'> => b.type === 'table',
    );
    const rankings = bars.filter((b) => b.shape !== 'sequence');
    const sequences = bars.filter((b) => b.shape === 'sequence');
    const hasChart = data.blocks.some((b) =>
        ['series', 'bars', 'distribution', 'funnel', 'heatmap'].includes(
            b.type,
        ),
    );
    // A table becomes the main chart when nothing else on the dashboard is one.
    const chartTable = !hasChart
        ? tables.find((t) => t.rows.length >= 2)
        : undefined;
    const details = tables;
    const seen = new Set<string>();
    const out: ReactNode[] = [];

    data.blocks.forEach((block, i) => {
        switch (block.type) {
            case 'series':
                if (!seen.has('series')) {
                    seen.add('series');
                    out.push(
                        <Trend
                            key="series"
                            blocks={series}
                            catalogue={catalogue}
                            granularity={granularity}
                            onGranularity={onGranularity}
                            showGranularity={showGranularity}
                        />,
                    );
                }

                break;
            case 'bars': {
                const group =
                    block.shape === 'sequence' ? 'sequence' : 'ranking';

                if (!seen.has(group)) {
                    seen.add(group);
                    out.push(
                        <Comparisons
                            key={group}
                            blocks={group === 'sequence' ? sequences : rankings}
                        />,
                    );
                }

                break;
            }
            case 'distribution':
                out.push(<Distribution key={`d${i}`} block={block} />);

                break;
            case 'funnel':
                out.push(<FunnelPanel key={`f${i}`} block={block} />);

                break;
            case 'heatmap':
                out.push(<HeatPanel key={`h${i}`} block={block} go={go} />);

                break;
            case 'table':
                if (block === chartTable) {
                    out.push(<TableChart key={`t${i}`} block={block} />);
                }

                break;
            default:
                out.push(renderOther(block, i));
        }
    });

    return (
        <div className="space-y-3">
            <Headline tiles={data.tiles} id={data.id} go={go} />
            {out}
            {details.length > 0 && (
                <details
                    open={!hasChart && !chartTable}
                    className="rounded-xl border border-line bg-white px-4 py-2"
                >
                    <summary className="cursor-pointer text-sm font-semibold text-brand">
                        Detailed figures ({details.length}{' '}
                        {details.length === 1 ? 'table' : 'tables'})
                    </summary>
                    <div className="mt-3 space-y-3">
                        {details.map((t, i) => (
                            <SharedBlock key={i} block={t} go={go} />
                        ))}
                    </div>
                </details>
            )}
        </div>
    );
}
