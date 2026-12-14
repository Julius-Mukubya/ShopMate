import { ChevronDown, Info, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Panel, fieldClass } from '@/components/admin-centre/kit';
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
import { InfoTip } from './info';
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
        <p className="mt-2 flex gap-2 rounded-lg bg-page px-3 py-1.5 text-[13px] leading-snug">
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
        <div className="mb-2 flex flex-wrap items-end gap-2">{children}</div>
    );
}

/** Methodology and limits live behind a small information icon, not under the chart. */
const tip = (text?: string | null) =>
    text ? <InfoTip>{text}</InfoTip> : undefined;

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
        <Panel title={block.title} info={tip(block.note)}>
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
        // A label can arrive as a number (a year, an id); the picker works on text.
        () =>
            items
                .map((i) => ({
                    ...i,
                    label: String(i.label ?? 'Not recorded'),
                }))
                .sort((a, b) => b.value - a.value),
        [items],
    );
    const present = chosen.filter((c) => sorted.some((i) => i.label === c));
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
        <Panel
            title={sequence ? 'Patterns' : 'Comparison'}
            info={tip(block.note)}
        >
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
        <Panel title={block.title} info={tip(current.note ?? block.note)}>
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
        <Panel title={block.title} info={tip(block.note)}>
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
        <Panel title={block.title} info={tip(block.note)}>
            <FunnelChart steps={steps} label={block.title} />
            <Reading>{describeFunnel(block.steps)}</Reading>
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

/** Compact key figures: label with an optional information icon, the value, and the change. */
function Kpi({ tile, go }: { tile: Tile; go: Navigate }) {
    const body = (
        <>
            <span className="flex items-center gap-1 text-xs leading-4 text-muted-ink">
                <span className="line-clamp-2">{tile.label}</span>
                {tile.hint && <InfoTip>{tile.hint}</InfoTip>}
            </span>
            <span
                className={`block text-xl leading-7 font-semibold tabular-nums ${tile.value === null ? 'text-muted-ink' : tile.tone === 'warn' ? 'text-amber-700' : 'text-ink'}`}
            >
                {tile.value === null ? (
                    <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">Not available</span>
                    </>
                ) : (
                    formatValue(tile.value, tile.kind)
                )}
            </span>
            <span className="block min-h-4 truncate text-xs leading-4 text-muted-ink">
                {deltaNote(tile)}
            </span>
        </>
    );
    const box =
        'block h-full w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2 text-left';

    return tile.go ? (
        <button
            type="button"
            onClick={() => go(tile.go as Go)}
            className={`${box} hover:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none`}
        >
            {body}
        </button>
    ) : (
        <div className={box}>{body}</div>
    );
}

const FULL_TILES = new Set(['health', 'reports', 'insights']);
const HEADLINES = 6;

/** The four to six figures that matter most, in one responsive row. */
function HeadlineGrid({ tiles, go }: { tiles: Tile[]; go: Navigate }) {
    return (
        <div
            role="group"
            aria-label="Headline figures"
            className="grid [grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr))] gap-2"
        >
            {tiles.map((t) => (
                <Kpi key={t.label} tile={t} go={go} />
            ))}
        </div>
    );
}

/** The tiles shown as headlines, and the rest (for the detailed figures). */
function splitTiles(tiles: Tile[], id: string): [Tile[], Tile[]] {
    if (FULL_TILES.has(id)) {
        return [tiles, []];
    }

    const flagged = tiles.filter((t) => t.headline);
    const head = (flagged.length > 0 ? flagged : tiles.slice(0, 4)).slice(
        0,
        HEADLINES,
    );

    return [head, tiles.filter((t) => !head.includes(t))];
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
    const [head, more] = splitTiles(data.tiles, data.id);
    const seen = new Set<string>();
    // Charts sit side by side where there is room; wide panels and forms take the full row.
    const out: { node: ReactNode; half: boolean }[] = [];
    const add = (node: ReactNode, half: boolean) => out.push({ node, half });

    // Explanatory notes sit behind one information icon; warnings and gaps stay visible.
    const infoNotes: string[] = [];

    data.blocks.forEach((block, i) => {
        switch (block.type) {
            case 'note':
                if (block.tone === 'info') {
                    infoNotes.push(
                        block.title
                            ? `${block.title}. ${block.text}`
                            : block.text,
                    );

                    break;
                }

                add(renderOther(block, i), false);

                break;
            case 'series':
                if (!seen.has('series')) {
                    seen.add('series');
                    add(
                        <Trend
                            key="series"
                            blocks={series}
                            catalogue={catalogue}
                            granularity={granularity}
                            onGranularity={onGranularity}
                            showGranularity={showGranularity}
                        />,
                        true,
                    );
                }

                break;
            case 'bars': {
                const group =
                    block.shape === 'sequence' ? 'sequence' : 'ranking';

                if (!seen.has(group)) {
                    seen.add(group);
                    add(
                        <Comparisons
                            key={group}
                            blocks={group === 'sequence' ? sequences : rankings}
                        />,
                        true,
                    );
                }

                break;
            }
            case 'distribution':
                add(<Distribution key={`d${i}`} block={block} />, true);

                break;
            case 'funnel':
                add(<FunnelPanel key={`f${i}`} block={block} />, true);

                break;
            case 'heatmap':
                add(<HeatPanel key={`h${i}`} block={block} go={go} />, false);

                break;
            case 'table':
                if (block === chartTable) {
                    add(<TableChart key={`t${i}`} block={block} />, true);
                }

                break;
            default:
                add(renderOther(block, i), false);
        }
    });

    // A lone trend, or an odd last chart, takes the whole row so no column is left empty.
    const halves = out.filter((o) => o.half).length;
    let seenHalf = 0;

    return (
        <div className="space-y-3">
            <HeadlineGrid tiles={head} go={go} />
            <div className="grid grid-flow-dense gap-3 xl:grid-cols-2">
                {out.map((o, n) => {
                    const last = o.half && ++seenHalf === halves;
                    const wide =
                        !o.half || halves === 1 || (last && halves % 2 === 1);

                    return (
                        <div
                            key={n}
                            className={`min-w-0 ${wide ? 'xl:col-span-2' : ''}`}
                        >
                            {o.node}
                        </div>
                    );
                })}
            </div>
            <div className="flex items-start gap-2">
                {(details.length > 0 || more.length > 0) && (
                    <details
                        open={!hasChart && !chartTable}
                        className="min-w-0 flex-1 rounded-xl border border-line bg-white px-4 py-2"
                    >
                        <summary className="cursor-pointer text-sm font-semibold text-brand">
                            Detailed figures (
                            {[
                                more.length > 0 ? `${more.length} figures` : '',
                                details.length > 0
                                    ? `${details.length} ${details.length === 1 ? 'table' : 'tables'}`
                                    : '',
                            ]
                                .filter(Boolean)
                                .join(', ')}
                            )
                        </summary>
                        <div className="mt-3 space-y-3">
                            {more.length > 0 && <Tiles tiles={more} go={go} />}
                            {details.map((t, i) => (
                                <SharedBlock key={i} block={t} go={go} />
                            ))}
                        </div>
                    </details>
                )}
                {infoNotes.length > 0 && (
                    <span className="mt-2 ml-auto inline-flex items-center gap-1 text-xs text-muted-ink">
                        Notes and coverage
                        <InfoTip label="Notes and coverage" align="right">
                            {infoNotes.join(' ')}
                        </InfoTip>
                    </span>
                )}
            </div>
        </div>
    );
}
