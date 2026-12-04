import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ArrowUpDown,
    ChevronLeft,
    ChevronRight,
    Download,
    FlaskConical,
    Inbox,
    Radio,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import type { SectionId } from '@/components/admin-centre/nav';
import {
    ConfirmDialog,
    CopyButton,
    fieldClass,
    outlineButton,
    Pill,
    primaryButton,
    SearchField,
} from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { card } from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import type { TimelineEvent } from '@/data/admin/commerce';
import { money } from '@/lib/shop';

export {
    Panel,
    Pill,
    Metric,
    Tabs,
    SearchField,
    SelectField,
    ConfirmDialog,
    CopyButton,
    EmptyPanel,
    primaryButton,
    outlineButton,
    ghostButton,
    fieldClass,
} from '@/components/supplier/kit';
export { money };

/* ---------------------------------------------------------- navigation */

export type Go = (section: SectionId, record?: string | null) => void;

export const CentreContext = createContext<{
    go: Go;
    section: SectionId;
    record: string | null;
}>({ go: () => undefined, section: 'overview', record: null });

export const useCentre = () => useContext(CentreContext);

/** A reference that opens its record, wherever it is shown. */
export function Ref({
    to,
    id,
    children,
    className = '',
}: {
    to: SectionId;
    id?: string | null;
    children?: ReactNode;
    className?: string;
}) {
    const { go } = useCentre();

    return (
        <button
            type="button"
            onClick={(event) => {
                event.stopPropagation();
                go(to, id ?? null);
            }}
            className={`text-left font-medium text-brand underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none ${className}`}
        >
            {children ?? id}
        </button>
    );
}

/* ---------------------------------------------------------- formatting */

const dayFormat = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

export const day = (iso?: string | null) =>
    iso ? dayFormat.format(new Date(iso)) : '—';
export const when = (iso?: string | null) =>
    iso ? timeFormat.format(new Date(iso)) : '—';
export const count = (value: number) => value.toLocaleString('en-UG');
export const short = (amount: number) =>
    Math.abs(amount) >= 1_000_000_000
        ? `UGX ${(amount / 1_000_000_000).toFixed(2)}B`
        : Math.abs(amount) >= 1_000_000
          ? `UGX ${(amount / 1_000_000).toFixed(1)}M`
          : Math.abs(amount) >= 1_000
            ? `UGX ${Math.round(amount / 1_000)}K`
            : money(amount);
export const axisMoney = (amount: number) =>
    amount >= 1_000_000
        ? `${(amount / 1_000_000).toFixed(amount >= 10_000_000 ? 0 : 1)}M`
        : amount >= 1_000
          ? `${Math.round(amount / 1_000)}K`
          : String(amount);
export const words = (value: string) =>
    (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll('_', ' ');

/* ------------------------------------------------------- status pills */

const toneWords: Record<string, Tone> = {
    active: 'green',
    approved: 'green',
    verified: 'green',
    delivered: 'green',
    paid: 'green',
    paid_out: 'green',
    successful: 'green',
    completed: 'green',
    resolved: 'green',
    published: 'green',
    live: 'green',
    healthy: 'green',
    public: 'green',
    visible: 'green',
    passed: 'green',
    accepted: 'green',
    available: 'green',
    actioned: 'green',
    cleared: 'green',
    refunded: 'grey',
    pending: 'amber',
    awaiting_review: 'amber',
    awaiting_eligibility: 'amber',
    awaiting_dispatch: 'amber',
    awaiting_seller: 'amber',
    awaiting_customer: 'amber',
    awaiting_item: 'amber',
    unpaid: 'amber',
    new: 'blue',
    open: 'amber',
    more_info: 'amber',
    changes_requested: 'amber',
    under_review: 'amber',
    reviewing: 'amber',
    investigating: 'amber',
    inspecting: 'amber',
    requested: 'amber',
    submitted: 'amber',
    scheduled: 'blue',
    processing: 'blue',
    in_transit: 'blue',
    assigned: 'blue',
    draft: 'grey',
    invited: 'blue',
    monitoring: 'blue',
    warning: 'amber',
    partially_refunded: 'amber',
    restricted: 'red',
    suspended: 'red',
    rejected: 'red',
    failed: 'red',
    disputed: 'red',
    escalated: 'red',
    on_hold: 'red',
    reported: 'red',
    down: 'red',
    expired: 'grey',
    missing: 'red',
    removed: 'red',
    confirmed: 'red',
    hidden: 'grey',
    cancelled: 'grey',
    returned: 'grey',
    reversed: 'grey',
    not_due: 'grey',
    not_started: 'grey',
    closed: 'grey',
    ended: 'grey',
    dismissed: 'grey',
    paused: 'grey',
    terminated: 'grey',
    revoked: 'grey',
    unverified: 'grey',
    unknown: 'grey',
    disabled: 'grey',
    deletion_requested: 'amber',
    unconfigured: 'grey',
    declined: 'grey',
    withdrawn: 'grey',
    flagged: 'red',
};

const labelWords: Record<string, string> = {
    paid_out: 'Paid out',
    more_info: 'More info needed',
    not_due: 'Not due yet',
    awaiting_eligibility: 'Holding period',
    deletion_requested: 'Deletion requested',
    in_transit: 'In transit',
    partially_refunded: 'Part refunded',
};

/** A coloured status label from a raw status value. */
export function Status({ value, label }: { value: string; label?: string }) {
    return (
        <Pill tone={toneWords[value] ?? 'grey'}>
            {label ?? labelWords[value] ?? words(value)}
        </Pill>
    );
}

/* ------------------------------------------------------- data labels */

/** Marks a part of a page that shows real records from the database. */
export function LiveTag() {
    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-green-800 uppercase">
            <Radio aria-hidden="true" className="h-3 w-3" />
            Live
        </span>
    );
}

