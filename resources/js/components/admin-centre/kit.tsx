import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ArrowUpDown,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Download,
    FlaskConical,
    Inbox,
    Radio,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
    Children,
    createContext,
    Fragment,
    isValidElement,
    useContext,
    useEffect,
    useState,
} from 'react';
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
    Tabs,
} from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import type { Tone } from '@/components/workspace/ui';
import { money } from '@/lib/shop';

export {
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

/** One entry in a record's history. */
export type TimelineEvent = {
    at: string;
    text: string;
    by: string;
    from?: string | null;
    to?: string | null;
    note?: string | null;
};

/** The one surface every admin page is built from: white, thin border. */
export const card = 'rounded-xl border border-line bg-white';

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

/** “10 minutes ago”, “3 days ago”; older dates in full. */
export const relative = (iso?: string | null) => {
    if (!iso) {
        return '—';
    }

    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    const plural = (value: number, unit: string) =>
        `${value} ${unit}${value === 1 ? '' : 's'} ago`;

    if (minutes < 1) {
        return 'just now';
    }

    if (minutes < 60) {
        return plural(minutes, 'minute');
    }

    if (minutes < 60 * 24) {
        return plural(Math.round(minutes / 60), 'hour');
    }

    if (minutes < 60 * 24 * 30) {
        return plural(Math.round(minutes / (60 * 24)), 'day');
    }

    return day(iso);
};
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
    in_transit: 'On the way',
    partially_refunded: 'Part refunded',
    awaiting_dispatch: 'Waiting for dispatch',
    awaiting_review: 'Waiting for review',
    awaiting_seller: 'Waiting for seller',
    awaiting_customer: 'Waiting for customer',
    awaiting_item: 'Waiting for item',
    not_started: 'Not started',
    under_review: 'Being reviewed',
    on_hold: 'On hold',
    assigned: 'Rider assigned',
    new: 'New',
    unpaid: 'Not paid',
    processing: 'Being prepared',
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

const NOTICE_KEY = 'shopmate.admin.sampleNotice';

/**
 * One short line that says what is real and what is not. It can be put away;
 * after that it shrinks to a small link that opens it again.
 */
export function SampleNotice({ children }: { children?: ReactNode }) {
    const [hidden, setHidden] = useState(false);

    useEffect(() => {
        setHidden(window.localStorage.getItem(NOTICE_KEY) === 'hidden');
    }, []);

    const toggle = (next: boolean) => {
        setHidden(next);
        window.localStorage.setItem(NOTICE_KEY, next ? 'hidden' : 'shown');
    };

    if (hidden) {
        return (
            <button
                type="button"
                onClick={() => toggle(false)}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-sky-800 hover:underline"
            >
                <FlaskConical aria-hidden="true" className="h-4 w-4" />
                About the sample figures on this page
            </button>
        );
    }

    return (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 py-2.5 pr-1 pl-3.5 text-sm text-sky-900">
            <FlaskConical
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-600"
            />
            <p className="min-w-0 flex-1 py-0.5">
                Sample figures are examples and are not real marketplace
                results.{' '}
                {children ??
                    'Buttons on sample records show what would happen and change nothing.'}
            </p>
            <button
                type="button"
                onClick={() => toggle(true)}
                aria-label="Hide this explanation"
                className="-my-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sky-700 hover:bg-sky-100"
            >
                <X aria-hidden="true" className="h-4 w-4" />
            </button>
        </div>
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
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
                {/* On phones the top bar already shows the page title. */}
                <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold tracking-tight max-md:sr-only">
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
                {(description || tag) && (
                    <p className="text-sm text-muted-ink md:mt-1">
                        {tag && (
                            <span className="mr-2 inline-flex gap-1 align-middle md:hidden">
                                {tag !== 'sample' && <LiveTag />}
                                {tag !== 'live' && <SampleTag />}
                            </span>
                        )}
                        {description}
                    </p>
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

/** A titled white section. */
export function Panel({
    title,
    action,
    className = '',
    sample = false,
    flush = false,
    info,
    children,
}: {
    title?: string;
    action?: ReactNode;
    /** A small information icon beside the title. */
    info?: ReactNode;
    className?: string;
    sample?: boolean;
    flush?: boolean;
    children: ReactNode;
}) {
    return (
        <section className={`${card} min-w-0 ${className}`}>
            {(title || action) && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 pt-3.5 pb-2.5">
                    <h2 className="flex items-center gap-2 text-base font-semibold">
                        {title}
                        {info}
                        {sample && <SampleTag />}
                    </h2>
                    {action}
                </div>
            )}
            <div
                className={
                    flush ? '' : `px-4 pb-4 ${title || action ? '' : 'pt-4'}`
                }
            >
                {children}
            </div>
        </section>
    );
}

/** A button that shows or hides secondary information. */
export function Disclosure({
    label,
    children,
    defaultOpen = false,
}: {
    label: string;
    children: ReactNode;
    defaultOpen?: boolean;
}) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold text-brand hover:underline"
            >
                {label}
                <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {open && <div className="pt-1">{children}</div>}
        </div>
    );
}

/** The figures behind a chart, for people who cannot see it. */
export function ChartTable({
    rows,
    label,
    format,
}: {
    rows: { label: string; value: number }[];
    label: string;
    format: (value: number) => string;
}) {
    return (
        <details className="mt-2 text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-brand">
                Show these figures as a table
            </summary>
            <div className="max-h-64 overflow-y-auto">
                <table className="w-full">
                    <caption className="sr-only">{label}</caption>
                    <thead className="text-left text-xs text-muted-ink">
                        <tr>
                            <th scope="col" className="py-1.5 font-medium">
                                Period
                            </th>
                            <th
                                scope="col"
                                className="py-1.5 text-right font-medium"
                            >
                                {label}
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {rows.map((row) => (
                            <tr key={row.label}>
                                <td className="py-1.5">{row.label}</td>
                                <td className="py-1.5 text-right tabular-nums">
                                    {format(row.value)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

/**
 * The Super Admin Centre's numbers as small tiles: one thin-bordered tile per
 * figure, as many per row as the width allows (so it works with the sidebar
 * open or collapsed). Phones show the first eight and the rest open on request.
 */
export function StatTiles({
    children,
    label = 'Summary',
}: {
    children: ReactNode;
    label?: string;
}) {
    const [open, setOpen] = useState(false);
    const items = Children.toArray(children);
    const phoneLimit = 8;

    return (
        <section aria-label={label}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]">
                {items.map((item, index) => (
                    <div
                        key={index}
                        className={`min-w-0 ${!open && index >= phoneLimit ? 'max-sm:hidden' : ''}`}
                    >
                        {item}
                    </div>
                ))}
            </div>
            {items.length > phoneLimit && (
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold text-brand hover:bg-brand-light sm:hidden"
                >
                    {open ? 'Show fewer numbers' : 'Show more numbers'}
                    <ChevronDown
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 ${open ? 'rotate-180' : ''}`}
                    />
                </button>
            )}
        </section>
    );
}

/**
 * One compact tile: a small label over the value, with an optional line of
 * support. A value of null means the figure is unavailable and shows a dash
 * (never a zero); `loading` shows a placeholder of the same size. With
 * `onClick` the whole tile is a button.
 */
export function StatTile({
    label,
    value,
    note,
    tone = 'default',
    onClick,
    icon: Icon,
    loading = false,
}: {
    label: string;
    value: ReactNode | null;
    note?: ReactNode;
    tone?: 'default' | 'warn' | 'bad' | 'good';
    onClick?: () => void;
    icon?: LucideIcon;
    loading?: boolean;
}) {
    const valueTone = {
        default: 'text-ink',
        warn: 'text-amber-700',
        bad: 'text-red-700',
        good: 'text-green-700',
    }[tone];
    const dot = {
        default: '',
        warn: 'bg-amber-500',
        bad: 'bg-red-500',
        good: 'bg-green-500',
    }[tone];
    const unavailable = value === null || value === undefined;
    const box =
        'block h-full w-full min-w-0 rounded-lg border border-line bg-white px-2.5 py-1 text-left';

    if (loading) {
        return (
            <div className={box} aria-busy="true">
                <span className="block h-3 w-16 animate-pulse rounded bg-page" />
                <span className="mt-1.5 block h-4 w-10 animate-pulse rounded bg-page" />
            </div>
        );
    }

    const body = (
        <>
            <span className="flex items-center gap-1 text-xs leading-4 text-muted-ink">
                {dot ? (
                    <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
                    />
                ) : (
                    Icon && (
                        <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                    )
                )}
                <span className="truncate">{label}</span>
            </span>
            <span
                className={`block text-base leading-6 font-semibold break-words tabular-nums ${unavailable ? 'text-muted-ink' : valueTone}`}
                title={unavailable ? 'Not available' : undefined}
            >
                {unavailable ? (
                    <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">Not available</span>
                    </>
                ) : (
                    value
                )}
            </span>
            {note && (
                <span className="block truncate text-xs leading-4 text-muted-ink">
                    {note}
                </span>
            )}
        </>
    );

    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className={`${box} hover:border-brand/40 hover:bg-page focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none`}
        >
            {body}
        </button>
    ) : (
        <div className={box}>{body}</div>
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
            <div className={`${card} p-4`}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 gap-4">
                        {media}
                        <div className="min-w-0">
                            <h2 className="text-xl font-bold tracking-tight break-words">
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
                        <div className="hidden gap-2 lg:flex lg:max-w-md lg:flex-wrap lg:justify-end">
                            {actions}
                        </div>
                    )}
                </div>
            </div>
            {actions && <PhoneActions actions={actions} />}
        </div>
    );
}

/**
 * On phones and tablets a record's actions stay at the bottom of the screen,
 * above the navigation bar. The last two (the main ones) show; the rest are
 * under “More actions”.
 */
function PhoneActions({ actions }: { actions: ReactNode }) {
    const [more, setMore] = useState(false);
    const list = Children.toArray(
        isValidElement<{ children?: ReactNode }>(actions) &&
            actions.type === Fragment
            ? actions.props.children
            : actions,
    ).filter(Boolean);
    const main = list.slice(-2);
    const rest = list.slice(0, -2);

    return (
        <div
            data-sticky-actions
            className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex gap-2 border-t border-line bg-white px-3 py-2 lg:hidden [&>*]:min-w-0 [&>*]:flex-1"
        >
            {rest.length > 0 && (
                <>
                    <button
                        type="button"
                        onClick={() => setMore(true)}
                        className={`${outlineButton} !flex-none`}
                    >
                        More
                    </button>
                    <Sheet open={more} onOpenChange={setMore}>
                        <SheetContent
                            side="bottom"
                            className="gap-0 rounded-t-2xl bg-white p-0 pb-[env(safe-area-inset-bottom)]"
                        >
                            <div className="border-b border-line px-4 py-3">
                                <SheetTitle>More actions</SheetTitle>
                                <SheetDescription className="sr-only">
                                    Other things you can do with this record
                                </SheetDescription>
                            </div>
                            <div className="grid gap-2 p-4 [&>*]:w-full">
                                {rest}
                            </div>
                        </SheetContent>
                    </Sheet>
                </>
            )}
            {main}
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
    onDone,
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
    /** Runs after the action is confirmed, live or preview. */
    onDone?: (reason: string) => void;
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
                                onDone?.(reason.trim());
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

/** What a list remembers while someone opens a record and comes back. */
type TableState = {
    query: string;
    chosen: Record<string, string>;
    sort: { id: string; dir: 'asc' | 'desc' } | null;
    page: number;
};

const readTableState = (key: string): TableState | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    try {
        const saved = JSON.parse(
            window.sessionStorage.getItem(key) ?? 'null',
        ) as TableState | null;

        return saved && typeof saved.query === 'string' ? saved : null;
    } catch {
        return null;
    }
};

/**
 * The list every module uses. Wide screens get a table; phones get compact
 * rows that open the record. Search, status tabs with counts, filters as
 * removable chips (in a bottom sheet on phones), sorting, selection and CSV
 * export. Search and filters are kept while a record is open.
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
    initialFilters,
    tabsFrom = 'status',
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
    /** Filters chosen when the list first opens, by filter id. */
    initialFilters?: Record<string, string>;
    /** The filter shown as tabs with counts, when it has eight options or fewer. */
    tabsFrom?: string;
}) {
    const { section } = useCentre();
    const stateKey = `shopmate.admin.list.${section}.${exportName ?? columns.map((col) => col.id).join('-')}`;
    const [saved] = useState(() => readTableState(stateKey));
    const [query, setQuery] = useState(saved?.query ?? '');
    const [chosen, setChosen] = useState<Record<string, string>>(
        saved?.chosen ?? initialFilters ?? {},
    );
    const [sort, setSort] = useState(saved?.sort ?? initialSort ?? null);
    const [page, setPage] = useState(saved?.page ?? 1);
    const [phoneCount, setPhoneCount] = useState(pageSize);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [bulkAction, setBulkAction] = useState<BulkAction<T> | null>(null);
    const [sheet, setSheet] = useState(false);

    useEffect(() => {
        window.sessionStorage.setItem(
            stateKey,
            JSON.stringify({ query, chosen, sort, page }),
        );
    }, [stateKey, query, chosen, sort, page]);

    const tabFilter = filters.find(
        (filter) => filter.id === tabsFrom && filter.options.length <= 8,
    );
    const otherFilters = filters.filter((filter) => filter !== tabFilter);

    const matches = (row: T, skip?: Filter<T>) => {
        const needle = query.trim().toLowerCase();

        return (
            (needle === '' ||
                (search?.(row) ?? '').toLowerCase().includes(needle)) &&
            filters.every(
                (filter) =>
                    filter === skip ||
                    !chosen[filter.id] ||
                    chosen[filter.id] === 'all' ||
                    filter.test(row, chosen[filter.id]),
            )
        );
    };

    const shown = (() => {
        let list = rows.filter((row) => matches(row));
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
    })();

    const tabRows = tabFilter
        ? rows.filter((row) => matches(row, tabFilter))
        : [];
    const pages = Math.max(1, Math.ceil(shown.length / pageSize));
    const current = Math.min(page, pages);
    const visible = shown.slice((current - 1) * pageSize, current * pageSize);
    const phoneRows = shown.slice(0, phoneCount);
    const allVisibleSelected =
        visible.length > 0 && visible.every((row) => selected.has(rowKey(row)));
    const selectedRows = rows.filter((row) => selected.has(rowKey(row)));
    const activeFilters = otherFilters.filter(
        (filter) => chosen[filter.id] && chosen[filter.id] !== 'all',
    );
    const narrowed =
        query.trim() !== '' ||
        filters.some(
            (filter) => chosen[filter.id] && chosen[filter.id] !== 'all',
        );
    const sortable = columns.filter((col) => col.sort);

    const choose = (id: string, value: string) => {
        setChosen({ ...chosen, [id]: value });
        setPage(1);
        setPhoneCount(pageSize);
    };

    const clearAll = () => {
        setQuery('');
        setChosen({});
        setPage(1);
        setPhoneCount(pageSize);
    };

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

    const optionLabel = (filter: Filter<T>, value: string) =>
        filter.options.find((option) => option.value === value)?.label ?? value;

    const filterSelect = (filter: Filter<T>, phone: boolean) => (
        <label
            key={filter.id}
            className={`block min-w-0 text-xs font-medium text-muted-ink ${phone ? 'text-sm' : 'w-44'}`}
        >
            {filter.label}
            <select
                value={chosen[filter.id] ?? 'all'}
                onChange={(event) => choose(filter.id, event.target.value)}
                className={`${fieldClass} mt-1`}
            >
                <option value="all">All</option>
                {filter.options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );

    return (
        <div className="space-y-3">
            {tabFilter && (
                <Tabs
                    label={tabFilter.label}
                    value={chosen[tabFilter.id] ?? 'all'}
                    onChange={(value) => choose(tabFilter.id, value)}
                    tabs={[
                        { id: 'all', label: 'All', count: tabRows.length },
                        ...tabFilter.options.map((option) => ({
                            id: option.value,
                            label: option.label,
                            count: tabRows.filter((row) =>
                                tabFilter.test(row, option.value),
                            ).length,
                        })),
                    ]}
                />
            )}

            <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-1 items-end gap-2 md:flex-wrap">
                    {search && (
                        <SearchField
                            value={query}
                            onChange={(value) => {
                                setQuery(value);
                                setPage(1);
                                setPhoneCount(pageSize);
                            }}
                            placeholder={searchLabel}
                            className="min-w-0 flex-1 md:max-w-xs md:flex-none"
                        />
                    )}
                    <div className="hidden items-end gap-2 md:flex md:flex-wrap">
                        {otherFilters.map((filter) =>
                            filterSelect(filter, false),
                        )}
                    </div>
                    {(otherFilters.length > 0 || sortable.length > 0) && (
                        <button
                            type="button"
                            onClick={() => setSheet(true)}
                            className={`${outlineButton} shrink-0 md:hidden`}
                        >
                            <SlidersHorizontal
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            {otherFilters.length > 0 ? 'Filter' : 'Sort'}
                            {activeFilters.length > 0 && (
                                <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                                    {activeFilters.length}
                                </span>
                            )}
                        </button>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2 empty:hidden">
                    {toolbar}
                    {exportName && (
                        <button
                            type="button"
                            onClick={exportCsv}
                            className={`${outlineButton} max-md:hidden`}
                        >
                            <Download aria-hidden="true" className="h-4 w-4" />
                            Export CSV
                        </button>
                    )}
                </div>
            </div>

            {activeFilters.length > 0 && (
                <ul
                    aria-label="Active filters"
                    className="flex flex-wrap gap-2"
                >
                    {activeFilters.map((filter) => (
                        <li key={filter.id}>
                            <button
                                type="button"
                                onClick={() => choose(filter.id, 'all')}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-light pr-2 pl-3 text-sm text-brand hover:bg-brand-soft"
                            >
                                <span>
                                    {filter.label}:{' '}
                                    <strong className="font-semibold">
                                        {optionLabel(filter, chosen[filter.id])}
                                    </strong>
                                </span>
                                <X aria-hidden="true" className="h-4 w-4" />
                                <span className="sr-only">
                                    Remove this filter
                                </span>
                            </button>
                        </li>
                    ))}
                    {activeFilters.length > 1 && (
                        <li>
                            <button
                                type="button"
                                onClick={() => {
                                    const next = { ...chosen };
                                    otherFilters.forEach(
                                        (filter) => delete next[filter.id],
                                    );
                                    setChosen(next);
                                }}
                                className="min-h-9 px-2 text-sm font-semibold text-muted-ink hover:text-ink"
                            >
                                Clear filters
                            </button>
                        </li>
                    )}
                </ul>
            )}

            <Sheet open={sheet} onOpenChange={setSheet}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl bg-white p-0 pb-[env(safe-area-inset-bottom)]"
                >
                    <div className="border-b border-line px-4 py-3">
                        <SheetTitle>Filter and sort</SheetTitle>
                        <SheetDescription className="sr-only">
                            Narrow down and order this list
                        </SheetDescription>
                    </div>
                    <div className="space-y-4 px-4 py-4">
                        {otherFilters.map((filter) =>
                            filterSelect(filter, true),
                        )}
                        {sortable.length > 0 && (
                            <label className="block text-sm font-medium text-muted-ink">
                                Sort by
                                <select
                                    value={sort ? `${sort.id}:${sort.dir}` : ''}
                                    onChange={(event) => {
                                        const [id, dir] =
                                            event.target.value.split(':');
                                        setSort(
                                            id
                                                ? {
                                                      id,
                                                      dir: dir as
                                                          | 'asc'
                                                          | 'desc',
                                                  }
                                                : null,
                                        );
                                    }}
                                    className={`${fieldClass} mt-1`}
                                >
                                    <option value="">Default order</option>
                                    {sortable.flatMap((col) => [
                                        <option
                                            key={`${col.id}-asc`}
                                            value={`${col.id}:asc`}
                                        >
                                            {col.header}: lowest or A first
                                        </option>,
                                        <option
                                            key={`${col.id}-desc`}
                                            value={`${col.id}:desc`}
                                        >
                                            {col.header}: highest or newest
                                            first
                                        </option>,
                                    ])}
                                </select>
                            </label>
                        )}
                        {exportName && (
                            <button
                                type="button"
                                onClick={exportCsv}
                                className={`${outlineButton} w-full`}
                            >
                                <Download
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Download these {count(shown.length)} rows as CSV
                            </button>
                        )}
                    </div>
                    <div className="sticky bottom-0 flex gap-2 border-t border-line bg-white px-4 py-3">
                        {narrowed && (
                            <button
                                type="button"
                                onClick={clearAll}
                                className={`${outlineButton} flex-1`}
                            >
                                Clear all
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setSheet(false)}
                            className={`${primaryButton} flex-1`}
                        >
                            Show {count(shown.length)} result
                            {shown.length === 1 ? '' : 's'}
                        </button>
                    </div>
                </SheetContent>
            </Sheet>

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
                            className={`min-h-11 rounded-lg px-3 font-semibold ${action.danger ? 'text-red-700 hover:bg-red-50' : 'text-brand hover:bg-white'}`}
                        >
                            {action.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setSelected(new Set())}
                        className="ml-auto min-h-11 rounded-lg px-3 text-muted-ink hover:bg-white"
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
                <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center">
                    <Inbox
                        aria-hidden="true"
                        className="h-7 w-7 text-muted-ink"
                    />
                    <p className="mt-2 text-sm text-muted-ink">
                        {narrowed
                            ? 'Nothing matches this search or these filters.'
                            : empty}
                    </p>
                    {narrowed && (
                        <button
                            type="button"
                            onClick={clearAll}
                            className="mt-2 min-h-11 px-3 text-sm font-semibold text-brand hover:underline"
                        >
                            Clear search and filters
                        </button>
                    )}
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

                    <ul
                        className={`${card} divide-y divide-line overflow-hidden md:hidden`}
                    >
                        {phoneRows.map((row) => {
                            const key = rowKey(row);

                            return (
                                <li
                                    key={key}
                                    className={`flex items-center gap-3 ${selected.has(key) ? 'bg-brand-light/60' : ''}`}
                                >
                                    {bulk && (
                                        <label className="flex h-11 w-11 shrink-0 items-center justify-center self-start pl-2">
                                            <input
                                                type="checkbox"
                                                aria-label={`Select ${key}`}
                                                checked={selected.has(key)}
                                                onChange={() => toggle(key)}
                                                className="h-5 w-5 rounded border-line"
                                            />
                                        </label>
                                    )}
                                    {onOpen ? (
                                        <button
                                            type="button"
                                            onClick={() => onOpen(row)}
                                            className={`flex min-h-14 min-w-0 flex-1 items-center gap-2 py-3 pr-2 text-left active:bg-page ${bulk ? '' : 'pl-3.5'}`}
                                        >
                                            <span className="min-w-0 flex-1">
                                                {mobile(row)}
                                            </span>
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="h-4 w-4 shrink-0 text-muted-ink"
                                            />
                                        </button>
                                    ) : (
                                        <div
                                            className={`min-w-0 flex-1 py-3 pr-3.5 ${bulk ? '' : 'pl-3.5'}`}
                                        >
                                            {mobile(row)}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>

                    <div className="flex flex-col items-center gap-1 text-sm text-muted-ink md:hidden">
                        <span>
                            Showing {count(phoneRows.length)} of{' '}
                            {count(shown.length)}
                        </span>
                        {phoneRows.length < shown.length && (
                            <button
                                type="button"
                                onClick={() =>
                                    setPhoneCount(phoneCount + pageSize)
                                }
                                className={`${outlineButton} w-full`}
                            >
                                Load more
                            </button>
                        )}
                    </div>

                    <div className="hidden flex-wrap items-center justify-between gap-2 text-sm text-muted-ink md:flex">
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
        <section className={`${card} min-w-0 p-4`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-semibold">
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
                <span aria-hidden="true">{up ? '▲' : '▼'}</span>{' '}
                {Math.abs(value)}%
            </span>
            <span>
                {up ? 'more' : 'less'} than {since}
            </span>
        </span>
    );
}
