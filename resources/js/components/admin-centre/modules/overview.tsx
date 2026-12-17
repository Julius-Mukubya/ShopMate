import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    card,
    count,
    relative,
    Status,
    useCentre,
} from '@/components/admin-centre/kit';
import { useLiveTick } from '@/components/admin-centre/live-pulse';
import { isSection } from '@/components/admin-centre/nav';
import { money } from '@/lib/shop';

type Line = {
    title: string;
    detail: string;
    at: string;
    section: string;
    record: string | null;
    amount: number | null;
    status: string | null;
};

type Feed = {
    figures: {
        label: string;
        kind: 'count' | 'money';
        value: number;
        before: number;
        section: string;
    }[];
    attention: { section: string; label: string; count: number }[];
    panels: {
        id: string;
        title: string;
        section: string;
        empty: string;
        rows: Line[];
    }[];
    week: {
        sales: { date: string; value: number }[];
        products: { name: string; value: number; orders: number }[];
        shops: { name: string; value: number; orders: number }[];
    };
};

const show = (kind: 'count' | 'money', value: number) =>
    kind === 'money' ? money(value) : count(value);

function Head({
    title,
    action,
    onAction,
}: {
    title: string;
    action?: string;
    onAction?: () => void;
}) {
    return (
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
            <h3 className="text-sm font-bold">{title}</h3>
            {action && (
                <button
                    type="button"
                    onClick={onAction}
                    className="min-h-8 text-xs font-semibold text-brand hover:underline"
                >
                    {action}
                </button>
            )}
        </div>
    );
}