export function SampleTag() {
    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-800 uppercase">
            <FlaskConical aria-hidden="true" className="h-3 w-3" />
            Sample
        </span>
    );
}

/** One line at the top of a page that says what is real and what is not. */
export function SampleNotice({ children }: { children?: ReactNode }) {
    return (
        <p className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <FlaskConical
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600"
            />
            <span>
                <strong className="font-semibold">Sample data.</strong>{' '}
                {children ??
                    'These records show how this page will work. They are not real people, shops or money, and buttons here change nothing.'}
            </span>
        </p>
    );
}

/** Says an admin action is only a preview. */
export const preview = (what: string) =>
    toast.info(`${what}: preview only. No record was changed.`);

/* ---------------------------------------------------------- page parts */

export function PageIntro({
    title,
    description,
    actions,
    tag,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
    tag?: 'live' | 'sample' | 'mixed';
}) {
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                    {title}
                    {tag === 'live' && <LiveTag />}
                    {tag === 'sample' && <SampleTag />}
                    {tag === 'mixed' && (
                        <>
                            <LiveTag />
                            <SampleTag />
                        </>
                    )}
                </h2>
                {description && (
                    <p className="mt-1 text-sm text-muted-ink">{description}</p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}

export function Grid({
    children,
    className = 'grid-cols-2 lg:grid-cols-4',
}: {
    children: ReactNode;
    className?: string;
}) {
    return <div className={`grid gap-3 sm:gap-4 ${className}`}>{children}</div>;
}

/** A small figure card: a label, a value and an optional line. */
export function Figure({
    label,
    value,
    note,
    tone = 'default',
    onClick,
    icon: Icon,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    tone?: 'default' | 'warn' | 'bad' | 'good';
    onClick?: () => void;
    icon?: LucideIcon;
}) {
    const toneClass = {
        default: '',
        warn: 'border-amber-300 bg-amber-50/50',
        bad: 'border-red-300 bg-red-50/50',
        good: 'border-green-300 bg-green-50/40',
    }[tone];
    const body = (
        <>
            <p className="flex items-center gap-2 text-sm text-muted-ink">
                {Icon && <Icon aria-hidden="true" className="h-4 w-4" />}
                {label}
            </p>
            <p className="mt-1 text-xl leading-tight font-bold tracking-tight sm:text-2xl">
                {value}
            </p>
            {note && <div className="mt-1 text-xs text-muted-ink">{note}</div>}
        </>
    );
    const className = `${card} ${toneClass} block w-full min-w-0 p-4 text-left`;

    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className={`${className} transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none`}
        >
            {body}
        </button>
    ) : (
        <div className={className}>{body}</div>
    );
}

/** Label and value pairs, two or three across on wide screens. */
export function Facts({
    items,
    columns = 'sm:grid-cols-2 xl:grid-cols-3',
}: {
    items: [string, ReactNode][];
    columns?: string;
}) {
    return (
        <dl className={`grid gap-x-6 gap-y-3 ${columns}`}>
            {items.map(([term, value]) => (
                <div key={term} className="min-w-0">
                    <dt className="text-xs font-medium text-muted-ink">
                        {term}
                    </dt>
                    <dd className="mt-0.5 text-sm break-words">
                        {value ?? '—'}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** A dated list of what happened, newest last. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
    if (events.length === 0) {
        return <p className="text-sm text-muted-ink">Nothing recorded yet.</p>;
    }

    return (
        <ol className="relative space-y-4 border-l border-line pl-5">
            {events.map((event, index) => (
                <li key={`${event.at}-${index}`} className="relative">
                    <span
                        aria-hidden="true"
                        className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-white"
                    />
                    <p className="text-sm font-medium">{event.text}</p>
                    <p className="text-xs text-muted-ink">
                        {when(event.at)} · {event.by}
                        {event.from && event.to
                            ? ` · ${event.from} → ${event.to}`
                            : event.to
                              ? ` · now ${event.to}`
                              : ''}
                    </p>
                    {event.note && (
                        <p className="mt-1 rounded-lg bg-page px-3 py-2 text-sm">
                            {event.note}
                        </p>
                    )}
                </li>
            ))}
        </ol>
    );
}

/** The top of a record's own page. */
export function RecordHeader({
    back,
    backLabel,
    title,
    reference,
    subtitle,
    statuses,
    actions,
    media,
}: {
    back: () => void;
    backLabel: string;
    title: string;
    reference: string;
    subtitle?: ReactNode;
    statuses?: ReactNode;
    actions?: ReactNode;
    media?: ReactNode;
}) {
    return (
        <div className="space-y-3">
            <button
                type="button"
                onClick={back}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
            >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                {backLabel}
            </button>
            <div className={`${card} p-4 sm:p-5`}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 gap-4">
                        {media}
                        <div className="min-w-0">
                            <h2 className="text-xl font-bold tracking-tight break-words sm:text-2xl">
                                {title}
                            </h2>
                            <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-muted-ink">
                                <span className="font-mono text-xs">
                                    {reference}
                                </span>
                                <CopyButton
                                    text={reference}
                                    label="Copy reference"
                                    iconOnly
                                />
                                {subtitle && <span>· {subtitle}</span>}
                            </p>
                            {statuses && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {statuses}
                                </div>
                            )}
                        </div>
                    </div>
                    {actions && (
                        <div className="flex flex-wrap gap-2 lg:max-w-md lg:justify-end">
                            {actions}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/** Initials in a circle, used where a photo would go. */
export function Initials({
    name,
    size = 'md',
    square = false,
}: {
    name: string;
    size?: 'sm' | 'md' | 'lg';
    square?: boolean;
}) {
    const letters = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
    const sizes = {
        sm: 'h-8 w-8 text-xs',
        md: 'h-10 w-10 text-sm',
        lg: 'h-16 w-16 text-xl',
    };
    const hues = [
        'bg-blue-100 text-blue-800',
        'bg-sky-100 text-sky-800',
        'bg-indigo-100 text-indigo-800',
        'bg-teal-100 text-teal-800',
        'bg-slate-200 text-slate-800',
    ];
    const hue =
        hues[
            Array.from({ length: name.length }, (_, index) =>
                name.charCodeAt(index),
            ).reduce((sum, code) => sum + code, 0) % hues.length
        ];

    return (
        <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center font-bold ${square ? 'rounded-xl' : 'rounded-full'} ${sizes[size]} ${hue}`}
        >
            {letters || '?'}
        </span>
    );
}

/* -------------------------------------------- actions that need a reason */

/**
 * A button that asks for a reason before an admin action. Without a backend
 * it only says what would have happened.
 */
export function ActionButton({
    label,
    title,
    description,
    confirm,
    danger = false,
    needsReason = true,
    live,
    variant = 'outline',
    children,
}: {
    label: string;
    title?: string;
    description?: ReactNode;
    confirm?: string;
    danger?: boolean;
    needsReason?: boolean;
    /** Runs a real action. Without it the action is a preview. */
    live?: (reason: string) => void;
    variant?: 'outline' | 'primary' | 'danger';
    children?: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [tried, setTried] = useState(false);
    const missing = needsReason && reason.trim().length < 5;
    const buttonClass =
        variant === 'primary'
            ? primaryButton
            : variant === 'danger'
              ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50'
              : outlineButton;

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setOpen(true);
                    setTried(false);
                }}
                className={buttonClass}
            >
                {label}
            </button>
            <Dialog
                open={open}
                onOpenChange={(next) => {
                    setOpen(next);
                    if (!next) {
                        setReason('');
                    }
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{title ?? label}</DialogTitle>
                        <DialogDescription asChild>
                            <div>
                                {description}
                                {!live && (
                                    <span className="mt-2 block rounded-lg bg-sky-50 px-3 py-2 text-sky-900">
                                        This is a preview. Confirming shows what
                                        would happen; no record changes.
                                    </span>
                                )}
                            </div>
                        </DialogDescription>
                    </DialogHeader>
                    {children}
                    {needsReason && (
                        <label className="block text-sm font-medium">
                            Reason (kept in the audit log)
                            <textarea
                                value={reason}
                                onChange={(event) =>
                                    setReason(event.target.value)
                                }
                                rows={3}
                                className={`${fieldClass} mt-1.5 py-2`}
                                aria-invalid={tried && missing}
                            />
                            {tried && missing && (
                                <span
                                    role="alert"
                                    className="mt-1 block text-xs text-red-600"
                                >
                                    Write a short reason first.
                                </span>
                            )}
                        </label>
                    )}
                    <DialogFooter className="gap-2 sm:gap-2">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className={outlineButton}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (missing) {
                                    setTried(true);

                                    return;
                                }
                                if (live) {
                                    live(reason.trim());
                                } else {
                                    preview(label);
                                }
                                setOpen(false);
                                setReason('');
                            }}
                            className={
                                danger
                                    ? 'inline-flex min-h-11 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700'
                                    : primaryButton
                            }
                        >
                            {confirm ?? label}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

/* -------------------------------------------------------------- tables */

export type Column<T> = {
    id: string;
    header: string;
    cell: (row: T) => ReactNode;
    /** A value to sort by. Without it the column does not sort. */
    sort?: (row: T) => string | number;
    /** A value for the CSV file. */
    csv?: (row: T) => string | number;
    className?: string;
    /** Hide on medium screens to keep the table readable. */
    wide?: boolean;
};

export type Filter<T> = {
    id: string;
    label: string;
    options: { value: string; label: string }[];
    test: (row: T, value: string) => boolean;
};

export type BulkAction<T> = {
    label: string;
    danger?: boolean;
    run?: (rows: T[]) => void;
};

/**
 * The directory every module uses: search, filters, sorting, paging,
 * selection, CSV export, and cards instead of a table on phones.
 */
export function DataTable<T>({
    rows,
    columns,
    rowKey,
    search,
    searchLabel = 'Search',
    filters = [],
    onOpen,
    mobile,
    bulk,
    pageSize = 15,
    exportName,
    empty = 'Nothing matches.',
    toolbar,
    initialSort,
}: {
    rows: T[];
    columns: Column<T>[];
    rowKey: (row: T) => string;
    search?: (row: T) => string;
    searchLabel?: string;
    filters?: Filter<T>[];
    onOpen?: (row: T) => void;
    mobile: (row: T) => ReactNode;
    bulk?: BulkAction<T>[];
    pageSize?: number;
    exportName?: string;
    empty?: string;
    toolbar?: ReactNode;
    initialSort?: { id: string; dir: 'asc' | 'desc' };
}) {
    const [query, setQuery] = useState('');
    const [chosen, setChosen] = useState<Record<string, string>>({});
    const [sort, setSort] = useState(initialSort ?? null);
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [bulkAction, setBulkAction] = useState<BulkAction<T> | null>(null);

    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();
        let list = rows.filter(
            (row) =>
                (needle === '' ||
                    (search?.(row) ?? '').toLowerCase().includes(needle)) &&
                filters.every(
                    (filter) =>
                        !chosen[filter.id] ||
                        chosen[filter.id] === 'all' ||
                        filter.test(row, chosen[filter.id]),
                ),
        );
        const column = sort && columns.find((col) => col.id === sort.id);

        if (column?.sort) {
            const key = column.sort;
            list = [...list].sort((a, b) => {
                const left = key(a);
                const right = key(b);
                const order =
                    typeof left === 'number' && typeof right === 'number'
                        ? left - right
                        : String(left).localeCompare(String(right));

                return sort!.dir === 'asc' ? order : -order;
            });
        }

        return list;
    }, [rows, query, chosen, sort, columns, filters, search]);

    const pages = Math.max(1, Math.ceil(shown.length / pageSize));
    const current = Math.min(page, pages);
    const visible = shown.slice((current - 1) * pageSize, current * pageSize);
    const allVisibleSelected =
        visible.length > 0 && visible.every((row) => selected.has(rowKey(row)));
    const selectedRows = rows.filter((row) => selected.has(rowKey(row)));

    const toggle = (key: string) => {
        const next = new Set(selected);
        if (next.has(key)) {
            next.delete(key);
        } else {
            next.add(key);
        }
        setSelected(next);
    };

    const toggleVisible = () => {
        const next = new Set(selected);
        visible.forEach((row) =>
            allVisibleSelected
                ? next.delete(rowKey(row))
                : next.add(rowKey(row)),
        );
        setSelected(next);
    };

    const exportCsv = () => {
        const quote = (value: string | number) =>
            `"${String(value).replaceAll('"', '""')}"`;
        const header = columns
            .filter((col) => col.csv)
            .map((col) => quote(col.header));
        const lines = shown.map((row) =>
            columns
                .filter((col) => col.csv)
                .map((col) => quote(col.csv!(row)))
                .join(','),
        );
        const blob = new Blob([[header.join(','), ...lines].join('\n')], {
            type: 'text/csv',
        });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${exportName}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
        toast.success(`Downloaded ${shown.length} rows`);
    };

    const sortBy = (id: string) => {
        setSort((current) =>
            current?.id === id
                ? { id, dir: current.dir === 'asc' ? 'desc' : 'asc' }
                : { id, dir: 'asc' },
        );
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                    {search && (
                        <SearchField
                            value={query}
                            onChange={(value) => {
                                setQuery(value);
                                setPage(1);
                            }}
                            placeholder={searchLabel}
                            className="sm:max-w-xs"
                        />
                    )}
                    {filters.map((filter) => (
                        <label
                            key={filter.id}
                            className="block min-w-0 text-xs font-medium text-muted-ink sm:w-44"
                        >
                            {filter.label}
                            <select
                                value={chosen[filter.id] ?? 'all'}
                                onChange={(event) => {
                                    setChosen({
                                        ...chosen,
                                        [filter.id]: event.target.value,
                                    });
                                    setPage(1);
                                }}
                                className={`${fieldClass} mt-1`}
                            >
                                <option value="all">All</option>
                                {filter.options.map((option) => (
                                    <option
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {toolbar}
                    {exportName && (
                        <button
                            type="button"
                            onClick={exportCsv}
                            className={outlineButton}
                        >
                            <Download aria-hidden="true" className="h-4 w-4" />
                            Export CSV
                        </button>
                    )}
                </div>
            </div>

            {bulk && selected.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-brand-light px-3 py-2 text-sm">
                    <span className="font-semibold">
                        {selected.size} selected
                    </span>
                    {bulk.map((action) => (
                        <button
                            key={action.label}
                            type="button"
                            onClick={() => setBulkAction(action)}
                            className={`min-h-9 rounded-lg px-3 font-semibold ${action.danger ? 'text-red-700 hover:bg-red-50' : 'text-brand hover:bg-white'}`}
                        >
                            {action.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setSelected(new Set())}
                        className="ml-auto min-h-9 rounded-lg px-3 text-muted-ink hover:bg-white"
                    >
                        Clear
                    </button>
                </div>
            )}
            <ConfirmDialog
                open={bulkAction !== null}
                onClose={() => setBulkAction(null)}
                title={`${bulkAction?.label ?? ''}: ${selected.size} records`}
                description={
                    bulkAction?.run
                        ? undefined
                        : 'This is a preview. Confirming changes no records.'
                }
                confirm={bulkAction?.label ?? 'Confirm'}
                danger={bulkAction?.danger}
                onConfirm={() => {
                    if (bulkAction?.run) {
                        bulkAction.run(selectedRows);
                    } else if (bulkAction) {
                        preview(
                            `${bulkAction.label} for ${selected.size} records`,
                        );
                    }
                    setSelected(new Set());
                }}
            />

            {shown.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-4 py-10 text-center">
                    <Inbox
                        aria-hidden="true"
                        className="h-8 w-8 text-muted-ink"
                    />
                    <p className="mt-2 text-sm text-muted-ink">{empty}</p>
                </div>
            ) : (
                <>
                    <div className={`${card} hidden overflow-x-auto md:block`}>
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-line bg-page/60 text-xs text-muted-ink">
                                <tr>
                                    {bulk && (
                                        <th className="w-10 px-3 py-2.5">
                                            <input
                                                type="checkbox"
                                                aria-label="Select all on this page"
                                                checked={allVisibleSelected}
                                                onChange={toggleVisible}
                                                className="h-4 w-4 rounded border-line"
                                            />
                                        </th>
                                    )}
                                    {columns.map((col) => (
                                        <th
                                            key={col.id}
                                            scope="col"
                                            aria-sort={
                                                sort?.id === col.id
                                                    ? sort.dir === 'asc'
                                                        ? 'ascending'
                                                        : 'descending'
                                                    : undefined
                                            }
                                            className={`px-3 py-2.5 font-semibold whitespace-nowrap ${col.wide ? 'hidden xl:table-cell' : ''} ${col.className ?? ''}`}
                                        >
                                            {col.sort ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        sortBy(col.id)
                                                    }
                                                    className="inline-flex items-center gap-1 hover:text-ink"
                                                >
                                                    {col.header}
                                                    {sort?.id === col.id ? (
                                                        sort.dir === 'asc' ? (
                                                            <ArrowUp
                                                                aria-hidden="true"
                                                                className="h-3.5 w-3.5"
                                                            />
                                                        ) : (
                                                            <ArrowDown
                                                                aria-hidden="true"
                                                                className="h-3.5 w-3.5"
                                                            />
                                                        )
                                                    ) : (
                                                        <ArrowUpDown
                                                            aria-hidden="true"
                                                            className="h-3.5 w-3.5 opacity-40"
                                                        />
                                                    )}
                                                </button>
                                            ) : (
                                                col.header
                                            )}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {visible.map((row) => {
                                    const key = rowKey(row);

                                    return (
                                        <tr
                                            key={key}
                                            onClick={
                                                onOpen
                                                    ? () => onOpen(row)
                                                    : undefined
                                            }
                                            className={`${onOpen ? 'cursor-pointer hover:bg-brand-light/40' : ''} ${selected.has(key) ? 'bg-brand-light/60' : ''}`}
                                        >
                                            {bulk && (
                                                <td
                                                    className="px-3 py-2.5"
                                                    onClick={(event) =>
                                                        event.stopPropagation()
                                                    }
                                                >
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Select ${key}`}
                                                        checked={selected.has(
                                                            key,
                                                        )}
                                                        onChange={() =>
                                                            toggle(key)
                                                        }
                                                        className="h-4 w-4 rounded border-line"
                                                    />
                                                </td>
                                            )}
                                            {columns.map((col) => (
                                                <td
                                                    key={col.id}
                                                    className={`px-3 py-2.5 align-middle ${col.wide ? 'hidden xl:table-cell' : ''} ${col.className ?? ''}`}
                                                >
                                                    {col.cell(row)}
                                                </td>
                                            ))}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <ul className="space-y-2 md:hidden">
                        {visible.map((row) => {
                            const key = rowKey(row);

                            return (
                                <li
                                    key={key}
                                    className={`${card} flex gap-3 p-3.5 ${selected.has(key) ? 'border-brand bg-brand-light/50' : ''}`}
                                >
                                    {bulk && (
                                        <input
                                            type="checkbox"
                                            aria-label={`Select ${key}`}
                                            checked={selected.has(key)}
                                            onChange={() => toggle(key)}
                                            className="mt-1 h-5 w-5 shrink-0 rounded border-line"
                                        />
                                    )}
                                    {onOpen ? (
                                        <button
                                            type="button"
                                            onClick={() => onOpen(row)}
                                            className="min-w-0 flex-1 text-left"
                                        >
                                            {mobile(row)}
                                        </button>
                                    ) : (
                                        <div className="min-w-0 flex-1">
                                            {mobile(row)}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-ink">
                        <span>
                            {(current - 1) * pageSize + 1}–
                            {Math.min(current * pageSize, shown.length)} of{' '}
                            {count(shown.length)}
                        </span>
                        {pages > 1 && (
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={current <= 1}
                                    onClick={() => setPage(current - 1)}
                                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 font-semibold text-brand hover:bg-brand-light disabled:text-muted-ink disabled:hover:bg-transparent"
                                >
                                    <ChevronLeft
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    Previous
                                </button>
                                <span className="px-1">
                                    Page {current} of {pages}
                                </span>
                                <button
                                    type="button"
                                    disabled={current >= pages}
                                    onClick={() => setPage(current + 1)}
                                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 font-semibold text-brand hover:bg-brand-light disabled:text-muted-ink disabled:hover:bg-transparent"
                                >
                                    Next
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

/** A title, a line and a status for phone cards. */
export function CardLine({
    title,
    meta,
    right,
    badges,
    media,
}: {
    title: ReactNode;
    meta?: ReactNode;
    right?: ReactNode;
    badges?: ReactNode;
    media?: ReactNode;
}) {
    return (
        <div className="flex gap-3">
            {media}
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate font-semibold">{title}</p>
                    {right && (
                        <span className="shrink-0 text-sm font-bold">
                            {right}
                        </span>
                    )}
                </div>
                {meta && (
                    <p className="truncate text-xs text-muted-ink">{meta}</p>
                )}
                {badges && (
                    <div className="mt-2 flex flex-wrap gap-1.5">{badges}</div>
                )}
            </div>
        </div>
    );
}

/** A labelled section inside a record page. */
export function Block({
    title,
    action,
    children,
    tag,
}: {
    title: string;
    action?: ReactNode;
    children: ReactNode;
    tag?: 'live' | 'sample';
}) {
    return (
        <section className={`${card} min-w-0 p-4 sm:p-5`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-bold">
                    {title}
                    {tag === 'live' && <LiveTag />}
                    {tag === 'sample' && <SampleTag />}
                </h3>
                {action}
            </div>
            {children}
        </section>
    );
}

/** How one payment is shared out. Every row is money; the last is the total. */
export function Allocation({
    rows,
}: {
    rows: { label: string; amount: number; note?: string; strong?: boolean }[];
}) {
    return (
        <dl className="divide-y divide-line text-sm">
            {rows.map((row) => (
                <div
                    key={row.label}
                    className={`flex items-baseline justify-between gap-3 py-2 ${row.strong ? 'font-bold' : ''}`}
                >
                    <dt className="min-w-0">
                        {row.label}
                        {row.note && (
                            <span className="block text-xs font-normal text-muted-ink">
                                {row.note}
                            </span>
                        )}
                    </dt>
                    <dd
                        className={`shrink-0 whitespace-nowrap ${row.amount < 0 ? 'text-red-700' : ''}`}
                    >
                        {row.amount < 0 ? '− ' : ''}
                        {money(Math.abs(row.amount))}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** A dashed note for something that will need a backend or a decision. */
export function NotYet({ children }: { children: ReactNode }) {
    return (
        <p className="rounded-xl border border-dashed border-line bg-white px-4 py-3 text-sm text-muted-ink">
            {children}
        </p>
    );
}

export const primary = primaryButton;

/** The reporting period every chart on a page shares. */
export function RangePicker<T extends string>({
    value,
    onChange,
    options,
}: {
    value: T;
    onChange: (value: T) => void;
    options: { id: T; label: string }[];
}) {
    return (
        <div
            role="radiogroup"
            aria-label="Reporting period"
            className="inline-flex max-w-full overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line"
        >
            {options.map((option) => (
                <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={option.id === value}
                    onClick={() => onChange(option.id)}
                    className={`min-h-9 shrink-0 rounded-lg px-3 text-sm font-semibold transition-colors ${
                        option.id === value
                            ? 'bg-navy text-white shadow-sm'
                            : 'text-slate-600 hover:bg-page'
                    }`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

/** “+12% vs the 30 days before”. */
export function Trend({ value, since }: { value: number; since: string }) {
    const up = value >= 0;

    return (
        <span className="inline-flex flex-wrap items-center gap-1">
            <span
                className={`rounded-full px-1.5 py-0.5 font-semibold ${up ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
            >
                {up ? '▲' : '▼'} {up ? '+' : ''}
                {value}%
            </span>
            <span>vs {since}</span>
        </span>
    );
}
