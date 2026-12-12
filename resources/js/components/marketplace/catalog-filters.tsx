import { Link } from '@inertiajs/react';
import { Check, ChevronLeft, Star } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { priceBands } from '@/data/home/home-content';

export type FacetOption = { value: string; label: string; count: number };
export type Facet = { key: string; label: string; options: FacetOption[] };

export type CatalogFilters = {
    search: string;
    category: string;
    subcategory: string;
    min: string;
    max: string;
    verified: boolean;
    deals: boolean;
    rating: number;
    sort: string;
    details: Record<string, string[]>;
    color: string[];
    size: string[];
};

/** Filters that hold several values at once. */
export const multiKeys = (filters: CatalogFilters) => [
    ...Object.keys(filters.details),
    'color',
    'size',
];

export function selectedValues(filters: CatalogFilters, key: string): string[] {
    if (key === 'color') return filters.color;
    if (key === 'size') return filters.size;

    return filters.details[key] ?? [];
}

/** The URL query for a set of filters; empty values are left out. */
export function toQuery(filters: CatalogFilters): Record<string, string> {
    const query: Record<string, string> = {};
    const set = (key: string, value: string | boolean | number) => {
        if (value !== '' && value !== false && value !== 0) {
            query[key] = value === true ? '1' : String(value);
        }
    };

    set('search', filters.search);
    set('subcategory', filters.subcategory);
    set('min', filters.min);
    set('max', filters.max);
    set('verified', filters.verified);
    set('deals', filters.deals);
    set('rating', filters.rating);
    if (filters.sort !== 'recommended') set('sort', filters.sort);

    for (const [key, values] of Object.entries(filters.details)) {
        set(key, values.join(','));
    }

    set('color', filters.color.join(','));
    set('size', filters.size.join(','));

    return query;
}

export function withValues(
    filters: CatalogFilters,
    key: string,
    values: string[],
): CatalogFilters {
    if (key === 'color') return { ...filters, color: values };
    if (key === 'size') return { ...filters, size: values };

    const details = { ...filters.details, [key]: values };

    if (values.length === 0) {
        delete details[key];
    }

    return { ...filters, details };
}

/** Common colour names, so a colour filter can show a swatch. */
const swatches: Record<string, string> = {
    black: '#111827',
    white: '#ffffff',
    red: '#dc2626',
    blue: '#2563eb',
    navy: '#1e3a8a',
    'sky blue': '#7dd3fc',
    green: '#16a34a',
    yellow: '#facc15',
    orange: '#f97316',
    pink: '#ec4899',
    purple: '#9333ea',
    brown: '#92400e',
    grey: '#9ca3af',
    gray: '#9ca3af',
    beige: '#e7d8b5',
    gold: '#d4af37',
    silver: '#c0c0c0',
};

const VISIBLE = 6;

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="border-b border-line py-4 first:pt-0 last:border-b-0">
            <h3 className="mb-2 text-sm font-bold text-ink">{title}</h3>
            {children}
        </section>
    );
}

