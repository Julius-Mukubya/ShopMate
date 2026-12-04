import {
    ArrowDownRight,
    ArrowUpRight,
    Check,
    Copy,
    FlaskConical,
    Search,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Sparkline } from '@/components/supplier/charts';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { card, tones } from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import { isoDay, rangeOptions } from '@/data/supplier/business-stats';
import type { RangeKey } from '@/data/supplier/business-stats';
import { buttonClass, secondaryButtonClass } from '@/lib/shop';

/* Pieces every Supplier Centre page shares. */

export const fieldClass =
    'block min-h-11 w-full rounded-lg border border-line bg-white px-3 text-base text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm';

export const ghostButton =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-light';

export const primaryButton = buttonClass
    .replace('bg-primary', 'bg-brand')
    .replace('hover:bg-primary/90', 'hover:bg-brand-hover');

export const outlineButton = secondaryButtonClass;

/** Marks a section as example data. */
export function SampleTag({ children = 'Sample' }: { children?: string }) {
    return (
        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-800 uppercase">
            {children}
        </span>
    );
}

/** Explains, once per page, that what follows is example data. */
export function DemoNotice({ children }: { children?: ReactNode }) {
    return (
        <p className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <FlaskConical
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600"
            />
            <span>
                <strong className="font-semibold">Sample data.</strong>{' '}
                {children ??
                    'The figures on this page are examples so you can see how it will work. They are not your shop’s numbers.'}
            </span>
        </p>
    );
}

export function Panel({
    title,
    action,
    className = '',
    sample = false,
    flush = false,
    children,
}: {
    title?: string;
    action?: ReactNode;
    className?: string;
    sample?: boolean;
    flush?: boolean;
    children: ReactNode;
}) {
    return (
        <section className={`${card} min-w-0 ${className}`}>
            {(title || action) && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 pt-3 pb-2 sm:px-5 sm:pt-5 sm:pb-3">
                    <h2 className="flex items-center gap-2 font-bold">
                        {title}
                        {sample && <SampleTag />}
                    </h2>
                    {action}
                </div>
            )}
            <div
                className={
                    flush
                        ? ''
                        : `px-3 pb-3 sm:px-5 sm:pb-5 ${title || action ? '' : 'pt-3 sm:pt-5'}`
                }
            >
                {children}
            </div>
        </section>
    );
}

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${tones[tone]}`}
        >
            {children}
        </span>
    );
}

export function Change({
    value,
    suffix = '%',
    since,
}: {
    value: number;
    suffix?: string;
    since?: string;
}) {
    const up = value >= 0;
    const Arrow = up ? ArrowUpRight : ArrowDownRight;

    return (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs">
            <span
                className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${up ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
            >
                <Arrow aria-hidden="true" className="h-3.5 w-3.5" />
                {up ? '+' : ''}
                {value}
                {suffix}
            </span>
            {since && <span className="text-muted-ink">vs {since}</span>}
        </p>
    );
}

/** A summary card: an icon, a figure, and a line saying what it means. */
export function Metric({
    icon: Icon,
    tone = 'bg-brand-light text-brand',
    label,
    value,
    hint,
    spark,
    onClick,
    children,
}: {
    icon: LucideIcon;
    tone?: string;
    label: string;
    value: ReactNode;
    hint?: ReactNode;
    spark?: { values: number[]; color: string };
    onClick?: () => void;
    children?: ReactNode;
}) {
    const inner = (
        <>
            <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-xs leading-tight text-muted-ink sm:text-sm">
                    <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tone}`}
                    >
                        <Icon aria-hidden="true" className="h-4 w-4" />
                    </span>
                    {label}
                </span>
                {spark && (
                    <span className="hidden sm:block">
                        <Sparkline values={spark.values} color={spark.color} />
                    </span>
                )}
            </div>
            <p className="text-lg leading-tight font-bold tracking-tight sm:text-2xl">
                {value}
            </p>
            {hint && (
                <p className="line-clamp-2 text-[11px] leading-snug text-muted-ink sm:text-xs">
                    {hint}
                </p>
            )}
            {children}
        </>
    );
    const className = `${card} flex min-w-0 flex-col gap-1.5 p-3 text-left sm:p-4`;

    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className={`${className} transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none`}
        >
            {inner}
        </button>
    ) : (
        <div className={className}>{inner}</div>
    );
}

