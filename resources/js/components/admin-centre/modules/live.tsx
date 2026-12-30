import { ChevronLeft, ChevronRight, ExternalLink, Inbox } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveTick } from '@/components/admin-centre/live-pulse';
import { OverviewBoard } from '@/components/admin-centre/modules/overview';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
    ActionButton,
    ChartTable,
    EmptyPanel,
    Facts,
    StatTile,
    StatTiles,
    PageIntro,
    Panel,
    RecordHeader,
    SearchField,
    SelectField,
    Status,
    Timeline,
    axisMoney,
    card,
    count,
    day,
    fieldClass,
    money,
    outlineButton,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import type { TimelineEvent } from '@/components/admin-centre/kit';
import { isSection } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import { AreaChart } from '@/components/supplier/charts';

/* -------------------------------------------------------------- types */

type Kind = 'text' | 'money' | 'count' | 'date' | 'datetime' | 'status';
type Column = { id: string; header: string; kind: Kind };
type Option = { value: string; label: string };
type FilterDef = { id: string; label: string; options: Option[] };
type Field = {
    id: string;
    label: string;
    type:
        | 'text'
        | 'textarea'
        | 'number'
        | 'date'
        | 'datetime-local'
        | 'select'
        | 'checkboxes';
    options: Option[] | null;
    required: boolean;
    value?: string | null;
};

const defaults = (fields: Field[]): Record<string, string> =>
    Object.fromEntries(
        fields.filter((f) => f.value).map((f) => [f.id, f.value as string]),
    );
type ActionDef = {
    id: string;
    label: string;
    reason: boolean;
    fields: Field[];
    danger: boolean;
    note: string | null;
};
type Link = { section: string; record?: string };
type Row = Record<string, unknown> & { id: string; link?: Link };
type SummaryItem = {
    label: string;
    value: number | string;
    kind: string;
    tone?: string;
};
type Series = {
    label: string;
    kind: string;
    points: { date: string; value: number }[];
};
type Listing = {
    title: string;
    description: string;
    empty: string;
    columns: Column[];
    filters: FilterDef[];
    summary: SummaryItem[];
    series: Series[];
    creator: { label: string; fields: Field[] } | null;
    records?: boolean;
    rows: Row[];
    page: { current: number; last: number; total: number; perPage: number };
};
type DetailTable = { title: string; columns: Column[]; rows: Row[] };
type Detail = {
    title: string;
    subtitle?: string | null;
    status?: string;
    image?: string | null;
    facts: [string, unknown, Kind][];
    warnings?: string[];
    links?: {
        label: string;
        section?: string;
        record?: string;
        href?: string;
    }[];
    tables?: DetailTable[];
    timeline?: TimelineEvent[];
};
type Shown = { detail: Detail; actions: ActionDef[] };

/* ------------------------------------------------------------ request */

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );

class RequestError extends Error {}

