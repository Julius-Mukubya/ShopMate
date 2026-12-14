import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fieldClass } from '@/components/admin-centre/kit';
import { getJson, optionsUrl } from './api';
import type { Query } from './types';

export const FILTER_LABELS: Record<string, string> = {
    category: 'Category',
    subcategory: 'Subcategory',
    product: 'Product',
    supplier: 'Supplier',
    broker: 'Broker',
    business_category: 'Business category',
    business_type: 'Business type',
    district: 'District',
    customer_district: 'Customer district',
    segment: 'Customer segment',
    city: 'Delivery city',
    order_status: 'Order status',
    payment_status: 'Payment status',
    payment_method: 'Payment method',
    channel: 'Traffic source',
    campaign: 'Campaign',
    device: 'Device',
    price_range: 'Price range',
    availability: 'Availability',
    customer_type: 'Customer type',
};

type Option = { value: string; label: string };

/** Labels already seen, so a chosen value keeps its name after the list changes. */
export type Labels = Record<string, Record<string, string>>;

function Picker({
    type,
    query,
    remember,
    onChange,
}: {
    type: string;
    query: Query;
    remember: (type: string, options: Option[]) => void;
    onChange: (values: string[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const [options, setOptions] = useState<Option[]>([]);
    const [loading, setLoading] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const selected = query.filters[type] ?? [];
    const parent = type === 'subcategory' ? (query.filters.category ?? []) : [];

    useEffect(() => {
        if (!open) {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(
            () => {
                setLoading(true);
                getJson<{ options: Option[] }>(
                    optionsUrl(type, q, parent),
                    controller.signal,
                )
                    .then((r) => {
                        setOptions(r.options);
                        remember(type, r.options);
                    })
                    .catch(() => undefined)
                    .finally(() => setLoading(false));
            },
            q === '' ? 0 : 250,
        );

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, q, type, parent.join(',')]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (e: MouseEvent) => {
            if (box.current && !box.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', esc);

        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', esc);
        };
    }, [open]);

    const toggle = (value: string) =>
        onChange(
            selected.includes(value)
                ? selected.filter((v) => v !== value)
                : [...selected, value],
        );

    return (
        <div ref={box} className="relative min-w-0">
            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="listbox"
                onClick={() => setOpen(!open)}
                className={`flex min-h-9 w-full items-center justify-between gap-1.5 rounded-lg border px-3 text-sm font-medium ${selected.length > 0 ? 'border-brand bg-brand-light text-brand' : 'border-line bg-white'}`}
            >
                {FILTER_LABELS[type] ?? type}
                {selected.length > 0 && (
                    <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                        {selected.length}
                    </span>
                )}
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            {open && (
                <div className="absolute z-30 mt-1 w-64 max-w-[85vw] rounded-xl border border-line bg-white p-2 shadow-lg max-sm:fixed max-sm:inset-x-3 max-sm:w-auto max-sm:max-w-none">
                    <label className="relative block">
                        <span className="sr-only">
                            Search {FILTER_LABELS[type]}
                        </span>
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-ink"
                        />
                        <input
                            autoFocus
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search"
                            className={`${fieldClass} !min-h-9 !pl-8 text-sm`}
                        />
                    </label>
                    <ul
                        role="listbox"
                        aria-multiselectable="true"
                        className="mt-2 max-h-56 overflow-y-auto"
                    >
                        {options.map((o) => (
                            <li
                                key={o.value}
                                role="option"
                                aria-selected={selected.includes(o.value)}
                            >
                                <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-page">
                                    <input
                                        type="checkbox"
                                        checked={selected.includes(o.value)}
                                        onChange={() => toggle(o.value)}
                                    />
                                    <span className="min-w-0 truncate">
                                        {o.label}
                                    </span>
                                </label>
                            </li>
                        ))}
                        {!loading && options.length === 0 && (
                            <li className="px-2 py-3 text-center text-xs text-muted-ink">
                                {type === 'subcategory' && parent.length === 0
                                    ? 'Choose a category first, or search all.'
                                    : 'No matches.'}
                            </li>
                        )}
                        {loading && (
                            <li className="px-2 py-3 text-center text-xs text-muted-ink">
                                Searching…
                            </li>
                        )}
                    </ul>
                    {selected.length > 0 && (
                        <button
                            type="button"
                            onClick={() => onChange([])}
                            className="mt-1 w-full rounded-md py-1.5 text-xs font-semibold text-brand hover:bg-brand-light"
                        >
                            Clear {FILTER_LABELS[type]?.toLowerCase()}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export function FilterBar({
    available,
    query,
    labels,
    remember,
    setFilter,
    clear,
    primary = [],
}: {
    /** Filters shown beside the period; the rest wait behind "More filters". */
    primary?: string[];
    available: string[];
    query: Query;
    labels: Labels;
    remember: (type: string, options: Option[]) => void;
    setFilter: (type: string, values: string[]) => void;
    clear: () => void;
}) {
    const [shown, setShown] = useState(false);
    const [more, setMore] = useState(false);
    const usable = available.filter((k) => FILTER_LABELS[k] !== undefined);
    const main =
        primary.length > 0 ? usable.filter((k) => primary.includes(k)) : usable;
    const rest = usable.filter((k) => !main.includes(k));
    const restActive = rest.filter(
        (k) => (query.filters[k] ?? []).length > 0,
    ).length;
    const chips = Object.entries(query.filters).flatMap(([type, values]) =>
        values.map((v) => ({ type, value: v })),
    );

    if (usable.length === 0) {
        return null;
    }

    const hide = shown ? '' : 'max-md:hidden';

    return (
        <>
            <button
                type="button"
                aria-expanded={shown}
                onClick={() => setShown(!shown)}
                className="col-span-2 flex min-h-9 items-center justify-between gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-medium md:hidden"
            >
                Filters
                {chips.length > 0 && (
                    <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                        {chips.length}
                    </span>
                )}
                <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 ${shown ? 'rotate-180' : ''}`}
                />
            </button>
            {main.map((type) => (
                <div key={type} className={`min-w-0 ${hide}`}>
                    <Picker
                        type={type}
                        query={query}
                        remember={remember}
                        onChange={(values) => setFilter(type, values)}
                    />
                </div>
            ))}
            {rest.length > 0 && (
                <button
                    type="button"
                    aria-expanded={more}
                    onClick={() => setMore(!more)}
                    className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand hover:underline ${hide}`}
                >
                    {more ? 'Fewer filters' : 'More filters'}
                    {restActive > 0 && (
                        <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                            {restActive}
                        </span>
                    )}
                    <ChevronDown
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 ${more ? 'rotate-180' : ''}`}
                    />
                </button>
            )}
            {more &&
                rest.map((type) => (
                    <div key={type} className={`min-w-0 ${hide}`}>
                        <Picker
                            type={type}
                            query={query}
                            remember={remember}
                            onChange={(values) => setFilter(type, values)}
                        />
                    </div>
                ))}
            {chips.length > 0 && (
                <div
                    className="col-span-full flex flex-wrap items-center gap-1.5"
                    aria-label="Active filters"
                >
                    {chips.map((c) => (
                        <span
                            key={`${c.type}:${c.value}`}
                            className="inline-flex items-center gap-1 rounded-full bg-brand-light py-0.5 pr-1 pl-2.5 text-xs font-medium text-brand"
                        >
                            {FILTER_LABELS[c.type] ?? c.type}:{' '}
                            {labels[c.type]?.[c.value] ?? c.value}
                            <button
                                type="button"
                                aria-label={`Remove ${FILTER_LABELS[c.type]} ${labels[c.type]?.[c.value] ?? c.value}`}
                                onClick={() =>
                                    setFilter(
                                        c.type,
                                        (query.filters[c.type] ?? []).filter(
                                            (v) => v !== c.value,
                                        ),
                                    )
                                }
                                className="grid h-5 w-5 place-items-center rounded-full hover:bg-white"
                            >
                                <X aria-hidden="true" className="h-3 w-3" />
                            </button>
                        </span>
                    ))}
                    <button
                        type="button"
                        onClick={clear}
                        className="text-xs font-semibold text-brand hover:underline"
                    >
                        Clear all
                    </button>
                </div>
            )}
        </>
    );
}
