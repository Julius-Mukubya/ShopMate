import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { chartAxis, chartFormat } from './format';

/* Analytical charts drawn as plain SVG, so no chart library is needed. They measure the space they are given. */

export const COLORS = [
    '#082763',
    '#3b82f6',
    '#0d9488',
    '#d97706',
    '#e11d48',
    '#7c3aed',
    '#65a30d',
    '#475569',
];
export const OTHER_COLOR = '#94a3b8';
const COMPARE_COLOR = '#94a3b8';

function useWidth(initial = 640) {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(initial);

    useEffect(() => {
        const element = ref.current;

        if (!element) {
            return;
        }

        setWidth(Math.round(element.getBoundingClientRect().width) || initial);
        const observer = new ResizeObserver(([entry]) =>
            setWidth(Math.round(entry.contentRect.width) || initial),
        );
        observer.observe(element);

        return () => observer.disconnect();
    }, [initial]);

    return [ref, width] as const;
}

function niceMax(value: number): number {
    if (value <= 0) {
        return 1;
    }

    const power = 10 ** Math.floor(Math.log10(value));
    const fraction = value / power;
    const step =
        fraction <= 1
            ? 1
            : fraction <= 2
              ? 2
              : fraction <= 2.5
                ? 2.5
                : fraction <= 5
                  ? 5
                  : 10;

    return step * power;
}

const ticks = (max: number, count = 4) =>
    Array.from({ length: count + 1 }, (_, i) => (max / count) * i);

function Legend({
    items,
}: {
    items: { label: string; color: string; dashed?: boolean }[];
}) {
    return (
        <ul className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-ink">
            {items.map((i) => (
                <li key={i.label} className="flex items-center gap-1.5">
                    <span
                        aria-hidden="true"
                        className="inline-block h-0.5 w-4"
                        style={{
                            backgroundColor: i.dashed ? undefined : i.color,
                            borderTop: i.dashed
                                ? `2px dashed ${i.color}`
                                : undefined,
                            height: i.dashed ? 0 : undefined,
                        }}
                    />
                    {i.label}
                </li>
            ))}
        </ul>
    );
}

function Tip({
    left,
    top,
    width,
    children,
}: {
    left: number;
    top: number;
    width: number;
    children: ReactNode;
}) {
    const right = left > width * 0.6;

    return (
        <div
            role="status"
            className="pointer-events-none absolute z-10 max-w-56 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs shadow-md"
            style={{
                top: Math.max(top, 0),
                left: right ? undefined : left + 12,
                right: right ? width - left + 12 : undefined,
            }}
        >
            {children}
        </div>
    );
}

/* ------------------------------------------------------------------ line */

export type LinePoint = {
    label: string;
    value: number;
    compare?: number | null;
};

