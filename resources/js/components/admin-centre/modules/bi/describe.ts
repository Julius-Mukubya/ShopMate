import { formatValue } from './format';

/*
 * Plain-language readings of a chart, written from the numbers the chart is drawn from. They are rebuilt whenever
 * the data or a dropdown changes, so they always match what is on screen. They describe what the figures show;
 * they never claim a cause.
 */

const additive = (kind: string) => kind === 'money' || kind === 'count';

const pc = (fraction: number) => `${Math.round(fraction * 1000) / 10}%`;

const change = (now: number, before: number): string | null => {
    if (before === 0) {
        return null;
    }

    const c = ((now - before) / Math.abs(before)) * 100;

    return `${Math.abs(Math.round(c * 10) / 10)}% ${c >= 0 ? 'higher' : 'lower'}`;
};

export type Described = { label: string; value: number };

export function describeSeries(
    points: { label: string; value: number; compare?: number | null }[],
    kind: string,
    name: string,
    compareLabel: string | null,
): string {
    const fmt = (v: number) => formatValue(v, kind);

    if (points.every((p) => p.value === 0)) {
        return 'Nothing was recorded for the selected period, so there is no trend to describe.';
    }

    if (points.length < 3) {
        return `Only ${points.length} point${points.length === 1 ? '' : 's'} in this period, which is too few to describe a trend.`;
    }

    const total = points.reduce((s, p) => s + p.value, 0);
    const peak = points.reduce((a, b) => (b.value > a.value ? b : a));
    const low = points.reduce((a, b) => (b.value < a.value ? b : a));
    const parts: string[] = [];

    if (additive(kind)) {
        parts.push(
            `${name} totalled ${fmt(total)} across ${points.length} periods.`,
        );
    } else {
        parts.push(
            `${name} averaged ${fmt(total / points.length)} across ${points.length} periods.`,
        );
    }

    const compared = points.filter((p) => p.compare != null);

    if (compared.length > 0 && compareLabel) {
        const cTotal = compared.reduce((s, p) => s + (p.compare ?? 0), 0);
        const now = additive(kind) ? total : total / points.length;
        const was = additive(kind) ? cTotal : cTotal / compared.length;
        const diff = change(now, was);

        parts.push(
            diff
                ? `That is ${diff} than the comparison period (${compareLabel.toLowerCase()}: ${fmt(was)}).`
                : `The comparison period (${compareLabel.toLowerCase()}) had ${fmt(was)}.`,
        );
    }

    parts.push(
        `The highest was ${peak.label} (${fmt(peak.value)}) and the lowest ${low.label} (${fmt(low.value)}).`,
    );

    return parts.join(' ');
}

export function describeRanking(
    items: Described[],
    kind: string,
    options: {
        /** What the percentages are measured against, such as "the top 10 shown". */
        scope: string;
        total?: number;
        selected?: string[];
        measure?: string;
    },
): string {
    const fmt = (v: number) => formatValue(v, kind);
    const shown = options.selected?.length
        ? items.filter((i) => options.selected?.includes(i.label))
        : items;
    const sorted = [...shown].sort((a, b) => b.value - a.value);

    if (sorted.every((i) => i.value === 0)) {
        return 'Nothing was recorded for the selected period.';
    }

    const [first, second, third] = sorted;
    const total = options.total ?? items.reduce((s, i) => s + i.value, 0);
    const measure = options.measure ? ` on ${options.measure}` : '';

    if (!additive(kind)) {
        const parts = [
            `${first.label} ranked first${measure} at ${fmt(first.value)}.`,
        ];

        if (second) {
            parts.push(
                `${second.label} ranked second with ${fmt(second.value)}.`,
            );
        }

        const last = sorted[sorted.length - 1];

        if (sorted.length > 2) {
            parts.push(`${last.label} was lowest at ${fmt(last.value)}.`);
        }

        return parts.join(' ');
    }

    const share = (v: number) =>
        total > 0 ? ` (${pc(v / total)} of ${options.scope})` : '';
    const parts = [
        `${first.label} ranked first${measure} with ${fmt(first.value)}${share(first.value)}.`,
    ];

    if (second) {
        parts.push(
            `${second.label} ranked second with ${fmt(second.value)}${share(second.value)}.`,
        );
    }

    if (third && !options.selected?.length) {
        parts.push(`${third.label} ranked third with ${fmt(third.value)}.`);
    }

    if (second && first.value > 0 && second.value >= 0) {
        const gap = first.value / Math.max(second.value, 0.0001);

        if (gap >= 2 && second.value > 0) {
            parts.push(
                `${first.label} is about ${Math.round(gap * 10) / 10} times ${second.label}.`,
            );
        }
    }

    return parts.join(' ');
}