async function call<T>(url: string, body?: object): Promise<T> {
    const response = await fetch(url, {
        method: body ? 'POST' : 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            ...(body
                ? { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() }
                : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        const first = data.errors ? Object.values(data.errors)[0]?.[0] : null;
        throw new RequestError(
            first ||
                data.message ||
                (response.status === 403
                    ? 'You do not have access to this.'
                    : response.status === 404
                      ? 'This record could not be found.'
                      : 'Something went wrong. Try again.'),
        );
    }

    return data as T;
}

const base = (section: string) => `/admin/centre/${section}`;

/* ------------------------------------------------------------- values */

function Value({ value, kind }: { value: unknown; kind: Kind }) {
    if (value === null || value === undefined || value === '') {
        return <span className="text-muted-ink">—</span>;
    }

    const text = asText(value);

    switch (kind) {
        case 'money':
            return <span className="tabular-nums">{money(Number(value))}</span>;
        case 'count':
            return (
                <span className="tabular-nums">
                    {typeof value === 'number' ? count(value) : text}
                </span>
            );
        case 'date':
            return <>{day(text)}</>;
        case 'datetime':
            return <>{when(text)}</>;
        case 'status':
            return <Status value={text} />;
        default:
            return <>{text}</>;
    }
}

/** Server values are text, numbers or flags; anything else is shown as data. */
const asText = (value: unknown): string =>
    typeof value === 'string'
        ? value
        : typeof value === 'number' || typeof value === 'boolean'
          ? `${value}`
          : JSON.stringify(value);

const summaryValue = (item: SummaryItem) =>
    typeof item.value === 'number'
        ? item.kind === 'money'
            ? money(item.value)
            : count(item.value)
        : item.value;

const figureTone = (tone?: string) =>
    tone === 'warn' ? 'warn' : tone === 'bad' ? 'bad' : 'default';

/* ------------------------------------------------------------- the page */

/**
 * One Admin Centre page served from the database: figures, a searchable,
 * filterable and paged list, and each record with its history and the
 * actions the server allows for the person looking.
 */
export function LiveSection({
    section,
    record,
}: {
    section: SectionId;
    record: string | null;
}) {
    if (section === 'overview' && !record) {
        return <OverviewBoard />;
    }

    return record ? (
        <RecordView section={section} record={record} />
    ) : (
        <ListView section={section} />
    );
}

function ListView({ section }: { section: SectionId }) {
    const { go } = useCentre();
    const [query, setQuery] = useState('');
    const [typed, setTyped] = useState(() =>
        typeof window === 'undefined'
            ? ''
            : (new URLSearchParams(window.location.search).get('q') ?? ''),
    );
    const [filters, setFilters] = useState<Record<string, string>>({});
    const [page, setPage] = useState(1);
    const [data, setData] = useState<Listing | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [reload, setReload] = useState(0);
    const live = useLiveTick();
    const seen = useRef(live);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setQuery(typed.trim());
            setPage(1);
        }, 300);

        return () => window.clearTimeout(timer);
    }, [typed]);

    useEffect(() => {
        let cancelled = false;
        // A live update replaces the figures in place, without saying "Loading".
        const quiet = seen.current !== live;
        seen.current = live;
        const params = new URLSearchParams();
        if (query) {
            params.set('q', query);
        }
        if (page > 1) {
            params.set('page', String(page));
        }
        Object.entries(filters).forEach(([key, value]) => {
            if (value) {
                params.set(`filter[${key}]`, value);
            }
        });
        setLoading(!quiet);
        call<Listing>(`${base(section)}?${params.toString()}`)
            .then((body) => {
                if (!cancelled) {
                    setData((before) =>
                        page > 1 && before && !quiet
                            ? {
                                  ...body,
                                  summary: before.summary,
                                  series: before.series,
                              }
                            : body,
                    );
                    setFailed(null);
                }
            })
            .catch((error: Error) => !cancelled && setFailed(error.message))
            .finally(() => !cancelled && setLoading(false));

        return () => {
            cancelled = true;
        };
    }, [section, query, filters, page, reload, live]);

    const open = (row: Row) => {
        if (row.link && isSection(row.link.section)) {
            go(row.link.section, row.link.record ?? null);
        } else {
            go(section, row.id);
        }
    };

    if (failed && !data) {
        return (
            <div className="space-y-4">
                <PageIntro title="This page could not load" tag="live" />
                <EmptyPanel icon={Inbox} title={failed} />
            </div>
        );
    }

    if (!data) {
        return <Loading />;
    }

    const filtered = query !== '' || Object.values(filters).some(Boolean);

    return (
        <div className="space-y-4">
            <PageIntro
                title={data.title}
                description={data.description}
                tag="live"
                actions={
                    data.creator && (
                        <Act
                            action={{
                                id: 'create',
                                label: data.creator.label,
                                reason: false,
                                fields: data.creator.fields,
                                danger: false,
                                note: null,
                            }}
                            primary
                            run={(input) =>
                                call<{ message: string }>(base(section), input)
                            }
                            done={(message) => {
                                toast.success(message);
                                setReload((n) => n + 1);
                            }}
                        />
                    )
                }
            />

            {data.summary.length > 0 && (
                <StatTiles label={`${data.title} summary`}>
                    {data.summary.map((item) => (
                        <StatTile
                            key={item.label}
                            label={item.label}
                            value={summaryValue(item)}
                            tone={
                                typeof item.value === 'number' &&
                                item.value === 0
                                    ? 'default'
                                    : figureTone(item.tone)
                            }
                        />
                    ))}
                </StatTiles>
            )}

            {data.series.map((series) => (
                <Panel
                    key={series.label}
                    title={`${series.label}, last 30 days`}
                >
                    <AreaChart
                        data={series.points.map((point) => ({
                            label: day(point.date),
                            value: point.value,
                        }))}
                        title={series.label}
                        format={
                            series.kind === 'money'
                                ? money
                                : (value) => count(value)
                        }
                        axisFormat={
                            series.kind === 'money'
                                ? axisMoney
                                : (value) => String(value)
                        }
                    />
                    <ChartTable
                        rows={series.points.map((point) => ({
                            label: day(point.date),
                            value: point.value,
                        }))}
                        label={series.label}
                        format={
                            series.kind === 'money'
                                ? money
                                : (value) => count(value)
                        }
                    />
                </Panel>
            ))}

            <section className={`${card} min-w-0`}>
                {(data.filters.length > 0 || data.columns.length > 0) && (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-2 border-b border-line p-3 sm:flex sm:flex-row sm:flex-wrap sm:items-end sm:gap-3">
                        <div className="col-span-2 sm:col-auto">
                            <SearchField
                                value={typed}
                                onChange={setTyped}
                                placeholder={`Search ${data.title.toLowerCase()}`}
                            />
                        </div>
                        {data.filters.map((filter) => (
                            <SelectField
                                key={filter.id}
                                label={filter.label}
                                value={filters[filter.id] ?? ''}
                                onChange={(value) => {
                                    setFilters({
                                        ...filters,
                                        [filter.id]: value,
                                    });
                                    setPage(1);
                                }}
                                options={[
                                    { value: '', label: 'All' },
                                    ...filter.options,
                                ]}
                            />
                        ))}
                        <p
                            className="col-span-2 text-sm text-muted-ink sm:col-auto sm:ml-auto"
                            aria-live="polite"
                        >
                            {loading
                                ? 'Loading…'
                                : `${count(data.page.total)} found`}
                        </p>
                    </div>
                )}

                {data.rows.length === 0 ? (
                    <div className="p-4">
                        <EmptyPanel
                            icon={Inbox}
                            title={
                                filtered
                                    ? 'Nothing matches this search.'
                                    : data.empty
                            }
                        />
                    </div>
                ) : (
                    <Table
                        columns={data.columns}
                        rows={data.rows}
                        open={
                            data.records || data.rows.some((row) => row.link)
                                ? open
                                : undefined
                        }
                    />
                )}

                {data.page.last > 1 && (
                    <nav
                        aria-label="Pages"
                        className="flex items-center justify-between gap-2 border-t border-line p-3 text-sm"
                    >
                        <button
                            type="button"
                            disabled={page <= 1 || loading}
                            onClick={() => setPage(page - 1)}
                            className={`${outlineButton} disabled:opacity-50`}
                        >
                            <ChevronLeft
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            Previous
                        </button>
                        <span className="text-muted-ink">
                            Page {data.page.current} of {data.page.last}
                        </span>
                        <button
                            type="button"
                            disabled={page >= data.page.last || loading}
                            onClick={() => setPage(page + 1)}
                            className={`${outlineButton} disabled:opacity-50`}
                        >
                            Next
                            <ChevronRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </button>
                    </nav>
                )}
            </section>
        </div>
    );
}