export function OverviewBoard() {
    const { go } = useCentre();
    const tick = useLiveTick();
    const [again, setAgain] = useState(0);
    const [feed, setFeed] = useState<Feed | null>(null);
    const [failed, setFailed] = useState(false);
    const [updated, setUpdated] = useState<Date | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch('/admin/live/overview', {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error('failed');
                }

                return response.json() as Promise<Feed>;
            })
            .then((body) => {
                if (!cancelled) {
                    setFeed(body);
                    setFailed(false);
                    setUpdated(new Date());
                }
            })
            .catch(() => !cancelled && setFailed(true));

        return () => {
            cancelled = true;
        };
    }, [tick, again]);

    const open = (section: string, record: string | null = null) => {
        if (isSection(section)) {
            go(section, record);
        }
    };

    if (!feed) {
        return (
            <p className="p-4 text-sm text-muted-ink" role="status">
                {failed ? 'The overview could not load.' : 'Loading…'}
            </p>
        );
    }

    const most = Math.max(...feed.week.sales.map((day) => day.value), 1);

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Platform Overview</h2>
                <div className="flex items-center gap-2 text-xs text-muted-ink">
                    <span aria-live="polite">
                        {failed
                            ? 'Connection lost, trying again'
                            : `Live · updated ${updated?.toLocaleTimeString('en-UG') ?? ''}`}
                    </span>
                    <button
                        type="button"
                        onClick={() => setAgain((n) => n + 1)}
                        className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 font-semibold text-ink hover:bg-page"
                    >
                        <RefreshCw aria-hidden="true" className="size-3.5" />
                        Refresh
                    </button>
                </div>
            </div>

            <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {feed.figures.map((figure) => {
                    const change = figure.value - figure.before;

                    return (
                        <li key={figure.label}>
                            <button
                                type="button"
                                onClick={() => open(figure.section)}
                                className={`${card} w-full px-3 py-2 text-left hover:border-brand`}
                            >
                                <span className="block text-xs text-muted-ink">
                                    {figure.label}
                                </span>
                                <span className="block text-lg font-bold tabular-nums">
                                    {show(figure.kind, figure.value)}
                                </span>
                                <span
                                    className={`flex items-center gap-1 text-xs ${change > 0 ? 'text-green-700' : change < 0 ? 'text-red-700' : 'text-muted-ink'}`}
                                >
                                    {change > 0 && (
                                        <ArrowUp
                                            aria-hidden="true"
                                            className="size-3"
                                        />
                                    )}
                                    {change < 0 && (
                                        <ArrowDown
                                            aria-hidden="true"
                                            className="size-3"
                                        />
                                    )}
                                    Yesterday {show(figure.kind, figure.before)}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <div className={`${card} flex flex-wrap items-center gap-1.5 p-2`}>
                <span className="px-1 text-sm font-bold">Needs attention</span>
                {feed.attention.length === 0 ? (
                    <span className="text-sm text-muted-ink">
                        Nothing is waiting.
                    </span>
                ) : (
                    feed.attention.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => open(item.section)}
                            className="flex min-h-8 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium text-amber-900 hover:border-amber-500"
                        >
                            <strong>{count(item.count)}</strong>
                            {item.label}
                        </button>
                    ))
                )}
            </div>

            <div className="grid items-start gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {feed.panels.map((panel) => (
                    <section
                        key={panel.id}
                        aria-label={panel.title}
                        className={`${card} min-w-0`}
                    >
                        <Head
                            title={panel.title}
                            action="View all"
                            onAction={() => open(panel.section)}
                        />
                        {panel.rows.length === 0 ? (
                            <p className="p-3 text-sm text-muted-ink">
                                {panel.empty}
                            </p>
                        ) : (
                            <ul className="divide-y divide-line">
                                {panel.rows.map((line, i) => (
                                    <li key={`${line.title}-${line.at}-${i}`}>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                open(line.section, line.record)
                                            }
                                            className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-page"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-[13px] font-medium">
                                                    {line.title}
                                                </span>
                                                <span className="block truncate text-xs text-muted-ink">
                                                    {line.detail}
                                                </span>
                                            </span>
                                            <span className="flex shrink-0 flex-col items-end gap-0.5">
                                                {line.amount !== null && (
                                                    <span className="text-xs font-semibold tabular-nums">
                                                        {money(line.amount)}
                                                    </span>
                                                )}
                                                {line.status && (
                                                    <Status
                                                        value={line.status}
                                                    />
                                                )}
                                                <span className="text-[11px] text-muted-ink">
                                                    {relative(line.at)}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                ))}
            </div>

            {feed.week.sales.length > 0 && (
                <div className="grid items-start gap-2.5 md:grid-cols-3">
                    <section className={`${card} min-w-0`}>
                        <Head title="Sales, last 7 days" />
                        <ul className="space-y-1 p-3">
                            {feed.week.sales.map((day) => (
                                <li
                                    key={day.date}
                                    className="grid grid-cols-[2.75rem_1fr_6rem] items-center gap-2 text-xs"
                                >
                                    <span>
                                        {new Date(
                                            `${day.date}T12:00:00`,
                                        ).toLocaleDateString('en-GB', {
                                            weekday: 'short',
                                        })}
                                    </span>
                                    <span className="h-2 overflow-hidden rounded-full bg-page">
                                        <span
                                            className="block h-full rounded-full bg-brand"
                                            style={{
                                                width: `${(day.value / most) * 100}%`,
                                            }}
                                        />
                                    </span>
                                    <span className="text-right tabular-nums">
                                        {money(day.value)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                    {(
                        [
                            ['Top products, 7 days', feed.week.products],
                            ['Top shops, 7 days', feed.week.shops],
                        ] as const
                    ).map(([title, rows]) => (
                        <section key={title} className={`${card} min-w-0`}>
                            <Head title={title} />
                            {rows.length === 0 ? (
                                <p className="p-3 text-sm text-muted-ink">
                                    No sales in the last 7 days.
                                </p>
                            ) : (
                                <ol className="divide-y divide-line">
                                    {rows.map((row) => (
                                        <li
                                            key={row.name}
                                            className="flex items-center justify-between gap-2 px-3 py-1.5 text-[13px]"
                                        >
                                            <span className="min-w-0 truncate">
                                                {row.name}
                                            </span>
                                            <span className="shrink-0 text-xs tabular-nums">
                                                {money(row.value)} ·{' '}
                                                {count(row.orders)}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