/** Tabs that scroll sideways on a phone instead of wrapping. */
export function Tabs<T extends string>({
    tabs,
    value,
    onChange,
    label,
}: {
    tabs: { id: T; label: string; count?: number }[];
    value: T;
    onChange: (value: T) => void;
    label: string;
}) {
    return (
        <div
            role="tablist"
            aria-label={label}
            className="-mx-3 flex gap-1 overflow-x-auto border-b border-line px-3 sm:mx-0 sm:px-0"
        >
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={tab.id === value}
                    onClick={() => onChange(tab.id)}
                    className={`-mb-px min-h-11 shrink-0 border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                        tab.id === value
                            ? 'border-brand text-brand'
                            : 'border-transparent text-slate-600 hover:text-ink'
                    }`}
                >
                    {tab.label}
                    {tab.count !== undefined && (
                        <span
                            className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${tab.id === value ? 'bg-brand-light text-brand' : 'bg-page text-slate-600'}`}
                        >
                            {tab.count}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}

/** The date-range control every page uses: presets plus custom dates. */
export function RangeBar({
    value,
    onChange,
    custom,
    onCustom,
    presets = ['today', '7d', '30d', '90d', '12m', 'custom'],
}: {
    value: RangeKey;
    onChange: (value: RangeKey) => void;
    custom: { from: string; to: string };
    onCustom: (value: { from: string; to: string }) => void;
    presets?: RangeKey[];
}) {
    const today = isoDay(new Date());

    return (
        <div className="flex flex-wrap items-center gap-2">
            <div
                role="radiogroup"
                aria-label="Date range"
                className="inline-flex max-w-full overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line"
            >
                {rangeOptions
                    .filter((option) => presets.includes(option.id))
                    .map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={option.id === value}
                            aria-label={option.long}
                            onClick={() => onChange(option.id)}
                            className={`min-h-9 shrink-0 rounded-lg px-2.5 text-sm font-semibold transition-colors sm:px-3 ${
                                option.id === value
                                    ? 'bg-brand text-white shadow-sm'
                                    : 'text-slate-600 hover:bg-page'
                            }`}
                        >
                            {option.label}
                        </button>
                    ))}
            </div>
            {value === 'custom' && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                    <label className="flex items-center gap-1.5">
                        <span className="text-muted-ink">From</span>
                        <input
                            type="date"
                            max={custom.to || today}
                            value={custom.from}
                            onChange={(event) =>
                                onCustom({
                                    ...custom,
                                    from: event.target.value,
                                })
                            }
                            className={`${fieldClass} !w-auto`}
                        />
                    </label>
                    <label className="flex items-center gap-1.5">
                        <span className="text-muted-ink">To</span>
                        <input
                            type="date"
                            min={custom.from}
                            max={today}
                            value={custom.to}
                            onChange={(event) =>
                                onCustom({ ...custom, to: event.target.value })
                            }
                            className={`${fieldClass} !w-auto`}
                        />
                    </label>
                </div>
            )}
        </div>
    );
}

export function SearchField({
    value,
    onChange,
    placeholder,
    className = 'sm:max-w-xs',
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    className?: string;
}) {
    return (
        <label className={`relative block w-full ${className}`}>
            <span className="sr-only">{placeholder}</span>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
            />
            <input
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                className={`${fieldClass} pl-9`}
            />
        </label>
    );
}

export function SelectField({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
}) {
    return (
        <label className="block min-w-0 text-xs font-medium text-muted-ink">
            {label}
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={`${fieldClass} mt-1`}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** A small button that copies text and says so. */
export function CopyButton({
    text,
    label = 'Copy',
    iconOnly = false,
    className = '',
}: {
    text: string;
    label?: string;
    iconOnly?: boolean;
    className?: string;
}) {
    const [done, setDone] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setDone(true);
            toast.success(
                `Copied ${text.length > 40 ? 'to the clipboard' : text}`,
            );
            window.setTimeout(() => setDone(false), 1800);
        } catch {
            toast.error('Could not copy. Select the text and copy it by hand.');
        }
    };
    const Icon = done ? Check : Copy;

    return (
        <button
            type="button"
            onClick={copy}
            aria-label={iconOnly ? `${label} ${text}` : undefined}
            className={
                className ||
                (iconOnly
                    ? 'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-page hover:text-brand'
                    : outlineButton)
            }
        >
            <Icon aria-hidden="true" className="h-4 w-4" />
            {!iconOnly && (done ? 'Copied' : label)}
        </button>
    );
}

/** A dialog that asks before something that cannot be undone, or that is only a preview. */
export function ConfirmDialog({
    open,
    onClose,
    title,
    description,
    confirm,
    onConfirm,
    danger = false,
    children,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: ReactNode;
    confirm: string;
    onConfirm: () => void;
    danger?: boolean;
    children?: ReactNode;
}) {
    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    {description && (
                        <DialogDescription>{description}</DialogDescription>
                    )}
                </DialogHeader>
                {children}
                <DialogFooter className="gap-2 sm:gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className={outlineButton}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onConfirm();
                            onClose();
                        }}
                        className={
                            danger
                                ? 'inline-flex min-h-11 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700'
                                : primaryButton
                        }
                    >
                        {confirm}
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** Says an action is a preview that does not save anything yet. */
export const previewToast = (what: string) =>
    toast.info(`${what} is a preview. Nothing was saved or sent.`);

export function EmptyPanel({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-4 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand">
                <Icon aria-hidden="true" className="h-6 w-6" />
            </span>
            <p className="mt-3 font-semibold">{title}</p>
            {children && (
                <div className="mt-1 max-w-sm text-sm text-muted-ink">
                    {children}
                </div>
            )}
        </div>
    );
}

/** "Showing 20 of 140" with a button for more, so long lists stay light. */
export function useMore<T>(items: T[], step = 15) {
    const [shown, setShown] = useState(step);

    return {
        visible: items.slice(0, shown),
        hasMore: items.length > shown,
        more: () => setShown((value) => value + step),
        reset: () => setShown(step),
        total: items.length,
        shown: Math.min(shown, items.length),
    };
}

export function MoreButton({
    more,
}: {
    more: { hasMore: boolean; more: () => void; total: number; shown: number };
}) {
    return (
        <div className="flex items-center justify-between gap-3 px-1 pt-3 text-sm text-muted-ink">
            <span>
                Showing {more.shown} of {more.total}
            </span>
            {more.hasMore && (
                <button
                    type="button"
                    onClick={more.more}
                    className={ghostButton}
                >
                    Show more
                </button>
            )}
        </div>
    );
}

export const shortMoney = (amount: number) =>
    Math.abs(amount) >= 1_000_000
        ? `${(amount / 1_000_000).toFixed(1).replace('.0', '')}M`
        : Math.abs(amount) >= 1_000
          ? `${Math.round(amount / 1_000)}K`
          : String(Math.round(amount));

export const dateTime = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

export const dateOnly = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

/* ------------------------------------------------------- live or sample */

export type DataSource = 'live' | 'sample';
const SOURCE_KEY = 'shopmate.supplier.source';
const listeners = new Set<() => void>();

const readSource = (): DataSource =>
    typeof window !== 'undefined' &&
    window.localStorage.getItem(SOURCE_KEY) === 'sample'
        ? 'sample'
        : 'live';

/** Whether pages with real data show it, or the sample. Remembered in this browser. */
export function useDataSource() {
    const value = useSyncExternalStore(
        (notify) => {
            listeners.add(notify);

            return () => listeners.delete(notify);
        },
        readSource,
        () => 'live' as DataSource,
    );

    return [
        value,
        (next: DataSource) => {
            window.localStorage.setItem(SOURCE_KEY, next);
            listeners.forEach((notify) => notify());
        },
    ] as const;
}

/** The switch between a page's real data and its sample. */
export function SourceSwitch({
    value,
    onChange,
    liveLabel = 'My shop',
}: {
    value: DataSource;
    onChange: (value: DataSource) => void;
    liveLabel?: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label="Which data to show"
            className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line"
        >
            {(
                [
                    ['live', liveLabel],
                    ['sample', 'Sample data'],
                ] as const
            ).map(([id, text]) => (
                <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={value === id}
                    onClick={() => onChange(id)}
                    className={`min-h-9 rounded-lg px-3 text-sm font-semibold transition-colors ${
                        value === id
                            ? 'bg-brand text-white shadow-sm'
                            : 'text-slate-600 hover:bg-page'
                    }`}
                >
                    {text}
                </button>
            ))}
        </div>
    );
}

const noop = () => () => undefined;

/**
 * Draws its children in the browser only. Dates and times depend on the
 * visitor's clock and time zone, so the server's version would not match.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
    const ready = useSyncExternalStore(
        noop,
        () => true,
        () => false,
    );

    return ready ? children : null;
}