export function LineChart({
    points,
    kind,
    unit,
    xTitle,
    compareLabel,
    label,
}: {
    points: LinePoint[];
    kind: string;
    /** What the vertical axis measures, such as "Merchandise value (UGX)". */
    unit: string;
    xTitle: string;
    compareLabel: string | null;
    label: string;
}) {
    const [ref, width] = useWidth();
    const [active, setActive] = useState<number | null>(null);
    const narrow = width < 480;
    const height = narrow ? 220 : 280;
    const m = { top: 12, right: 12, bottom: 34, left: narrow ? 44 : 56 };
    const iw = Math.max(width - m.left - m.right, 10);
    const ih = height - m.top - m.bottom;
    const hasCompare =
        compareLabel !== null && points.some((p) => p.compare != null);
    const max = niceMax(
        Math.max(
            ...points.map((p) =>
                Math.max(p.value, hasCompare ? (p.compare ?? 0) : 0),
            ),
            1,
        ),
    );
    const x = (i: number) =>
        m.left +
        (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = (v: number) => m.top + ih - (v / max) * ih;
    const path = (pick: (p: LinePoint) => number | null | undefined) => {
        let d = '';
        let pen = false;

        points.forEach((p, i) => {
            const v = pick(p);

            if (v == null) {
                pen = false;

                return;
            }

            d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
            pen = true;
        });

        return d;
    };
    const every = Math.max(1, Math.ceil(points.length / (narrow ? 4 : 8)));
    const fmt = chartFormat(kind);
    const axis = chartAxis(kind);
    const p = active !== null ? points[active] : null;

    return (
        <div ref={ref} className="relative">
            <Legend
                items={[
                    { label: 'Selected period', color: COLORS[0] },
                    ...(hasCompare
                        ? [
                              {
                                  label: compareLabel ?? 'Comparison',
                                  color: COMPARE_COLOR,
                                  dashed: true,
                              },
                          ]
                        : []),
                ]}
            />
            <svg
                className="block max-w-full"
                role="img"
                aria-label={label}
                width={width}
                height={height}
                onPointerLeave={() => setActive(null)}
                onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const rel = (e.clientX - rect.left - m.left) / iw;

                    setActive(
                        Math.min(
                            points.length - 1,
                            Math.max(0, Math.round(rel * (points.length - 1))),
                        ),
                    );
                }}
            >
                <text x={m.left} y={9} fontSize="10" fill="#64748b">
                    {unit}
                </text>
                {ticks(max).map((t) => (
                    <g key={t}>
                        <line
                            x1={m.left}
                            x2={width - m.right}
                            y1={y(t)}
                            y2={y(t)}
                            stroke="#e2e8f0"
                        />
                        <text
                            x={m.left - 6}
                            y={y(t) + 3}
                            textAnchor="end"
                            fontSize="10"
                            fill="#64748b"
                        >
                            {axis(t)}
                        </text>
                    </g>
                ))}
                {points.map((pt, i) =>
                    i % every === 0 ? (
                        <text
                            key={pt.label}
                            x={x(i)}
                            y={height - 16}
                            textAnchor={
                                i === 0
                                    ? 'start'
                                    : i === points.length - 1
                                      ? 'end'
                                      : 'middle'
                            }
                            fontSize="10"
                            fill="#64748b"
                        >
                            {pt.label}
                        </text>
                    ) : null,
                )}
                <text
                    x={m.left + iw / 2}
                    y={height - 3}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#64748b"
                >
                    {xTitle}
                </text>
                {hasCompare && (
                    <path
                        d={path((pt) => pt.compare)}
                        fill="none"
                        stroke={COMPARE_COLOR}
                        strokeWidth="2"
                        strokeDasharray="5 4"
                    />
                )}
                <path
                    d={`${path((pt) => pt.value)}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`}
                    fill={COLORS[0]}
                    opacity="0.07"
                />
                <path
                    d={path((pt) => pt.value)}
                    fill="none"
                    stroke={COLORS[0]}
                    strokeWidth="2.25"
                    strokeLinejoin="round"
                />
                {points.length <= 45 &&
                    points.map((pt, i) => (
                        <circle
                            key={pt.label}
                            cx={x(i)}
                            cy={y(pt.value)}
                            r={active === i ? 4.5 : 2.5}
                            fill={COLORS[0]}
                        />
                    ))}
                {active !== null && (
                    <line
                        x1={x(active)}
                        x2={x(active)}
                        y1={m.top}
                        y2={m.top + ih}
                        stroke="#94a3b8"
                        strokeDasharray="3 3"
                    />
                )}
            </svg>
            {p && active !== null && (
                <Tip left={x(active)} top={m.top + 18} width={width}>
                    <strong>{p.label}</strong>
                    <div>
                        {unit.split(' (')[0]}: <b>{fmt(p.value)}</b>
                    </div>
                    {hasCompare && p.compare != null && (
                        <div className="text-muted-ink">
                            {compareLabel}: {fmt(p.compare)}
                        </div>
                    )}
                </Tip>
            )}
        </div>
    );
}

/* ------------------------------------------------------------- bar chart */

export type BarItem = { label: string; value: number; note?: string };

