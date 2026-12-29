import { AlertTriangle, ChartNoAxesCombined, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { inputClass, money } from '@/lib/shop';

/* Pieces every dashboard shares: cards, badges, the sales chart, tables. */

export const card = 'rounded-2xl border border-line bg-white';

export const shortDate = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
});

export const formatDate = (value: string | null) =>
    value ? shortDate.format(new Date(value)) : '—';

export const compactMoney = (amount: number) =>
    amount >= 1_000_000
        ? `UGX ${(amount / 1_000_000).toFixed(1)}M`
        : amount >= 1_000
          ? `UGX ${Math.round(amount / 1_000)}K`
          : money(amount);

export const tones = {
    green: 'bg-green-50 text-green-700 ring-green-600/20',
    blue: 'bg-brand-light text-brand ring-brand/20',
    amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    red: 'bg-red-50 text-red-700 ring-red-600/20',
    grey: 'bg-gray-100 text-gray-700 ring-gray-500/20',
} as const;

export type Tone = keyof typeof tones;

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${tones[tone]}`}
        >
            {children}
        </span>
    );
}

export const orderTone = (statusKey: string): Tone =>
    (
        {
            delivered: 'green',
            shipped: 'blue',
            processing: 'blue',
            pending_payment: 'amber',
            needs_attention: 'red',
            disputed: 'red',
            cancelled: 'grey',
        } as Record<string, Tone>
    )[statusKey] ?? 'grey';

export const paymentTone = (status: string): Tone =>
    status === 'successful' ? 'green' : status === 'failed' ? 'red' : 'amber';

export const statusTone = (status: string): Tone =>
    (
        {
            Approved: 'green',
            Resolved: 'green',
            Pending: 'amber',
            Open: 'amber',
            Investigating: 'blue',
            'On hold': 'grey',
        } as Record<string, Tone>
    )[status] ?? 'grey';

export const roleTone = (roleKey: string): Tone =>
    roleKey === 'customer'
        ? 'grey'
        : roleKey === 'seller'
          ? 'blue'
          : roleKey === 'broker'
            ? 'green'
            : 'amber';

export function Stat({
    icon: Icon,
    label,
    value,
    note,
    highlight = false,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    value: string;
    note: string;
    highlight?: boolean;
    onClick?: () => void;
}) {
    const body = (
        <>
            <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${highlight ? 'bg-amber-100 text-amber-700' : 'bg-brand-light text-brand'}`}
            >
                <Icon aria-hidden="true" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm text-muted-ink">{label}</p>
            <p className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">
                {value}
            </p>
            <p className="mt-1 line-clamp-2 text-xs text-muted-ink">{note}</p>
        </>
    );
    const className = `${card} block w-full p-4 text-left sm:p-5 ${highlight ? 'border-amber-300 bg-amber-50/40' : ''}`;

    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className={`${className} transition-shadow hover:shadow-md`}
        >
            {body}
        </button>
    ) : (
        <div className={className}>{body}</div>
    );
}

export type Trend = { date: string; amount: number }[];

