import type { Query } from './types';

const BASE = '/admin/bi';

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );

export const defaults: Query = {
    module: 'executive',
    view: '',
    period: 'last30',
    from: '',
    to: '',
    compare: 'previous',
    compare_from: '',
    compare_to: '',
    granularity: 'day',
    basis: 'confirmed',
    filters: {},
};

const scalar = [
    'period',
    'from',
    'to',
    'compare',
    'compare_from',
    'compare_to',
    'granularity',
    'basis',
] as const;

/** The parameters that decide what a report shows (not which section). */
export function params(query: Query, withView = true): URLSearchParams {
    const out = new URLSearchParams();

    for (const key of scalar) {
        const value = query[key];

        if (value !== '' && value !== defaults[key]) {
            out.set(key, value);
        }
    }

    if (withView && query.view !== '') {
        out.set('view', query.view);
    }

    for (const [key, values] of Object.entries(query.filters)) {
        if (values.length > 0) {
            out.set(key, values.join(','));
        }
    }

    return out;
}

/** Reads a query from an address, so a shared link opens the same view. */
export function readQuery(search: string, filterKeys: string[]): Query {
    const p = new URLSearchParams(search);
    const query: Query = { ...defaults, filters: {} };

    query.module = p.get('m') ?? defaults.module;

    for (const key of scalar) {
        query[key] = p.get(key) ?? defaults[key];
    }

    query.view = p.get('view') ?? '';

    for (const key of filterKeys) {
        const raw = p.get(key);

        if (raw) {
            query.filters[key] = raw.split(',').filter(Boolean);
        }
    }

    return query;
}

export async function getJson<T>(
    url: string,
    signal?: AbortSignal,
): Promise<T> {
    const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal,
    });

    if (!response.ok) {
        throw new Error(
            response.status === 429
                ? 'Too many requests. Wait a moment and try again.'
                : response.status === 403
                  ? 'Only the Super Admin can open Aire BI.'
                  : 'This report could not be loaded.',
        );
    }

    return (await response.json()) as T;
}

export async function send<T = Record<string, unknown>>(
    path: string,
    method: 'POST' | 'PUT' | 'DELETE',
    body?: unknown,
    query?: string,
): Promise<T> {
    const response = await fetch(`${BASE}/${path}${query ? `?${query}` : ''}`, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': xsrf(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        const first = data.errors ? Object.values(data.errors)[0]?.[0] : null;

        throw new Error(first ?? data.message ?? 'This could not be saved.');
    }

    return data as T;
}

export const moduleUrl = (query: Query) =>
    `${BASE}/module/${query.module}?${params(query).toString()}`;

export const optionsUrl = (type: string, q: string, category: string[]) => {
    const p = new URLSearchParams({ q });

    if (category.length > 0) {
        p.set('category', category.join(','));
    }

    return `${BASE}/options/${type}?${p.toString()}`;
};

export const catalogueUrl = `${BASE}/catalogue`;
export const exportUrl = (id: number) => `${BASE}/exports/${id}`;