/** Horizontal bars for comparing entities, with a value axis, gridlines and tooltips. */
export function BarChart({
    items,
    kind,
    unit,
    label,
    highlight,
}: {
    items: BarItem[];
    kind: string;
    unit: string;
    label: string;
    highlight?: string[];
}) {
    const [ref, width] = useWidth();
    const [active, setActive] = useState<number | null>(null);
    const narrow = width < 480;
    const row = 30;
    const m = {
        top: 16,
        right: 56,
        bottom: 26,
        left: narrow ? Math.min(110, width * 0.33) : Math.min(190, width * 0.3),
    };
    const height = m.top + m.bottom + items.length * row;
    const iw = Math.max(width - m.left - m.right, 10);
    const max = niceMax(Math.max(...items.map((i) => i.value), 1));
    const fmt = chartFormat(kind);
    const axis = chartAxis(kind);
    const cut = narrow ? 14 : 26;

    return (
        <div ref={ref} className="relative">
            <svg
                className="block max-w-full"
                role="img"
                aria-label={label}
                width={width}
                height={height}
                onPointerLeave={() => setActive(null)}
            >
                <text x={m.left} y={9} fontSize="10" fill="#64748b">
                    {unit}
                </text>
                {ticks(max).map((t) => (
                    <g key={t}>
                        <line
                            x1={m.left + (t / max) * iw}
                            x2={m.left + (t / max) * iw}
                            y1={m.top}
                            y2={height - m.bottom}
                            stroke="#e2e8f0"
                        />
                        <text
                            x={m.left + (t / max) * iw}
                            y={height - 10}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#64748b"
                        >
                            {axis(t)}
                        </text>
                    </g>
                ))}
                {items.map((item, i) => {
                    const on = highlight?.includes(item.label) ?? false;
                    const w = (item.value / max) * iw;
                    const yy = m.top + i * row;

                    return (
                        <g
                            key={item.label}
                            onPointerEnter={() => setActive(i)}
                            opacity={active === null || active === i ? 1 : 0.65}
                        >
                            <rect
                                x={0}
                                y={yy}
                                width={width}
                                height={row}
                                fill="transparent"
                            />
                            <text
                                x={m.left - 8}
                                y={yy + row / 2 + 3.5}
                                textAnchor="end"
                                fontSize="11"
                                fill="#0f172a"
                            >
                                {item.label.length > cut
                                    ? `${item.label.slice(0, cut - 1)}…`
                                    : item.label}
                                <title>{item.label}</title>
                            </text>
                            <rect
                                x={m.left}
                                y={yy + 5}
                                width={Math.max(w, item.value > 0 ? 2 : 0)}
                                height={row - 10}
                                rx="3"
                                fill={on ? COLORS[1] : COLORS[0]}
                            />
                            <text
                                x={m.left + w + 6}
                                y={yy + row / 2 + 3.5}
                                fontSize="10.5"
                                fill="#334155"
                            >
                                {axis(item.value)}
                            </text>
                        </g>
                    );
                })}
            </svg>
            {active !== null && items[active] && (
                <Tip
                    left={m.left + (items[active].value / max) * iw}
                    top={m.top + active * row - 4}
                    width={width}
                >
                    <strong>{items[active].label}</strong>
                    <div>
                        {unit.split(' (')[0]}: <b>{fmt(items[active].value)}</b>
                    </div>
                    {items[active].note && (
                        <div className="text-muted-ink">
                            {items[active].note}
                        </div>
                    )}
                </Tip>
            )}
        </div>
    );
}

/* ---------------------------------------------------------- column chart */

