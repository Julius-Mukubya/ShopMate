import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';

/* Small charts drawn as plain SVG, so no chart library is needed. */

type Point = [number, number];

/** A smooth curve that never overshoots the data. */
function smooth(points: Point[]): string {
    const count = points.length;

    if (count === 0) {
        return '';
    }

    if (count < 3) {
        return `M${points.map(([x, y]) => `${x},${y}`).join('L')}`;
    }

    const widths: number[] = [];
    const slopes: number[] = [];

    for (let i = 0; i < count - 1; i++) {
        const width = points[i + 1][0] - points[i][0];
        widths.push(width);
        slopes.push((points[i + 1][1] - points[i][1]) / width);
    }

    const tangents = [slopes[0]];

    for (let i = 1; i < count - 1; i++) {
        if (slopes[i - 1] * slopes[i] <= 0) {
            tangents.push(0);
        } else {
            const common = widths[i - 1] + widths[i];
            tangents.push(
                (3 * common) /
                    ((common + widths[i]) / slopes[i - 1] +
                        (common + widths[i - 1]) / slopes[i]),
            );
        }
    }

    tangents.push(slopes[count - 2]);

    let path = `M${points[0][0]},${points[0][1]}`;

    for (let i = 0; i < count - 1; i++) {
        const step = widths[i] / 3;
        path += `C${points[i][0] + step},${points[i][1] + tangents[i] * step} ${points[i + 1][0] - step},${points[i + 1][1] - tangents[i + 1] * step} ${points[i + 1][0]},${points[i + 1][1]}`;
    }

    return path;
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

/** The width an element is given, kept up to date as the window changes. */
function useWidth(initial: number) {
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

export type ChartDatum = { label: string; value: number };

/** A line and area chart that stays readable on a phone. */
export function AreaChart({
    data,
    title,
    format,
    axisFormat,
    color = '#082763',
}: {
    data: ChartDatum[];
    title: string;
    /** Text for the hover card, such as "UGX 450,000". */
    format: (value: number) => string;
    /** Short text for the side scale, such as "UGX 450K". */
    axisFormat: (value: number) => string;
    color?: string;
}) {
    const [ref, width] = useWidth(640);
    const [active, setActive] = useState<number | null>(null);
    const gradient = useId();
    const narrow = width < 480;
    const height = narrow ? 200 : 260;
    const margin = {
        top: 14,
        right: narrow ? 10 : 14,
        bottom: 28,
        left: narrow ? 38 : 46,
    };
    const innerWidth = Math.max(width - margin.left - margin.right, 10);
    const innerHeight = height - margin.top - margin.bottom;
    const top = niceMax(Math.max(...data.map((datum) => datum.value), 1));
    const x = (index: number) =>
        margin.left +
        (data.length === 1
            ? innerWidth / 2
            : (index / (data.length - 1)) * innerWidth);
    const y = (value: number) =>
        margin.top + innerHeight - (value / top) * innerHeight;
    const points: Point[] = data.map((datum, index) => [
        x(index),
        y(datum.value),
    ]);
    const line = smooth(points);
    const area = `${line}L${x(data.length - 1)},${margin.top + innerHeight}L${x(0)},${margin.top + innerHeight}Z`;
    const ticks = [0, 1, 2, 3, 4].map((step) => (top / 4) * step);
    // Enough room between labels that none of them touch.
    const every = Math.max(
        1,
        Math.ceil(data.length / Math.floor(innerWidth / 58)),
    );

    const pick = (event: PointerEvent<SVGSVGElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const position = event.clientX - box.left - margin.left;
        const index = Math.round((position / innerWidth) * (data.length - 1));
        setActive(Math.min(Math.max(index, 0), data.length - 1));
    };

    const move = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const direction = event.key === 'ArrowRight' ? 1 : -1;
            setActive((current) =>
                Math.min(
                    Math.max(
                        (current ?? (direction === 1 ? -1 : data.length)) +
                            direction,
                        0,
                    ),
                    data.length - 1,
                ),
            );
        } else if (event.key === 'Escape') {
            setActive(null);
        }
    };

    const shown = active === null ? null : data[active];
    const hoverLeft =
        active === null ? 0 : Math.min(Math.max(x(active), 70), width - 70);

    return (
        <div
            ref={ref}
            className="relative focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            tabIndex={0}
            role="group"
            aria-label={`${title}. Use the left and right arrow keys to read each point.`}
            onKeyDown={move}
            onBlur={() => setActive(null)}
        >
            <svg
                width={width}
                height={height}
                role="img"
                aria-label={title}
                className="block touch-pan-y select-none"
                onPointerMove={pick}
                onPointerDown={pick}
                onPointerLeave={() => setActive(null)}
            >
                <defs>
                    <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={color} stopOpacity=".22" />
                        <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                </defs>
                {ticks.map((tick) => (
                    <g key={tick}>
                        <line
                            x1={margin.left}
                            x2={width - margin.right}
                            y1={y(tick)}
                            y2={y(tick)}
                            stroke="#e2e8f0"
                            strokeDasharray={tick === 0 ? undefined : '3 4'}
                        />
                        <text
                            x={margin.left - 8}
                            y={y(tick) + 4}
                            textAnchor="end"
                            className="fill-muted-ink text-[11px]"
                        >
                            {axisFormat(tick)}
                        </text>
                    </g>
                ))}
                {data.map(
                    (datum, index) =>
                        index % every === 0 && (
                            <text
                                key={datum.label + index}
                                x={x(index)}
                                y={height - 8}
                                textAnchor="middle"
                                className="fill-muted-ink text-[11px]"
                            >
                                {datum.label}
                            </text>
                        ),
                )}
                <path d={area} fill={`url(#${gradient})`} />
                <path
                    d={line}
                    fill="none"
                    stroke={color}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                {active !== null && (
                    <g>
                        <line
                            x1={x(active)}
                            x2={x(active)}
                            y1={margin.top}
                            y2={margin.top + innerHeight}
                            stroke={color}
                            strokeOpacity=".35"
                        />
                        <circle
                            cx={x(active)}
                            cy={y(data[active].value)}
                            r={5}
                            fill="#fff"
                            stroke={color}
                            strokeWidth={3}
                        />
                    </g>
                )}
            </svg>
            {shown && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
                    style={{ left: hoverLeft }}
                >
                    <span className="block text-white/70">{shown.label}</span>
                    <span className="font-semibold">{format(shown.value)}</span>
                </div>
            )}
            <div className="sr-only">
                <table>
                    <caption>{title}</caption>
                    <tbody>
                        {data.map((datum, index) => (
                            <tr key={datum.label + index}>
                                <th scope="row">{datum.label}</th>
                                <td>{format(datum.value)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/** Averages long series into a few steps, so a small line shows the trend. */
function thin(values: number[], target: number): number[] {
    if (values.length <= target) {
        return values;
    }

    const size = values.length / target;

    return Array.from({ length: target }, (_, index) => {
        const part = values.slice(
            Math.floor(index * size),
            Math.max(
                Math.floor((index + 1) * size),
                Math.floor(index * size) + 1,
            ),
        );

        return part.reduce((sum, value) => sum + value, 0) / part.length;
    });
}

/** A tiny trend line for a summary card. */
export function Sparkline({
    values: all,
    color = '#082763',
}: {
    values: number[];
    color?: string;
}) {
    const values = thin(all, 10);
    const width = 84;
    const height = 30;
    const peak = Math.max(...values, 1);
    const low = Math.min(...values, 0);
    const span = Math.max(peak - low, 1);
    const points: Point[] = values.map((value, index) => [
        2 + (index / Math.max(values.length - 1, 1)) * (width - 4),
        height - 3 - ((value - low) / span) * (height - 8),
    ]);

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
            className="shrink-0"
        >
            <path
                d={smooth(points)}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export type Segment = { label: string; value: number; color: string };

/** A ring that shows how a total is shared. */
export function Donut({
    segments,
    children,
    size = 168,
}: {
    segments: Segment[];
    /** Shown in the middle. */
    children?: ReactNode;
    size?: number;
}) {
    const total =
        segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
    const stroke = 22;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
        <div
            className="relative shrink-0"
            style={{ width: size, height: size }}
        >
            <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                role="img"
                aria-label={segments
                    .map(
                        (segment) =>
                            `${segment.label} ${Math.round((segment.value / total) * 100)} percent`,
                    )
                    .join(', ')}
                className="-rotate-90"
            >
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth={stroke}
                />
                {segments.map((segment) => {
                    const length = (segment.value / total) * circumference;
                    const circle = (
                        <circle
                            key={segment.label}
                            cx={size / 2}
                            cy={size / 2}
                            r={radius}
                            fill="none"
                            stroke={segment.color}
                            strokeWidth={stroke}
                            strokeDasharray={`${Math.max(length - 3, 0)} ${circumference}`}
                            strokeDashoffset={-offset}
                            strokeLinecap="butt"
                        />
                    );
                    offset += length;

                    return circle;
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                {children}
            </div>
        </div>
    );
}

/** One bar split into coloured parts. */
export function SplitBar({ segments }: { segments: Segment[] }) {
    const total =
        segments.reduce((sum, segment) => sum + segment.value, 0) || 1;

    return (
        <div
            role="img"
            aria-label={segments
                .map((segment) => `${segment.label} ${segment.value}`)
                .join(', ')}
            className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-line"
        >
            {segments.map((segment) => (
                <span
                    key={segment.label}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    style={{
                        width: `${(segment.value / total) * 100}%`,
                        backgroundColor: segment.color,
                    }}
                />
            ))}
        </div>
    );
}

export type BarDatum = { label: string; a: number; b: number };

/** Bars with two parts stacked, such as direct and broker sales. */
export function StackedBars({
    data,
    title,
    aLabel,
    bLabel,
    aColor = '#082763',
    bColor = '#009afa',
    format,
    axisFormat,
}: {
    data: BarDatum[];
    title: string;
    aLabel: string;
    bLabel: string;
    aColor?: string;
    bColor?: string;
    format: (value: number) => string;
    axisFormat: (value: number) => string;
}) {
    const [ref, width] = useWidth(640);
    const [active, setActive] = useState<number | null>(null);
    const narrow = width < 480;
    const height = narrow ? 200 : 250;
    const margin = { top: 12, right: 8, bottom: 28, left: narrow ? 38 : 46 };
    const innerWidth = Math.max(width - margin.left - margin.right, 10);
    const innerHeight = height - margin.top - margin.bottom;
    const top = niceMax(Math.max(...data.map((datum) => datum.a + datum.b), 1));
    const slot = innerWidth / Math.max(data.length, 1);
    const bar = Math.max(Math.min(slot * 0.66, 34), 2);
    const y = (value: number) =>
        margin.top + innerHeight - (value / top) * innerHeight;
    const every = Math.ceil(data.length / (narrow ? 6 : 10));
    const current = active === null ? null : data[active];

    return (
        <div ref={ref} className="w-full">
            <p className="mb-2 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-ink">
                {current ? (
                    <>
                        <strong className="text-ink">{current.label}</strong>
                        <span>
                            <i
                                className="mr-1 inline-block h-2 w-2 rounded-full"
                                style={{ background: aColor }}
                            />
                            {aLabel} {format(current.a)}
                        </span>
                        <span>
                            <i
                                className="mr-1 inline-block h-2 w-2 rounded-full"
                                style={{ background: bColor }}
                            />
                            {bLabel} {format(current.b)}
                        </span>
                    </>
                ) : (
                    <>
                        <span>
                            <i
                                className="mr-1 inline-block h-2 w-2 rounded-full"
                                style={{ background: aColor }}
                            />
                            {aLabel}
                        </span>
                        <span>
                            <i
                                className="mr-1 inline-block h-2 w-2 rounded-full"
                                style={{ background: bColor }}
                            />
                            {bLabel}
                        </span>
                    </>
                )}
            </p>
            <svg
                width={width}
                height={height}
                role="img"
                aria-label={title}
                onPointerLeave={() => setActive(null)}
            >
                {[0, 0.25, 0.5, 0.75, 1].map((step) => (
                    <g key={step}>
                        <line
                            x1={margin.left}
                            x2={width - margin.right}
                            y1={y(top * step)}
                            y2={y(top * step)}
                            stroke="#e2e8f0"
                            strokeDasharray={step === 0 ? undefined : '3 4'}
                        />
                        <text
                            x={margin.left - 6}
                            y={y(top * step) + 4}
                            textAnchor="end"
                            fontSize="11"
                            fill="#64748b"
                        >
                            {axisFormat(top * step)}
                        </text>
                    </g>
                ))}
                {data.map((datum, index) => {
                    const x = margin.left + slot * index + (slot - bar) / 2;
                    const aHeight = (datum.a / top) * innerHeight;
                    const bHeight = (datum.b / top) * innerHeight;

                    return (
                        <g
                            key={index}
                            onPointerEnter={() => setActive(index)}
                            onPointerDown={() => setActive(index)}
                        >
                            <rect
                                x={margin.left + slot * index}
                                y={margin.top}
                                width={slot}
                                height={innerHeight}
                                fill="transparent"
                            />
                            <rect
                                x={x}
                                y={y(0) - aHeight}
                                width={bar}
                                height={aHeight}
                                fill={aColor}
                                opacity={
                                    active === null || active === index
                                        ? 1
                                        : 0.45
                                }
                            />
                            <rect
                                x={x}
                                y={y(0) - aHeight - bHeight}
                                width={bar}
                                height={bHeight}
                                rx={bar > 6 ? 2 : 0}
                                fill={bColor}
                                opacity={
                                    active === null || active === index
                                        ? 1
                                        : 0.45
                                }
                            />
                            {index % every === 0 && (
                                <text
                                    x={x + bar / 2}
                                    y={height - 8}
                                    textAnchor="middle"
                                    fontSize="11"
                                    fill="#64748b"
                                >
                                    {datum.label}
                                </text>
                            )}
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

/** Horizontal bars for a short ranked list. */
export function RankBars({
    rows,
    format,
    color = '#082763',
}: {
    rows: { label: string; value: number; note?: string }[];
    format: (value: number) => string;
    color?: string;
}) {
    const max = Math.max(...rows.map((row) => row.value), 1);

    return (
        <ul className="space-y-3">
            {rows.map((row) => (
                <li key={row.label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium">
                            {row.label}
                        </span>
                        <span className="shrink-0 font-semibold">
                            {format(row.value)}
                        </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                        <div
                            className="h-full rounded-full"
                            style={{
                                width: `${(row.value / max) * 100}%`,
                                backgroundColor: color,
                            }}
                        />
                    </div>
                    {row.note && (
                        <p className="mt-0.5 text-xs text-muted-ink">
                            {row.note}
                        </p>
                    )}
                </li>
            ))}
        </ul>
    );
}