/** Paid amounts per day over two weeks, as plain bars. */
export function SalesChart({
    trend,
    title = 'Sales, last 14 days',
    note = 'Successful payments only',
    className = '',
    action,
    compact = false,
}: {
    trend: Trend;
    title?: string;
    note?: string;
    className?: string;
    action?: ReactNode;
    compact?: boolean;
}) {
    const [activeDate, setActiveDate] = useState<string | null>(null);
    const total = trend.reduce((sum, day) => sum + day.amount, 0);
    const peak = Math.max(...trend.map((day) => day.amount), 1);
    const dayLabel = new Intl.DateTimeFormat('en-UG', { weekday: 'narrow' });

    return (
        <section className={`${card} min-w-0 p-4 sm:p-5 ${className}`}>
            <div
                className={
                    compact
                        ? 'grid grid-cols-1 items-start gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto]'
                        : 'flex flex-wrap items-end justify-between gap-2'
                }
            >
                <div className="min-w-0">
                    <h2 className="font-bold">{title}</h2>
                    <p className="text-sm text-muted-ink">{note}</p>
                </div>
                {action && (
                    <div
                        className={
                            compact
                                ? 'mt-2 sm:col-start-2 sm:row-start-1 sm:mt-0'
                                : ''
                        }
                    >
                        {action}
                    </div>
                )}
                <p
                    className={`${compact ? 'col-span-1 mt-3 text-left text-xl sm:col-span-2 sm:text-2xl' : 'text-2xl'} font-bold tracking-tight tabular-nums`}
                >
                    {money(total)}
                </p>
            </div>
            {total === 0 ? (
                <div
                    className={`${compact ? 'mt-4 min-h-20' : 'mt-10 mb-8'} flex items-center justify-center gap-2 text-sm text-muted-ink`}
                >
                    <ChartNoAxesCombined
                        aria-hidden="true"
                        className="size-4 shrink-0"
                    />
                    <p>No paid orders in the last two weeks.</p>
                </div>
            ) : (
                <ol
                    className={`mt-5 flex ${compact ? 'h-52 sm:h-56' : 'h-44'} items-end gap-1.5 sm:gap-2`}
                    aria-label="Paid sales per day"
                >
                    {trend.map((day, index) => (
                        <li
                            key={day.date}
                            className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                        >
                            {(compact ? activeDate === day.date : true) && (
                                <span
                                    className={`pointer-events-none absolute -top-1 z-10 -translate-y-full rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-white ${compact ? '' : 'hidden group-hover:block'}`}
                                >
                                    {formatDate(day.date)}: {money(day.amount)}
                                </span>
                            )}
                            <button
                                type="button"
                                aria-label={`${formatDate(day.date)}: ${money(day.amount)}${compact ? ', tap to show amount' : ''}`}
                                aria-pressed={activeDate === day.date}
                                onClick={() =>
                                    setActiveDate(
                                        activeDate === day.date
                                            ? null
                                            : day.date,
                                    )
                                }
                                className="flex w-full min-w-0 flex-1 items-end justify-center rounded-t-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                                <span
                                    className={`w-full rounded-t-md ${day.amount > 0 ? 'bg-brand' : 'bg-line'}`}
                                    style={{
                                        height: `${Math.max((day.amount / peak) * 100, 3)}%`,
                                    }}
                                />
                            </button>
                            <span
                                className={`text-[10px] text-muted-ink ${compact && trend.length > 10 && index % 2 ? 'invisible' : ''}`}
                                aria-hidden="true"
                            >
                                {dayLabel.format(new Date(day.date))}
                            </span>
                            <span className="sr-only">
                                {formatDate(day.date)}:{' '}
                                {compactMoney(day.amount)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

export function SectionHead({
    title,
    action,
}: {
    title: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
            <h2 className="font-bold">{title}</h2>
            {action}
        </div>
    );
}

export function Avatar({ name }: { name: string }) {
    return (
        <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-sm font-bold text-brand"
        >
            {name.trim().charAt(0).toUpperCase()}
        </span>
    );
}

export function Notice({ children }: { children: ReactNode }) {
    return (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
            />
            {children}
        </p>
    );
}

export function SearchBox({
    value,
    onChange,
    label,
}: {
    value: string;
    onChange: (value: string) => void;
    label: string;
}) {
    return (
        <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">{label}</span>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
            />
            <input
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={label}
                className={`${inputClass} min-h-11 pl-9`}
            />
        </label>
    );
}

export function Chips<T extends string>({
    options,
    value,
    onChange,
}: {
    options: { value: T; label: string; count?: number }[];
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={option.value === value}
                    onClick={() => onChange(option.value)}
                    className={`min-h-9 shrink-0 rounded-full border px-3 text-sm font-medium ${
                        option.value === value
                            ? 'border-brand bg-brand text-white'
                            : 'border-line bg-white text-ink hover:bg-page'
                    }`}
                >
                    {option.label}
                    {option.count !== undefined && (
                        <span className="ml-1.5 opacity-70">
                            {option.count}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}

/** A table on wide screens; each row becomes a small card on phones. */

export function Table({
    head,
    rows,
    phone,
    dense = false,
}: {
    head: string[];
    rows: ReactNode[][];
    /** A compact card per row on phones; default lists every column. */
    phone?: ReactNode[];
    /** Tighter cells, for tables with many columns. */
    dense?: boolean;
}) {
    const pad = dense ? 'px-3 py-2.5' : 'px-4 py-3';

    return (
        <div className={`${card} overflow-hidden`}>
            <table className="hidden w-full text-left text-sm md:table">
                <thead className="border-b border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                    <tr>
                        {head.map((cell, index) => (
                            <th key={index} className={`${pad} font-semibold`}>
                                {cell}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {rows.map((row, index) => (
                        <tr key={index} className="hover:bg-page/50">
                            {row.map((cell, cellIndex) => (
                                <td
                                    key={cellIndex}
                                    className={`${pad} align-middle`}
                                >
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">
                {phone?.map((item, index) => (
                    <li key={index} className="p-4 text-sm">
                        {item}
                    </li>
                ))}
                {!phone &&
                    rows.map((row, index) => (
                        <li key={index} className="space-y-1.5 p-4 text-sm">
                            {row.map((cell, cellIndex) =>
                                cell === null || cell === '' ? null : (
                                    <div
                                        key={cellIndex}
                                        className="flex items-center justify-between gap-3"
                                    >
                                        {head[cellIndex] && (
                                            <span className="text-xs text-muted-ink">
                                                {head[cellIndex]}
                                            </span>
                                        )}
                                        <span className="min-w-0 text-right">
                                            {cell}
                                        </span>
                                    </div>
                                ),
                            )}
                        </li>
                    ))}
            </ul>
        </div>
    );
}
