import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    card,
    count,
    relative,
    Status,
    useCentre,
} from '@/components/admin-centre/kit';
import {
    useLiveOnline,
    useLiveTick,
} from '@/components/admin-centre/live-pulse';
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

/** Every panel is this tall: a heading and five rows. */
const PANEL = `${card} flex h-[21rem] min-w-0 flex-col overflow-hidden`;

/** A steady sign that the screen is connected and following along. */
function Running({ online, at }: { online: boolean; at: Date | null }) {
    return (
        <span
            role="status"
            className={`flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold ${online ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}
        >
            <span aria-hidden="true" className="relative flex size-2.5">
                {online && (
                    <span className="absolute inline-flex size-full rounded-full bg-green-500 opacity-75 motion-safe:animate-ping" />
                )}
                <span
                    className={`relative inline-flex size-2.5 rounded-full ${online ? 'bg-green-600' : 'bg-red-600'}`}
                />
            </span>
            {online ? 'System live' : 'Connection lost, trying again'}
            {online && at && (
                <span className="font-normal">
                    updated {at.toLocaleTimeString('en-UG')}
                </span>
            )}
        </span>
    );
}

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
    const online = useLiveOnline();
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
    // Only what has something to say is shown.
    const figures = feed.figures.filter(
        (figure) => figure.value !== 0 || figure.before !== 0,
    );
    const panels = feed.panels.filter((panel) => panel.rows.length > 0);
    const sold = feed.week.sales.some((day) => day.value > 0);
    const tops = (
        [
            ['Top products, 7 days', feed.week.products],
            ['Top shops, 7 days', feed.week.shops],
        ] as const
    ).filter(([, rows]) => rows.length > 0);

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Platform Overview</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-ink">
                    <Running online={online && !failed} at={updated} />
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

            <ul className="grid grid-cols-2 gap-2 empty:hidden lg:grid-cols-4">
                {figures.map((figure) => {
                    const change = figure.value - figure.before;

                    return (
                        <li key={figure.label} className="flex">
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

            {feed.attention.length > 0 && (
                <div
                    className={`${card} flex flex-wrap items-center gap-1.5 p-2`}
                >
                    <span className="px-1 text-sm font-bold">
                        Needs attention
                    </span>
                    {feed.attention.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => open(item.section)}
                            className="flex min-h-8 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium text-amber-900 hover:border-amber-500"
                        >
                            <strong>{count(item.count)}</strong>
                            {item.label}
                        </button>
                    ))}
                </div>
            )}

            {panels.length === 0 && !sold && (
                <p className={`${card} p-4 text-sm text-muted-ink`}>
                    Nothing to show yet. Orders, accounts and requests appear
                    here as they happen.
                </p>
            )}

            <div className="grid gap-2.5 empty:hidden md:grid-cols-2 xl:grid-cols-3">
                {panels.map((panel) => (
                    <section
                        key={panel.id}
                        aria-label={panel.title}
                        className={PANEL}
                    >
                        <Head
                            title={panel.title}
                            action="View all"
                            onAction={() => open(panel.section)}
                        />
                        <ul className="min-h-0 flex-1 divide-y divide-line">
                            {panel.rows.map((line, i) => (
                                <li key={`${line.title}-${line.at}-${i}`}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            open(line.section, line.record)
                                        }
                                        className="flex h-14 w-full items-center justify-between gap-2 px-3 text-left hover:bg-page"
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate text-[13px] font-medium">
                                                {line.title}
                                            </span>
                                            <span className="block truncate text-xs text-muted-ink">
                                                {relative(line.at)} ·{' '}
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
                                                <Status value={line.status} />
                                            )}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>

            {(sold || tops.length > 0) && (
                <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                    {sold && (
                        <section className={PANEL}>
                            <Head title="Sales, last 7 days" />
                            <ul className="flex flex-1 flex-col justify-center gap-2 p-3">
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
                    )}
                    {tops.map(([title, rows]) => (
                        <section key={title} className={PANEL}>
                            <Head title={title} />
                            <ol className="divide-y divide-line">
                                {rows.map((row) => (
                                    <li
                                        key={row.name}
                                        className="flex h-14 items-center justify-between gap-2 px-3 text-[13px]"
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
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
