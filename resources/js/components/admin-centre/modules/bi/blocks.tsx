import {
    ArrowDown,
    ArrowUp,
    ChevronLeft,
    ChevronRight,
    Info,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
    Panel,
    StatTile,
    StatTiles,
    card,
    fieldClass,
} from '@/components/admin-centre/kit';
import { AreaChart, RankBars } from '@/components/supplier/charts';
import { chartAxis, chartFormat, formatValue } from './format';
import type { Block, Column, Go, Row, Tile } from './types';

type Navigate = (go: Go) => void;

const noteTone: Record<string, string> = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    good: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

/* ------------------------------------------------------------------ tiles */

export function deltaNote(tile: Tile): ReactNode {
    if (tile.delta === null) {
        return tile.note ?? null;
    }

    const up = tile.delta > 0;
    const worseWhenUp = tile.tone === 'warn-up';
    const bad = worseWhenUp ? up : !up;
    const flat = tile.delta === 0;
    const text = `${up ? '+' : ''}${tile.delta}${tile.deltaKind === 'points' ? ' pts' : '%'}`;

    return (
        <span className="flex items-center gap-1">
            <span
                className={`font-semibold ${flat ? 'text-muted-ink' : bad ? 'text-red-700' : 'text-green-700'}`}
            >
                <span aria-hidden="true">{flat ? '' : up ? '▲' : '▼'}</span>{' '}
                {text}
                <span className="sr-only"> against the comparison period</span>
            </span>
            {tile.note && <span className="truncate">{tile.note}</span>}
        </span>
    );
}

export function Tiles({ tiles, go }: { tiles: Tile[]; go: Navigate }) {
    if (tiles.length === 0) {
        return null;
    }

    return (
        <StatTiles label="Key figures">
            {tiles.map((tile) => (
                <span
                    key={tile.label}
                    title={tile.hint}
                    className="block h-full"
                >
                    <StatTile
                        label={tile.label}
                        value={
                            tile.value === null
                                ? null
                                : formatValue(tile.value, tile.kind)
                        }
                        note={deltaNote(tile)}
                        tone={tile.tone === 'warn' ? 'warn' : 'default'}
                        onClick={tile.go ? () => go(tile.go as Go) : undefined}
                    />
                </span>
            ))}
        </StatTiles>
    );
}

/* ---------------------------------------------------------------- simple */

function Hint({ children }: { children: ReactNode }) {
    return children ? (
        <p className="mt-2 flex gap-1.5 text-xs text-muted-ink">
            <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{children}</span>
        </p>
    ) : null;
}

function Series({ block }: { block: Extract<Block, { type: 'series' }> }) {
    const has = block.points.some((p) => p.value !== 0);
    const total = block.points.reduce((s, p) => s + p.value, 0);
    const compareTotal = block.hasCompare
        ? block.points.reduce((s, p) => s + (p.compare ?? 0), 0)
        : null;

    return (
        <Panel title={block.title}>
            {has ? (
                <>
                    <AreaChart
                        data={block.points.map((p) => ({
                            label: p.label,
                            value: p.value,
                        }))}
                        title={block.title}
                        format={chartFormat(block.kind)}
                        axisFormat={chartAxis(block.kind)}
                    />
                    {compareTotal !== null && (
                        <p className="mt-2 text-xs text-muted-ink">
                            Total {formatValue(total, block.kind)} against{' '}
                            {formatValue(compareTotal, block.kind)}
                            {block.compareLabel
                                ? ` (${block.compareLabel.toLowerCase()})`
                                : ''}
                            .
                        </p>
                    )}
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
                <p className="py-6 text-center text-sm text-muted-ink">
                    Nothing recorded for this period.
                </p>
            )}
            <Hint>{block.note}</Hint>
        </Panel>
    );
}

function Funnel({ block }: { block: Extract<Block, { type: 'funnel' }> }) {
    const top = Math.max(...block.steps.map((s) => s.sessions), 1);

    return (
        <Panel title={block.title}>
            <ol className="space-y-2">
                {block.steps.map((step) => (
                    <li key={step.key}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="font-medium">{step.label}</span>
                            <span className="tabular-nums">
                                <strong>
                                    {step.sessions.toLocaleString('en-UG')}
                                </strong>
                                {step.rate !== null && (
                                    <span className="ml-2 text-xs text-muted-ink">
                                        {formatValue(step.rate, 'percent')} of
                                        visits
                                    </span>
                                )}
                                {step.drop !== null && step.drop > 0 && (
                                    <span className="ml-2 text-xs text-amber-700">
                                        −{formatValue(step.drop, 'percent')}{' '}
                                        from previous step
                                    </span>
                                )}
                            </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                            <div
                                className="h-full rounded-full bg-navy"
                                style={{
                                    width: `${(step.sessions / top) * 100}%`,
                                }}
                            />
                        </div>
                    </li>
                ))}
            </ol>
            <Hint>{block.note}</Hint>
        </Panel>
    );
}

