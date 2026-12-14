import { money } from '@/lib/shop';

/** One place that decides how a figure of each kind is written. */
export function formatValue(
    value: number | string | boolean | null | undefined,
    kind: string,
): string {
    if (value === null || value === undefined || value === '') {
        return '–';
    }

    if (typeof value === 'string') {
        return value;
    }

    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }

    switch (kind) {
        case 'money':
            return money(value);
        case 'percent':
            return `${(value * 100).toFixed(1)}%`;
        case 'decimal':
            return value.toLocaleString('en-UG', { maximumFractionDigits: 1 });
        case 'delta':
            return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
        case 'flag':
            return value ? 'On' : 'Off';
        default:
            return Math.round(value).toLocaleString('en-UG');
    }
}

export function compactMoney(value: number): string {
    const abs = Math.abs(value);

    if (abs >= 1_000_000_000) {
        return `${(value / 1_000_000_000).toFixed(1)}B`;
    }

    if (abs >= 1_000_000) {
        return `${(value / 1_000_000).toFixed(1)}M`;
    }

    if (abs >= 1_000) {
        return `${Math.round(value / 1_000)}K`;
    }

    return String(Math.round(value));
}

export const chartFormat = (kind: string) => (value: number) =>
    formatValue(value, kind);

export const chartAxis = (kind: string) => (value: number) =>
    kind === 'money'
        ? compactMoney(value)
        : kind === 'percent'
          ? `${Math.round(value * 100)}%`
          : compactMoney(value);

export function dateText(iso: string | null | undefined): string {
    if (!iso) {
        return '–';
    }

    const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);

    return Number.isNaN(date.getTime())
        ? iso
        : date.toLocaleDateString('en-UG', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          });
}