/** Vertical columns for values in a natural order, such as hours of the day or days of the week. */
export function ColumnChart({
    items,
    kind,
    unit,
    xTitle,
    label,
}: {
    items: BarItem[];
    kind: string;
    unit: string;
    xTitle: string;
    label: string;
}) {
    const [ref, width] = useWidth();
    const [active, setActive] = useState<number | null>(null);
    const narrow = width < 480;
    const height = narrow ? 210 : 270;
    const m = { top: 14, right: 10, bottom: 38, left: narrow ? 40 : 52 };
    const iw = Math.max(width - m.left - m.right, 10);
    const ih = height - m.top - m.bottom;
    const max = niceMax(Math.max(...items.map((i) => i.value), 1));
    const slot = iw / items.length;
    const every = Math.max(1, Math.ceil(items.length / (narrow ? 6 : 14)));
    const fmt = chartFormat(kind);
    const axis = chartAxis(kind);
    const peak = Math.max(...items.map((i) => i.value));

    return (
        <div ref={ref} className="relative">
            <svg
                className="block max-w-full"
                role="img"
                aria-label={label}
                width={width}
                height={height}
                onPointerLeave={() => setActive(null)}
            >
                <text x={m.left} y={9} fontSize="10" fill="#64748b">
                    {unit}
                </text>
                {ticks(max).map((t) => (
                    <g key={t}>
                        <line
                            x1={m.left}
                            x2={width - m.right}
                            y1={m.top + ih - (t / max) * ih}
                            y2={m.top + ih - (t / max) * ih}
                            stroke="#e2e8f0"
                        />
                        <text
                            x={m.left - 6}
                            y={m.top + ih - (t / max) * ih + 3}
                            textAnchor="end"
                            fontSize="10"
                            fill="#64748b"
                        >
                            {axis(t)}
                        </text>
                    </g>
                ))}
                {items.map((item, i) => {
                    const h = (item.value / max) * ih;

                    return (
                        <g key={item.label} onPointerEnter={() => setActive(i)}>
                            <rect
                                x={m.left + i * slot}
                                y={m.top}
                                width={slot}
                                height={ih}
                                fill="transparent"
                            />
                            <rect
                                x={m.left + i * slot + slot * 0.12}
                                y={m.top + ih - h}
                                width={Math.max(slot * 0.76, 1)}
                                height={h}
                                rx="2"
                                fill={
                                    item.value === peak && peak > 0
                                        ? COLORS[0]
                                        : COLORS[1]
                                }
                                opacity={
                                    active === null || active === i ? 1 : 0.6
                                }
                            />
                            {i % every === 0 && (
                                <text
                                    x={m.left + i * slot + slot / 2}
                                    y={height - 22}
                                    textAnchor="middle"
                                    fontSize="10"
                                    fill="#64748b"
                                >
                                    {item.label}
                                </text>
                            )}
                        </g>
                    );
                })}
                <text
                    x={m.left + iw / 2}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#64748b"
                >
                    {xTitle}
                </text>
            </svg>
            {active !== null && items[active] && (
                <Tip
                    left={m.left + active * slot + slot / 2}
                    top={m.top}
                    width={width}
                >
                    <strong>{items[active].label}</strong>
                    <div>
                        {unit.split(' (')[0]}: <b>{fmt(items[active].value)}</b>
                    </div>
                </Tip>
            )}
        </div>
    );
}

/* -------------------------------------------------------------- doughnut */

export type Slice = { label: string; value: number; color: string };