export function describeSequence(
    items: Described[],
    kind: string,
    noun: string,
): string {
    const fmt = (v: number) => formatValue(v, kind);
    const total = items.reduce((s, i) => s + i.value, 0);

    if (total === 0) {
        return 'Nothing was recorded for the selected period.';
    }

    const peak = items.reduce((a, b) => (b.value > a.value ? b : a));
    const sorted = [...items].sort((a, b) => b.value - a.value);
    const top3 = sorted.slice(0, 3).reduce((s, i) => s + i.value, 0);
    const quiet = items.filter((i) => i.value === 0).length;
    const parts = [
        `The busiest ${noun} was ${peak.label} with ${fmt(peak.value)}${additive(kind) ? ` (${pc(peak.value / total)} of the total)` : ''}.`,
    ];

    if (items.length > 4 && additive(kind)) {
        parts.push(
            `The three busiest (${sorted
                .slice(0, 3)
                .map((i) => i.label)
                .join(', ')}) account for ${pc(top3 / total)}.`,
        );
    }

    if (quiet > 0) {
        parts.push(`${quiet} of ${items.length} had none.`);
    }

    return parts.join(' ');
}

export function describeDistribution(
    items: Described[],
    kind: string,
    measure: string,
): string {
    const fmt = (v: number) => formatValue(v, kind);
    const total = items.reduce((s, i) => s + i.value, 0);

    if (items.length === 0 || total === 0) {
        return 'Nothing was recorded for the selected period.';
    }

    const sorted = [...items].sort((a, b) => b.value - a.value);
    const [first, second, third] = sorted;
    const parts = [
        `${first.label} accounted for ${pc(first.value / total)} of ${measure} (${fmt(first.value)} of ${fmt(total)}), the largest part.`,
    ];

    if (second) {
        parts.push(
            `${second.label} accounted for ${pc(second.value / total)}.`,
        );
    }

    if (third && sorted.length > 3) {
        parts.push(
            `The top three together make up ${pc((first.value + second.value + third.value) / total)}.`,
        );
    }

    if (sorted.length === 1) {
        return `All of ${measure} (${fmt(total)}) is in ${first.label}.`;
    }

    return parts.join(' ');
}

export function describeFunnel(
    steps: {
        label: string;
        sessions: number;
        rate: number | null;
        drop: number | null;
    }[],
): string {
    const first = steps[0];

    if (!first || first.sessions === 0) {
        return 'No visits were recorded for the selected period, so no journey can be described.';
    }

    const last = steps[steps.length - 1];
    const parts = [
        `${first.sessions.toLocaleString('en-UG')} sessions started the journey at "${first.label}"; ${last.sessions.toLocaleString('en-UG')} reached "${last.label}" (${pc(last.sessions / first.sessions)}).`,
    ];
    const worst = steps
        .slice(1)
        .filter((s) => s.drop !== null && s.drop > 0)
        .sort((a, b) => (b.drop ?? 0) - (a.drop ?? 0))[0];

    if (worst) {
        const at = steps.indexOf(worst);

        parts.push(
            `The largest fall was from "${steps[at - 1].label}" to "${worst.label}" (${pc(worst.drop ?? 0)} fewer).`,
        );
    }

    return parts.join(' ');
}

export function describeHeatmap(
    rows: string[],
    cols: string[],
    cells: number[][],
    kind: string,
): string {
    const flat = cells.flatMap((r, ri) => r.map((v, ci) => ({ v, ri, ci })));
    const total = flat.reduce((s, c) => s + c.v, 0);

    if (total === 0) {
        return 'Nothing was recorded for the selected period.';
    }

    const peak = flat.reduce((a, b) => (b.v > a.v ? b : a));
    const byRow = rows.map((_, ri) => cells[ri].reduce((s, v) => s + v, 0));
    const busiest = byRow.indexOf(Math.max(...byRow));

    return `The strongest slot was ${rows[peak.ri]} at ${cols[peak.ci]} with ${formatValue(peak.v, kind)}. ${rows[busiest]} had the most overall (${pc(byRow[busiest] / total)} of the total).`;
}