function ListOption({
    selected,
    onClick,
    children,
    count,
}: {
    selected: boolean;
    onClick: () => void;
    children: ReactNode;
    count?: number;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={selected}
            onClick={onClick}
            className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-1 text-left text-sm text-ink hover:bg-page"
        >
            <span
                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                    selected
                        ? 'border-brand bg-brand text-white'
                        : 'border-gray-400 bg-white'
                }`}
            >
                {selected && (
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                )}
            </span>
            <span className="min-w-0 flex-1">{children}</span>
            {count !== undefined && (
                <span className="text-xs text-muted-ink">{count}</span>
            )}
        </button>
    );
}

function FacetList({
    facet,
    selected,
    onToggle,
}: {
    facet: Facet;
    selected: string[];
    onToggle: (value: string) => void;
}) {
    const [expanded, setExpanded] = useState(false);
    const options =
        expanded || facet.options.length <= VISIBLE + 1
            ? facet.options
            : facet.options.slice(0, VISIBLE);

    if (facet.key === 'size') {
        return (
            <div className="flex flex-wrap gap-1.5">
                {facet.options.map((option) => {
                    const on = selected.includes(option.value);

                    return (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={on}
                            onClick={() => onToggle(option.value)}
                            className={`flex h-9 min-w-11 items-center justify-center rounded-md border px-2 text-sm ${
                                on
                                    ? 'border-brand bg-brand-light font-semibold text-brand'
                                    : 'border-line bg-white text-ink hover:border-brand'
                            }`}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <>
            {options.map((option) => (
                <ListOption
                    key={option.value}
                    selected={selected.includes(option.value)}
                    onClick={() => onToggle(option.value)}
                    count={option.count}
                >
                    <span className="flex items-center gap-2">
                        {facet.key === 'color' && (
                            <span
                                aria-hidden="true"
                                className="h-4 w-4 shrink-0 rounded-full border border-gray-300"
                                style={{
                                    background:
                                        swatches[option.value] ??
                                        'conic-gradient(#f87171,#facc15,#4ade80,#60a5fa,#f87171)',
                                }}
                            />
                        )}
                        {option.label}
                    </span>
                </ListOption>
            ))}
            {facet.options.length > VISIBLE + 1 && (
                <button
                    type="button"
                    onClick={() => setExpanded(!expanded)}
                    className="mt-1 min-h-9 text-sm font-semibold text-brand hover:underline"
                >
                    {expanded ? 'Show less' : `See all ${facet.options.length}`}
                </button>
            )}
        </>
    );
}

/** The filter column on desktop, and the contents of the filter sheet on phones. */
export default function CatalogFilterPanel({
    filters,
    facets,
    categoryId,
    categoryName,
    onChange,
}: {
    filters: CatalogFilters;
    facets: Facet[];
    categoryId: string | null;
    categoryName: string | null;
    onChange: (next: CatalogFilters) => void;
}) {
    const [price, setPrice] = useState({ min: filters.min, max: filters.max });
    // Leaving or entering a category keeps price, search and deals.
    const carried = toQuery({
        ...filters,
        subcategory: '',
        details: {},
        color: [],
        size: [],
    });
    const carry = new URLSearchParams(carried).toString();
    const categoryFacet = facets.find((facet) => facet.key === 'category');
    const typeFacet = facets.find((facet) => facet.key === 'subcategory');
    const otherFacets = facets.filter(
        (facet) => facet.key !== 'category' && facet.key !== 'subcategory',
    );

    const toggle = (key: string, value: string) => {
        const current = selectedValues(filters, key);
        onChange(
            withValues(
                filters,
                key,
                current.includes(value)
                    ? current.filter((item) => item !== value)
                    : [...current, value],
            ),
        );
    };

    const submitPrice = (event: FormEvent) => {
        event.preventDefault();
        onChange({ ...filters, min: price.min, max: price.max });
    };

    const bandSelected = (min?: number, max?: number) =>
        filters.min === (min === undefined ? '' : String(min)) &&
        filters.max === (max === undefined ? '' : String(max));

    return (
        <div>
            <Section title="Category">
                {categoryId ? (
                    <>
                        <Link
                            href={`/products${carry ? `?${carry}` : ''}`}
                            className="flex min-h-9 items-center gap-1 text-sm text-muted-ink hover:text-brand"
                        >
                            <ChevronLeft
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            All categories
                        </Link>
                        <p className="px-1 text-sm font-semibold text-ink">
                            {categoryName}
                        </p>
                    </>
                ) : (
                    categoryFacet?.options.map((option) => (
                        <Link
                            key={option.value}
                            href={`/category/${option.value}${carry ? `?${carry}` : ''}`}
                            className="flex min-h-9 items-center justify-between rounded-md px-1 text-sm text-ink hover:bg-page hover:text-brand"
                        >
                            {option.label}
                            <span className="text-xs text-muted-ink">
                                {option.count}
                            </span>
                        </Link>
                    ))
                )}
            </Section>

            {typeFacet && (
                <Section title="Type">
                    {typeFacet.options.map((option) => (
                        <ListOption
                            key={option.value}
                            selected={filters.subcategory === option.value}
                            count={option.count}
                            onClick={() =>
                                onChange({
                                    ...filters,
                                    subcategory:
                                        filters.subcategory === option.value
                                            ? ''
                                            : option.value,
                                })
                            }
                        >
                            {option.label}
                        </ListOption>
                    ))}
                </Section>
            )}

            <Section title="Price (UGX)">
                {priceBands.map((band) => {
                    const on = bandSelected(band.min, band.max);

                    return (
                        <ListOption
                            key={band.label}
                            selected={on}
                            onClick={() => {
                                const next = on
                                    ? { min: '', max: '' }
                                    : {
                                          min:
                                              band.min === undefined
                                                  ? ''
                                                  : String(band.min),
                                          max:
                                              band.max === undefined
                                                  ? ''
                                                  : String(band.max),
                                      };
                                setPrice(next);
                                onChange({ ...filters, ...next });
                            }}
                        >
                            {band.label}
                        </ListOption>
                    );
                })}
                <form
                    onSubmit={submitPrice}
                    className="mt-2 flex items-center gap-1.5"
                >
                    <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label="Lowest price in UGX"
                        placeholder="Min"
                        value={price.min}
                        onChange={(event) =>
                            setPrice({ ...price, min: event.target.value })
                        }
                        className="h-10 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-sm text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
                    />
                    <span aria-hidden="true" className="text-muted-ink">
                        –
                    </span>
                    <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label="Highest price in UGX"
                        placeholder="Max"
                        value={price.max}
                        onChange={(event) =>
                            setPrice({ ...price, max: event.target.value })
                        }
                        className="h-10 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-sm text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none"
                    />
                    <button
                        type="submit"
                        className="flex h-10 shrink-0 items-center rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink hover:border-brand"
                    >
                        Go
                    </button>
                </form>
            </Section>

            <Section title="Deals">
                <ListOption
                    selected={filters.deals}
                    onClick={() =>
                        onChange({ ...filters, deals: !filters.deals })
                    }
                >
                    On sale
                </ListOption>
            </Section>

            {otherFacets.map((facet) => (
                <Section key={facet.key} title={facet.label}>
                    <FacetList
                        facet={facet}
                        selected={selectedValues(filters, facet.key)}
                        onToggle={(value) => toggle(facet.key, value)}
                    />
                </Section>
            ))}

            <Section title="Customer rating">
                {[4, 3].map((stars) => (
                    <ListOption
                        key={stars}
                        selected={filters.rating === stars}
                        onClick={() =>
                            onChange({
                                ...filters,
                                rating: filters.rating === stars ? 0 : stars,
                            })
                        }
                    >
                        <span className="flex items-center gap-1">
                            <span
                                className="flex"
                                aria-label={`${stars} stars`}
                            >
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <Star
                                        key={n}
                                        aria-hidden="true"
                                        className={`h-3.5 w-3.5 ${n <= stars ? 'fill-warning text-warning' : 'text-gray-300'}`}
                                    />
                                ))}
                            </span>
                            & up
                        </span>
                    </ListOption>
                ))}
            </Section>

            <Section title="Shop">
                <ListOption
                    selected={filters.verified}
                    onClick={() =>
                        onChange({ ...filters, verified: !filters.verified })
                    }
                >
                    Verified shops only
                </ListOption>
            </Section>
        </div>
    );
}