export function Doughnut({
    slices,
    kind,
    unit,
    label,
}: {
    slices: Slice[];
    kind: string;
    unit: string;
    label: string;
}) {
    const [active, setActive] = useState<number | null>(null);
    const total = slices.reduce((s, x) => s + x.value, 0);
    const fmt = chartFormat(kind);
    const size = 190;
    const r = 78;
    const inner = 50;
    const c = size / 2;
    let angle = -Math.PI / 2;
    const arcs = slices.map((s) => {
        const sweep = total > 0 ? (s.value / total) * Math.PI * 2 : 0;
        const a0 = angle;
        const a1 = angle + sweep;

        angle = a1;

        const large = sweep > Math.PI ? 1 : 0;
        const p = (rad: number, a: number) =>
            `${(c + rad * Math.cos(a)).toFixed(2)},${(c + rad * Math.sin(a)).toFixed(2)}`;

        return sweep >= Math.PI * 2 - 1e-6
            ? `M${p(r, 0)}A${r},${r} 0 1 1 ${p(r, Math.PI)}A${r},${r} 0 1 1 ${p(r, 0)}M${p(inner, 0)}A${inner},${inner} 0 1 0 ${p(inner, Math.PI)}A${inner},${inner} 0 1 0 ${p(inner, 0)}Z`
            : `M${p(r, a0)}A${r},${r} 0 ${large} 1 ${p(r, a1)}L${p(inner, a1)}A${inner},${inner} 0 ${large} 0 ${p(inner, a0)}Z`;
    });
    const shown = active !== null ? slices[active] : null;

    return (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <div className="relative shrink-0">
                <svg
                    className="block max-w-full"
                    role="img"
                    aria-label={label}
                    width={size}
                    height={size}
                    viewBox={`0 0 ${size} ${size}`}
                    onPointerLeave={() => setActive(null)}
                >
                    {slices.map((s, i) => (
                        <path
                            key={s.label}
                            d={arcs[i]}
                            fillRule="evenodd"
                            fill={s.color}
                            stroke="#fff"
                            strokeWidth="1.5"
                            opacity={active === null || active === i ? 1 : 0.55}
                            onPointerEnter={() => setActive(i)}
                        >
                            <title>{`${s.label}: ${fmt(s.value)}`}</title>
                        </path>
                    ))}
                    <text
                        x={c}
                        y={c - 4}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748b"
                    >
                        {shown ? shown.label.slice(0, 16) : 'Total'}
                    </text>
                    <text
                        x={c}
                        y={c + 12}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="600"
                        fill="#0f172a"
                    >
                        {shown
                            ? `${((shown.value / total) * 100).toFixed(1)}%`
                            : chartAxis(kind)(total)}
                    </text>
                </svg>
            </div>
            <div className="min-w-0 flex-1 self-stretch">
                <p className="mb-1 text-xs text-muted-ink">{unit}</p>
                <ul className="space-y-1 text-sm">
                    {slices.map((s, i) => (
                        <li
                            key={s.label}
                            onPointerEnter={() => setActive(i)}
                            onPointerLeave={() => setActive(null)}
                            className={`flex items-center justify-between gap-3 rounded px-1.5 py-0.5 ${active === i ? 'bg-page' : ''}`}
                        >
                            <span className="flex min-w-0 items-center gap-2">
                                <span
                                    aria-hidden="true"
                                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                                    style={{ backgroundColor: s.color }}
                                />
                                <span className="truncate">{s.label}</span>
                            </span>
                            <span className="shrink-0 tabular-nums">
                                {fmt(s.value)}
                                <span className="ml-2 text-xs text-muted-ink">
                                    {total > 0
                                        ? `${((s.value / total) * 100).toFixed(1)}%`
                                        : ''}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------- funnel */

export type FunnelStep = {
    label: string;
    value: number;
    rate: number | null;
    drop: number | null;
};

/** A funnel: each step is a centred bar, narrower as fewer visitors reach it. */
export function FunnelChart({
    steps,
    label,
}: {
    steps: FunnelStep[];
    label: string;
}) {
    const [ref, width] = useWidth();
    const row = 44;
    const top = Math.max(...steps.map((s) => s.value), 1);
    const height = steps.length * row + 4;
    const narrow = width < 480;
    const maxBar = width - (narrow ? 20 : 40);

    return (
        <div ref={ref}>
            <svg
                className="block max-w-full"
                role="img"
                aria-label={label}
                width={width}
                height={height}
            >
                {steps.map((s, i) => {
                    const w = Math.max(
                        (s.value / top) * maxBar,
                        s.value > 0 ? 6 : 0,
                    );
                    const x = (width - w) / 2;
                    const yy = i * row + 2;

                    return (
                        <g key={s.label}>
                            <rect
                                x={x}
                                y={yy}
                                width={w}
                                height={row - 8}
                                rx="4"
                                fill={COLORS[0]}
                                opacity={
                                    1 - i * (0.55 / Math.max(steps.length, 1))
                                }
                            />
                            <text
                                x={w > 190 ? width / 2 : x + w + 8}
                                y={yy + (row - 8) / 2 + 4}
                                textAnchor={w > 190 ? 'middle' : 'start'}
                                fontSize="12"
                                fill={w > 190 ? '#fff' : '#0f172a'}
                            >
                                {s.label}: {s.value.toLocaleString('en-UG')}
                                {s.rate !== null
                                    ? ` (${(s.rate * 100).toFixed(1)}%)`
                                    : ''}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}