function Table({
    columns,
    rows,
    open,
}: {
    columns: Column[];
    rows: Row[];
    open?: (row: Row) => void;
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="bg-page text-left text-xs text-muted-ink">
                    <tr>
                        {columns.map((column) => (
                            <th
                                key={column.id}
                                scope="col"
                                className={`px-3 py-2 font-medium whitespace-nowrap ${column.kind === 'money' || column.kind === 'count' ? 'text-right' : ''}`}
                            >
                                {column.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                        <tr
                            key={row.id}
                            className={
                                open ? 'cursor-pointer hover:bg-page' : ''
                            }
                            onClick={open ? () => open(row) : undefined}
                        >
                            {columns.map((column, index) => (
                                <td
                                    key={column.id}
                                    className={`px-3 py-2.5 align-top ${column.kind === 'money' || column.kind === 'count' ? 'text-right' : ''}`}
                                >
                                    {index === 0 && open ? (
                                        <button
                                            type="button"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                open(row);
                                            }}
                                            className="text-left font-medium text-brand hover:underline"
                                        >
                                            <Value
                                                value={row[column.id]}
                                                kind={column.kind}
                                            />
                                        </button>
                                    ) : (
                                        <Value
                                            value={row[column.id]}
                                            kind={column.kind}
                                        />
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function RecordView({
    section,
    record,
}: {
    section: SectionId;
    record: string;
}) {
    const { go } = useCentre();
    const [shown, setShown] = useState<Shown | null>(null);
    const [failed, setFailed] = useState<string | null>(null);

    const load = useCallback(() => {
        call<Shown>(`${base(section)}/${encodeURIComponent(record)}`)
            .then((body) => {
                setShown(body);
                setFailed(null);
            })
            .catch((error: Error) => setFailed(error.message));
    }, [section, record]);

    const live = useLiveTick();

    useEffect(load, [load, live]);

    const back = () => go(section);

    if (failed !== null) {
        return (
            <div className="space-y-4">
                <RecordHeader
                    back={back}
                    backLabel="Back to the list"
                    title="Not available"
                    reference={record}
                />
                <EmptyPanel icon={Inbox} title={failed} />
            </div>
        );
    }

    if (!shown) {
        return <Loading />;
    }

    const { detail, actions } = shown;
    const facts = detail.facts.map(
        ([label, value, kind]): [string, ReactNode] => [
            label,
            <Value key={label} value={value} kind={kind} />,
        ],
    );

    return (
        <div className="space-y-4">
            <RecordHeader
                back={back}
                backLabel="Back to the list"
                title={detail.title}
                reference={record}
                subtitle={detail.subtitle ?? undefined}
                statuses={
                    detail.status ? <Status value={detail.status} /> : undefined
                }
                media={
                    detail.image ? (
                        <img
                            src={detail.image}
                            alt=""
                            className="h-16 w-16 shrink-0 rounded-lg object-cover"
                        />
                    ) : undefined
                }
                actions={
                    actions.length > 0 && (
                        <>
                            {actions.map((action) => (
                                <Act
                                    key={action.id}
                                    action={action}
                                    run={(input) =>
                                        call<Shown & { message: string }>(
                                            `${base(section)}/${encodeURIComponent(record)}/${action.id}`,
                                            input,
                                        )
                                    }
                                    done={(message, body) => {
                                        toast.success(message);
                                        if (
                                            body &&
                                            'detail' in body &&
                                            body.detail
                                        ) {
                                            setShown({
                                                detail: body.detail as Detail,
                                                actions:
                                                    (body.actions as ActionDef[]) ??
                                                    [],
                                            });
                                        } else {
                                            back();
                                        }
                                    }}
                                />
                            ))}
                        </>
                    )
                }
            />

            {detail.warnings && detail.warnings.length > 0 && (
                <div
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    <ul className="list-disc space-y-1 pl-4">
                        {detail.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                        ))}
                    </ul>
                </div>
            )}

            {facts.length > 0 && (
                <Panel title="Details">
                    <Facts items={facts} />
                </Panel>
            )}

            {detail.links && detail.links.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {detail.links.map((link) =>
                        link.href ? (
                            <a
                                key={link.label}
                                href={link.href}
                                className={outlineButton}
                            >
                                {link.label}
                                <ExternalLink
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                            </a>
                        ) : (
                            <button
                                key={link.label}
                                type="button"
                                onClick={() =>
                                    link.section &&
                                    isSection(link.section) &&
                                    go(link.section, link.record ?? null)
                                }
                                className={outlineButton}
                            >
                                {link.label}
                            </button>
                        ),
                    )}
                </div>
            )}

            {(detail.tables ?? []).map((table) => (
                <Panel key={table.title} title={table.title} flush>
                    {table.rows.length === 0 ? (
                        <p className="px-4 pb-4 text-sm text-muted-ink">
                            None.
                        </p>
                    ) : (
                        <Table
                            columns={table.columns}
                            rows={table.rows}
                            open={
                                table.rows.some(
                                    (row) =>
                                        typeof row.href === 'string' ||
                                        typeof row.section === 'string',
                                )
                                    ? (row) => {
                                          if (typeof row.href === 'string') {
                                              window.open(
                                                  row.href,
                                                  '_blank',
                                                  'noopener',
                                              );
                                          } else if (
                                              typeof row.section === 'string' &&
                                              isSection(row.section)
                                          ) {
                                              go(row.section, row.id);
                                          }
                                      }
                                    : undefined
                            }
                        />
                    )}
                </Panel>
            ))}

            {detail.timeline && (
                <Panel title="History">
                    <Timeline events={detail.timeline} />
                </Panel>
            )}
        </div>
    );
}

/* ------------------------------------------------------------ actions */

function Act({
    action,
    run,
    done,
    primary = false,
}: {
    action: ActionDef;
    run: (input: {
        reason: string | null;
        fields: Record<string, string>;
    }) => Promise<unknown>;
    done: (message: string, body?: Record<string, unknown>) => void;
    primary?: boolean;
}) {
    const [values, setValues] = useState<Record<string, string>>(() =>
        defaults(action.fields),
    );

    return (
        <ActionButton
            label={action.label}
            danger={action.danger}
            needsReason={action.reason}
            variant={primary ? 'primary' : action.danger ? 'danger' : 'outline'}
            description={action.note ?? undefined}
            live={(reason) => {
                const missing = action.fields.find(
                    (field) =>
                        field.required && !(values[field.id] ?? '').trim(),
                );
                if (missing) {
                    toast.error(`${missing.label}: this is needed.`);

                    return;
                }
                run({ reason: reason || null, fields: values })
                    .then((body) => {
                        const result = (body ?? {}) as Record<string, unknown>;
                        setValues(defaults(action.fields));
                        done(
                            typeof result.message === 'string'
                                ? result.message
                                : 'Done.',
                            result,
                        );
                    })
                    .catch((error: Error) => toast.error(error.message));
            }}
        >
            {action.fields.length > 0 && (
                <div className="space-y-3">
                    {action.fields.map((field) => (
                        <FieldInput
                            key={field.id}
                            field={field}
                            value={values[field.id] ?? ''}
                            onChange={(value) =>
                                setValues((before) => ({
                                    ...before,
                                    [field.id]: value,
                                }))
                            }
                        />
                    ))}
                </div>
            )}
        </ActionButton>
    );
}

function FieldInput({
    field,
    value,
    onChange,
}: {
    field: Field;
    value: string;
    onChange: (value: string) => void;
}) {
    if (field.type === 'select' && field.options) {
        return (
            <SelectField
                label={field.label}
                value={value}
                onChange={onChange}
                options={[{ value: '', label: 'Choose…' }, ...field.options]}
            />
        );
    }

    if (field.type === 'checkboxes' && field.options) {
        const chosen = value ? value.split(',') : [];

        return (
            <fieldset className="text-sm font-medium">
                <legend>{field.label}</legend>
                <div className="mt-1.5 grid gap-1 sm:grid-cols-2">
                    {field.options.map((option) => (
                        <label
                            key={option.value}
                            className="flex min-h-9 items-center gap-2 font-normal"
                        >
                            <input
                                type="checkbox"
                                checked={chosen.includes(option.value)}
                                onChange={(event) =>
                                    onChange(
                                        (event.target.checked
                                            ? [...chosen, option.value]
                                            : chosen.filter(
                                                  (v) => v !== option.value,
                                              )
                                        ).join(','),
                                    )
                                }
                                className="h-4 w-4"
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            </fieldset>
        );
    }

    return (
        <label className="block text-sm font-medium">
            {field.label}
            {field.type === 'textarea' ? (
                <textarea
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    rows={3}
                    className={`${fieldClass} mt-1.5 py-2`}
                />
            ) : (
                <input
                    type={field.type}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    className={`${fieldClass} mt-1.5`}
                />
            )}
        </label>
    );
}

function Loading() {
    return (
        <div className="space-y-4" aria-busy="true">
            <div className="h-8 w-64 animate-pulse rounded-lg bg-line" />
            <div className={`${card} h-24 animate-pulse`} />
            <div className={`${card} h-64 animate-pulse`} />
            <span className="sr-only">Loading…</span>
        </div>
    );
}