function Heatmap({ block }: { block: Extract<Block, { type: 'heatmap' }> }) {
    const flat = block.cells.flat();
    const max = Math.max(...flat, 1);

    return (
        <Panel title={block.title}>
            <div className="overflow-x-auto">
                <table className="border-separate border-spacing-0.5 text-[11px]">
                    <thead>
                        <tr>
                            <th />
                            {block.cols.map((c) => (
                                <th
                                    key={c}
                                    className="px-1 font-medium text-muted-ink"
                                >
                                    {c}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {block.rows.map((row, r) => (
                            <tr key={row}>
                                <th className="pr-2 text-left font-medium whitespace-nowrap">
                                    {row}
                                </th>
                                {block.cols.map((c, i) => {
                                    const v = block.cells[r]?.[i] ?? 0;

                                    return (
                                        <td
                                            key={c}
                                            title={`${row}, ${c}: ${formatValue(v, block.money ? 'money' : 'count')}`}
                                            className="h-6 min-w-6 rounded text-center tabular-nums"
                                            style={{
                                                backgroundColor: `rgba(8, 39, 99, ${v === 0 ? 0.04 : 0.12 + (v / max) * 0.8})`,
                                                color:
                                                    v / max > 0.55
                                                        ? '#fff'
                                                        : undefined,
                                            }}
                                        >
                                            {v > 0 && !block.money ? v : ''}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <Hint>{block.note}</Hint>
        </Panel>
    );
}

function Cohort({ block }: { block: Extract<Block, { type: 'cohort' }> }) {
    return (
        <Panel title={block.title}>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead>
                        <tr className="text-muted-ink">
                            <th className="py-1 pr-3 font-medium">Cohort</th>
                            <th className="py-1 pr-3 text-right font-medium">
                                Buyers
                            </th>
                            {block.columns.map((c) => (
                                <th
                                    key={c.key}
                                    className="py-1 pr-2 text-right font-medium"
                                >
                                    {c.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {block.rows.map((row) => (
                            <tr
                                key={String(row.cohort)}
                                className="border-t border-line"
                            >
                                <td className="py-1 pr-3 font-medium">
                                    {row.cohort}
                                </td>
                                <td className="py-1 pr-3 text-right tabular-nums">
                                    {row.size}
                                </td>
                                {block.columns.map((c) => {
                                    const v = row[c.key];

                                    return (
                                        <td
                                            key={c.key}
                                            className="py-1 pr-2 text-right tabular-nums"
                                            style={
                                                typeof v === 'number'
                                                    ? {
                                                          backgroundColor: `rgba(8, 39, 99, ${0.05 + v * 0.6})`,
                                                          color:
                                                              v > 0.6
                                                                  ? '#fff'
                                                                  : undefined,
                                                      }
                                                    : undefined
                                            }
                                        >
                                            {typeof v === 'number'
                                                ? formatValue(v, 'percent')
                                                : ''}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <Hint>{block.note}</Hint>
        </Panel>
    );
}

/** Uganda drawn as a plain grid; no map service is called. */
function Points({ block }: { block: Extract<Block, { type: 'points' }> }) {
    const lat0 = -1.6;
    const lat1 = 4.4;
    const lng0 = 29.5;
    const lng1 = 35.1;
    const w = 320;
    const h = 300;

    return (
        <Panel title={block.title}>
            {block.points.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-ink">
                    No shop has recorded a position yet.
                </p>
            ) : (
                <svg
                    viewBox={`0 0 ${w} ${h}`}
                    role="img"
                    aria-label={`${block.points.length} shops with a recorded position`}
                    className="mx-auto max-h-80 w-full max-w-md rounded-lg bg-page"
                >
                    <rect
                        x="0.5"
                        y="0.5"
                        width={w - 1}
                        height={h - 1}
                        fill="none"
                        stroke="#d6dbe5"
                    />
                    {block.points.map((p) => (
                        <circle
                            key={`${p.label}-${p.lat}-${p.lng}`}
                            cx={((p.lng - lng0) / (lng1 - lng0)) * w}
                            cy={h - ((p.lat - lat0) / (lat1 - lat0)) * h}
                            r="4"
                            fill="#082763"
                            fillOpacity="0.7"
                        >
                            <title>{`${p.label}${p.note ? ` (${p.note})` : ''}`}</title>
                        </circle>
                    ))}
                </svg>
            )}
            <Hint>{block.note}</Hint>
        </Panel>
    );
}

/* ----------------------------------------------------------------- table */

function cell(row: Row, column: Column): ReactNode {
    const value = row[column.key];

    if (column.kind === 'delta') {
        if (typeof value !== 'number') {
            return '–';
        }

        return (
            <span
                className={
                    value > 0
                        ? 'text-green-700'
                        : value < 0
                          ? 'text-red-700'
                          : ''
                }
            >
                {value > 0 ? '▲' : value < 0 ? '▼' : ''}{' '}
                {formatValue(value, 'delta')}
            </span>
        );
    }

    return formatValue(value as number | string | null, column.kind);
}

const PAGE = 15;

function DataGrid({ block }: { block: Extract<Block, { type: 'table' }> }) {
    const [sort, setSort] = useState<{ key: string | null; dir: 1 | -1 }>({
        key: block.sort,
        dir: -1,
    });
    const [q, setQ] = useState('');
    const [page, setPage] = useState(0);

    const rows = useMemo(() => {
        const term = q.trim().toLowerCase();
        let list = block.rows;

        if (term !== '') {
            list = list.filter((row) =>
                block.columns.some((c) =>
                    String(row[c.key] ?? '')
                        .toLowerCase()
                        .includes(term),
                ),
            );
        }

        if (sort.key !== null) {
            const key = sort.key;

            list = [...list].sort((a, b) => {
                const x = a[key];
                const y = b[key];

                if (x === y) {
                    return 0;
                }

                if (x === null || x === undefined) {
                    return 1;
                }

                if (y === null || y === undefined) {
                    return -1;
                }

                return (
                    (typeof x === 'number' && typeof y === 'number'
                        ? x - y
                        : String(x).localeCompare(String(y))) * sort.dir
                );
            });
        }

        return list;
    }, [block, q, sort]);

    const last = Math.max(Math.ceil(rows.length / PAGE) - 1, 0);
    const current = Math.min(page, last);
    const shown = rows.slice(current * PAGE, current * PAGE + PAGE);

    return (
        <Panel
            title={block.title}
            flush
            action={
                block.rows.length > 8 ? (
                    <label className="relative block">
                        <span className="sr-only">Search this table</span>
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-ink"
                        />
                        <input
                            value={q}
                            onChange={(e) => {
                                setQ(e.target.value);
                                setPage(0);
                            }}
                            placeholder="Search rows"
                            className={`${fieldClass} !min-h-9 !w-44 !pl-8 text-xs`}
                        />
                    </label>
                ) : undefined
            }
        >
            {block.rows.length === 0 ? (
                <p className="px-4 pb-4 text-sm text-muted-ink">
                    Nothing to show for this period and these filters.
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-max text-left text-sm">
                        <thead>
                            <tr className="border-y border-line bg-page text-xs text-muted-ink">
                                {block.columns.map((c, i) => (
                                    <th
                                        key={c.key}
                                        scope="col"
                                        aria-sort={
                                            sort.key === c.key
                                                ? sort.dir === 1
                                                    ? 'ascending'
                                                    : 'descending'
                                                : 'none'
                                        }
                                        className={`px-3 py-2 font-medium ${i === 0 ? 'pl-4' : ''} ${c.kind === 'text' ? '' : 'text-right'}`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSort({
                                                    key: c.key,
                                                    dir:
                                                        sort.key === c.key
                                                            ? sort.dir === 1
                                                                ? -1
                                                                : 1
                                                            : -1,
                                                })
                                            }
                                            className="inline-flex items-center gap-1 hover:text-ink"
                                        >
                                            {c.label}
                                            {sort.key === c.key &&
                                                (sort.dir === 1 ? (
                                                    <ArrowUp
                                                        aria-hidden="true"
                                                        className="h-3 w-3"
                                                    />
                                                ) : (
                                                    <ArrowDown
                                                        aria-hidden="true"
                                                        className="h-3 w-3"
                                                    />
                                                ))}
                                        </button>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map((row, i) => (
                                <tr
                                    key={i}
                                    className="border-b border-line last:border-0"
                                >
                                    {block.columns.map((c, n) => (
                                        <td
                                            key={c.key}
                                            className={`px-3 py-2 ${n === 0 ? 'max-w-64 truncate pl-4 font-medium' : ''} ${c.kind === 'text' ? '' : 'text-right tabular-nums'}`}
                                            title={
                                                n === 0
                                                    ? String(row[c.key] ?? '')
                                                    : undefined
                                            }
                                        >
                                            {cell(row, c)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-muted-ink">
                <span>
                    {rows.length === 0
                        ? ''
                        : `${current * PAGE + 1}–${current * PAGE + shown.length} of ${rows.length}`}
                    {block.truncated &&
                        ` (first ${block.rows.length} of ${block.total})`}
                </span>
                {last > 0 && (
                    <span className="flex items-center gap-1">
                        <button
                            type="button"
                            aria-label="Previous page"
                            disabled={current === 0}
                            onClick={() => setPage(current - 1)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-line disabled:opacity-40"
                        >
                            <ChevronLeft
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                        <button
                            type="button"
                            aria-label="Next page"
                            disabled={current === last}
                            onClick={() => setPage(current + 1)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-line disabled:opacity-40"
                        >
                            <ChevronRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                    </span>
                )}
            </div>
            {block.note && (
                <div className="px-4 pb-3">
                    <Hint>{block.note}</Hint>
                </div>
            )}
        </Panel>
    );
}

/* --------------------------------------------------------------- the lot */

/** Draws the blocks every section shares. The rest (insights, settings, exports…) are handled by the caller. */
export function SharedBlock({
    block,
    go,
}: {
    block: Block;
    go: Navigate;
}): ReactNode {
    switch (block.type) {
        case 'note':
            return (
                <div
                    className={`rounded-xl border px-4 py-3 text-sm ${noteTone[block.tone] ?? noteTone.info}`}
                    role="note"
                >
                    {block.title && (
                        <strong className="mr-1">{block.title}.</strong>
                    )}
                    {block.text}
                </div>
            );
        case 'unavailable':
            return (
                <Panel title={block.title}>
                    <p className="rounded-lg border border-dashed border-line bg-page px-4 py-6 text-center text-sm text-muted-ink">
                        <strong className="block text-ink">
                            Not available yet
                        </strong>
                        {block.text}
                    </p>
                </Panel>
            );
        case 'summary':
            return (
                <Panel title={block.title}>
                    {block.lines && (
                        <ul className="list-disc space-y-1 pl-5 text-sm">
                            {block.lines.map((l) => (
                                <li key={l}>{l}</li>
                            ))}
                        </ul>
                    )}
                    {block.items && (
                        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                            {block.items.map((i) => (
                                <div
                                    key={i.label}
                                    className="flex justify-between gap-3 border-b border-line py-1"
                                >
                                    <dt className="text-muted-ink">
                                        {i.label}
                                    </dt>
                                    <dd
                                        className={`text-right font-medium ${i.tone === 'warn' ? 'text-amber-700' : i.tone === 'good' ? 'text-green-700' : ''}`}
                                    >
                                        {i.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </Panel>
            );
        case 'attention':
            return (
                <Panel title={block.title}>
                    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {block.items.map((i) => (
                            <li key={i.label}>
                                <button
                                    type="button"
                                    disabled={!i.go}
                                    onClick={() => i.go && go(i.go)}
                                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm ${i.value > 0 ? 'border-amber-200 bg-amber-50' : 'border-line bg-white'}`}
                                >
                                    <span>{i.label}</span>
                                    <strong className="tabular-nums">
                                        {i.value}
                                    </strong>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <Hint>{block.note}</Hint>
                </Panel>
            );
        case 'bars':
            return (
                <Panel title={block.title}>
                    {block.items.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted-ink">
                            Nothing to show for this period.
                        </p>
                    ) : (
                        <RankBars
                            rows={block.items}
                            format={chartFormat(block.kind)}
                        />
                    )}
                    <Hint>{block.note}</Hint>
                </Panel>
            );
        case 'series':
            return <Series block={block} />;
        case 'table':
            return <DataGrid block={block} />;
        case 'funnel':
            return <Funnel block={block} />;
        case 'heatmap':
            return <Heatmap block={block} />;
        case 'cohort':
            return <Cohort block={block} />;
        case 'points':
            return <Points block={block} />;
        default:
            return null;
    }
}

export { card };
