import { Check, Download, EyeOff, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    Panel,
    fieldClass,
    outlineButton,
    primaryButton,
} from '@/components/admin-centre/kit';
import { exportUrl, send } from './api';
import { dateText, formatValue } from './format';
import type { Block, Go, Insight, Query } from './types';
import { params } from './api';

type Navigate = (go: Go) => void;
type Reload = () => void;

const tones: Record<string, string> = {
    good: 'border-l-emerald-500',
    warn: 'border-l-amber-500',
    info: 'border-l-sky-500',
};

/* --------------------------------------------------------------- insights */

export function Insights({
    block,
    query,
    reload,
    go,
}: {
    block: Extract<Block, { type: 'insights' }>;
    query: Query;
    reload: Reload;
    go: Navigate;
}) {
    const [busy, setBusy] = useState(false);

    const generate = async () => {
        setBusy(true);

        try {
            const r = await send<{ found: number; new: number }>(
                'insights/generate',
                'POST',
                undefined,
                params(query, false).toString(),
            );
            toast.success(
                r.found === 0
                    ? 'No insight met its rule for this period.'
                    : `${r.found} found, ${r.new} new.`,
            );
            reload();
        } catch (e) {
            toast.error(
                e instanceof Error
                    ? e.message
                    : 'Insights could not be generated.',
            );
        } finally {
            setBusy(false);
        }
    };

    const review = async (insight: Insight, status: string) => {
        try {
            await send(`insights/${insight.id}`, 'POST', { status });
            reload();
        } catch (e) {
            toast.error(
                e instanceof Error ? e.message : 'That could not be saved.',
            );
        }
    };

    return (
        <Panel
            title={block.title}
            action={
                <button
                    type="button"
                    onClick={generate}
                    disabled={busy}
                    className={outlineButton}
                >
                    <RefreshCw
                        aria-hidden="true"
                        className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`}
                    />
                    Look for insights
                </button>
            }
        >
            {block.lastRun && (
                <p className="mb-2 text-xs text-muted-ink">
                    Last run {dateText(block.lastRun)}.
                </p>
            )}
            {block.rows.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line bg-page px-4 py-6 text-center text-sm text-muted-ink">
                    {block.empty}
                </p>
            ) : (
                <ul className="space-y-2">
                    {block.rows.map((i) => (
                        <li
                            key={i.id}
                            className={`rounded-lg border border-l-4 border-line bg-white px-3 py-2.5 ${tones[i.tone] ?? tones.info}`}
                        >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <h3 className="text-sm font-semibold">
                                        {i.title}
                                    </h3>
                                    <p className="text-sm text-muted-ink">
                                        {i.body}
                                    </p>
                                    <p className="mt-1 text-sm">
                                        <strong>Areas to investigate:</strong>{' '}
                                        {i.action}
                                    </p>
                                    <details className="mt-1 text-xs text-muted-ink">
                                        <summary className="cursor-pointer font-semibold text-brand">
                                            Evidence
                                        </summary>
                                        <p className="mt-1">
                                            Period {i.period}
                                            {i.compare
                                                ? `, compared with ${i.compare}`
                                                : ''}
                                            . Based on{' '}
                                            {i.sample.toLocaleString('en-UG')}{' '}
                                            observations.
                                        </p>
                                        {i.limits && (
                                            <p className="mt-1">
                                                <strong>Limitations:</strong>{' '}
                                                {i.limits}
                                            </p>
                                        )}
                                        {i.figures && (
                                            <ul className="mt-1 list-disc pl-5">
                                                {Object.entries(i.figures).map(
                                                    ([k, v]) => (
                                                        <li key={k}>
                                                            {k.replaceAll(
                                                                '_',
                                                                ' ',
                                                            )}
                                                            :{' '}
                                                            {typeof v ===
                                                            'number'
                                                                ? formatValue(
                                                                      v,
                                                                      'decimal',
                                                                  )
                                                                : v}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        )}
                                    </details>
                                </div>
                                <div className="flex shrink-0 flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        className={outlineButton}
                                        onClick={() => go({ module: i.module })}
                                    >
                                        Open supporting page
                                    </button>
                                    {i.status !== 'acknowledged' && (
                                        <button
                                            type="button"
                                            className={outlineButton}
                                            onClick={() =>
                                                review(i, 'acknowledged')
                                            }
                                        >
                                            <Check
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />{' '}
                                            Acknowledge
                                        </button>
                                    )}
                                    {i.status !== 'dismissed' ? (
                                        <button
                                            type="button"
                                            className={outlineButton}
                                            onClick={() =>
                                                review(i, 'dismissed')
                                            }
                                        >
                                            <EyeOff
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />{' '}
                                            Dismiss
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className={outlineButton}
                                            onClick={() => review(i, 'new')}
                                        >
                                            Restore
                                        </button>
                                    )}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}

/* --------------------------------------------------------------- settings */

export function SettingsForm({
    block,
    reload,
}: {
    block: Extract<Block, { type: 'settings' }>;
    reload: Reload;
}) {
    const [values, setValues] = useState<
        Record<string, number | boolean | string>
    >(Object.fromEntries(block.fields.map((f) => [f.key, f.value])));
    const [seasons, setSeasons] = useState(block.seasons);
    const [off, setOff] = useState<string[]>(
        block.groups.filter((g) => !g.enabled).map((g) => g.key),
    );
    const [reason, setReason] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setErrors({});

        try {
            await send('settings', 'PUT', {
                reason,
                values: { ...values, seasons, disabled_groups: off },
            });
            toast.success('Analytics settings saved.');
            setReason('');
            reload();
        } catch (err) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'These settings could not be saved.';
            toast.error(message);
            setErrors({ _: message });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Panel title={block.title}>
            <form onSubmit={submit} className="space-y-4">
                <p className="text-sm text-muted-ink">{block.note}</p>
                <div className="grid gap-3 md:grid-cols-2">
                    {block.fields.map((f) => (
                        <label
                            key={f.key}
                            className="block rounded-lg border border-line p-3 text-sm"
                        >
                            <span className="flex items-center justify-between gap-3 font-medium">
                                {f.label}
                                {f.type === 'bool' ? (
                                    <input
                                        type="checkbox"
                                        checked={Boolean(values[f.key])}
                                        onChange={(e) =>
                                            setValues({
                                                ...values,
                                                [f.key]: e.target.checked,
                                            })
                                        }
                                        className="h-5 w-5"
                                    />
                                ) : (
                                    <input
                                        type="number"
                                        min={f.min}
                                        max={f.max}
                                        value={Number(values[f.key])}
                                        onChange={(e) =>
                                            setValues({
                                                ...values,
                                                [f.key]: e.target.value,
                                            })
                                        }
                                        className={`${fieldClass} !w-24 text-right`}
                                    />
                                )}
                            </span>
                            <span className="mt-1 block text-xs text-muted-ink">
                                {f.help}
                            </span>
                        </label>
                    ))}
                </div>
                <fieldset className="rounded-lg border border-line p-3">
                    <legend className="px-1 text-sm font-medium">
                        What is recorded
                    </legend>
                    <p className="mb-2 text-xs text-muted-ink">
                        Switch off a group to stop recording its events. Orders
                        and money are never affected. Past events are kept until
                        they expire.
                    </p>
                    <div className="grid gap-2 md:grid-cols-2">
                        {block.groups.map((g) => (
                            <label
                                key={g.key}
                                className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm"
                            >
                                <input
                                    type="checkbox"
                                    disabled={!g.toggle}
                                    checked={!off.includes(g.key)}
                                    onChange={(e) =>
                                        setOff(
                                            e.target.checked
                                                ? off.filter((k) => k !== g.key)
                                                : [...off, g.key],
                                        )
                                    }
                                    className="mt-0.5 h-5 w-5"
                                />
                                <span>
                                    <span className="font-medium">
                                        {g.label}
                                    </span>
                                    <span className="block text-xs text-muted-ink">
                                        {g.help}
                                    </span>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                <fieldset className="rounded-lg border border-line p-3">
                    <legend className="px-1 text-sm font-medium">
                        Commercial periods (month-day, e.g. 12-15)
                    </legend>
                    <div className="space-y-2">
                        {seasons.map((s, i) => (
                            <div
                                key={i}
                                className="flex flex-wrap items-center gap-2"
                            >
                                <input
                                    aria-label="Name"
                                    value={s.name}
                                    onChange={(e) =>
                                        setSeasons(
                                            seasons.map((x, n) =>
                                                n === i
                                                    ? {
                                                          ...x,
                                                          name: e.target.value,
                                                      }
                                                    : x,
                                            ),
                                        )
                                    }
                                    className={`${fieldClass} !w-56`}
                                />
                                <input
                                    aria-label="From (MM-DD)"
                                    value={s.from}
                                    onChange={(e) =>
                                        setSeasons(
                                            seasons.map((x, n) =>
                                                n === i
                                                    ? {
                                                          ...x,
                                                          from: e.target.value,
                                                      }
                                                    : x,
                                            ),
                                        )
                                    }
                                    className={`${fieldClass} !w-24`}
                                />
                                <input
                                    aria-label="To (MM-DD)"
                                    value={s.to}
                                    onChange={(e) =>
                                        setSeasons(
                                            seasons.map((x, n) =>
                                                n === i
                                                    ? {
                                                          ...x,
                                                          to: e.target.value,
                                                      }
                                                    : x,
                                            ),
                                        )
                                    }
                                    className={`${fieldClass} !w-24`}
                                />
                                <button
                                    type="button"
                                    aria-label="Remove period"
                                    className={outlineButton}
                                    onClick={() =>
                                        setSeasons(
                                            seasons.filter((_, n) => n !== i),
                                        )
                                    }
                                >
                                    <Trash2
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                            </div>
                        ))}
                        <button
                            type="button"
                            className={outlineButton}
                            onClick={() =>
                                setSeasons([
                                    ...seasons,
                                    { name: '', from: '01-01', to: '01-07' },
                                ])
                            }
                        >
                            <Plus aria-hidden="true" className="h-4 w-4" /> Add
                            a period
                        </button>
                    </div>
                </fieldset>
                <label className="block text-sm font-medium">
                    Reason for this change (kept in the activity log)
                    <input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        required
                        minLength={5}
                        maxLength={500}
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                {errors._ && (
                    <p role="alert" className="text-sm text-red-700">
                        {errors._}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={busy || reason.trim().length < 5}
                    className={primaryButton}
                >
                    Save settings
                </button>
            </form>
        </Panel>
    );
}

/* ---------------------------------------------------------------- exports */

export function Exports({
    block,
}: {
    block: Extract<Block, { type: 'exports' }>;
}) {
    return (
        <Panel title={block.title}>
            {block.rows.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-ink">
                    No files generated yet. Choose a report under “Reports”.
                </p>
            ) : (
                <ul className="divide-y divide-line text-sm">
                    {block.rows.map((r) => (
                        <li
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2"
                        >
                            <span>
                                <strong>{r.report}</strong> · {r.format} ·{' '}
                                {r.rows.toLocaleString('en-UG')} rows
                                <span className="block text-xs text-muted-ink">
                                    {dateText(r.created)}
                                    {r.expires
                                        ? `, kept until ${dateText(r.expires)}`
                                        : ''}
                                </span>
                            </span>
                            {r.ready ? (
                                <a
                                    href={exportUrl(r.id)}
                                    className={outlineButton}
                                >
                                    <Download
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />{' '}
                                    Download
                                </a>
                            ) : (
                                <span className="text-xs font-semibold text-muted-ink capitalize">
                                    {r.status}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-2 text-xs text-muted-ink">{block.note}</p>
        </Panel>
    );
}

export function Templates({
    block,
    query,
    go,
    onQueued,
}: {
    block: Extract<Block, { type: 'templates' }>;
    query: Query;
    go: Navigate;
    onQueued: () => void;
}) {
    const [busy, setBusy] = useState<string | null>(null);

    const queue = async (key: string, view: string, format: 'csv' | 'xlsx') => {
        setBusy(`${key}-${format}`);

        try {
            const p = Object.fromEntries(
                params({ ...query, view }, true).entries(),
            );
            await send('exports', 'POST', { report: key, format, params: p });
            toast.success(
                'Your file is being prepared. It will appear under Generated files.',
            );
            onQueued();
        } catch (e) {
            toast.error(
                e instanceof Error
                    ? e.message
                    : 'The export could not be started.',
            );
        } finally {
            setBusy(null);
        }
    };

    return (
        <Panel title={block.title}>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {block.items.map((t) => (
                    <li
                        key={t.key}
                        className="flex flex-col rounded-lg border border-line p-3"
                    >
                        <h3 className="text-sm font-semibold">{t.label}</h3>
                        <p className="text-xs text-muted-ink">{t.about}</p>
                        <p className="mt-1 text-xs text-muted-ink">
                            From {t.moduleLabel}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                className={outlineButton}
                                onClick={() =>
                                    go({ module: t.module, view: t.view })
                                }
                            >
                                Preview
                            </button>
                            <button
                                type="button"
                                className={outlineButton}
                                disabled={busy !== null}
                                onClick={() => queue(t.key, t.view, 'csv')}
                            >
                                CSV
                            </button>
                            <button
                                type="button"
                                className={outlineButton}
                                disabled={busy !== null}
                                onClick={() => queue(t.key, t.view, 'xlsx')}
                            >
                                Excel
                            </button>
                            <button
                                type="button"
                                className={outlineButton}
                                onClick={() => {
                                    go({ module: t.module, view: t.view });
                                    setTimeout(() => window.print(), 1200);
                                }}
                            >
                                Print
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
            <p className="mt-3 text-xs text-muted-ink">{block.note}</p>
        </Panel>
    );
}

/* ------------------------------------------------------------------ spend */

export function Spend({
    block,
    reload,
}: {
    block: Extract<Block, { type: 'spend' }>;
    reload: Reload;
}) {
    const [form, setForm] = useState({
        source: '',
        campaign: '',
        spent_on: '',
        amount: '',
        note: '',
    });
    const [busy, setBusy] = useState(false);

    const add = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);

        try {
            await send('spend', 'POST', form);
            toast.success('Spend recorded.');
            setForm({
                source: '',
                campaign: '',
                spent_on: '',
                amount: '',
                note: '',
            });
            reload();
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : 'That could not be saved.',
            );
        } finally {
            setBusy(false);
        }
    };

    const remove = async (id: number) => {
        try {
            const reason = window.prompt(
                'Why is this spend figure being removed? (kept in the activity log)',
            );

            if (reason === null) {
                return;
            }

            if (reason.trim().length < 5) {
                toast.error('Give a reason of at least 5 characters.');

                return;
            }

            await send(`spend/${id}`, 'DELETE', { reason });
            reload();
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : 'That could not be removed.',
            );
        }
    };

    return (
        <Panel title={block.title}>
            <form
                onSubmit={add}
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6"
            >
                <label className="text-xs font-medium">
                    Source (e.g. facebook)
                    <input
                        required
                        value={form.source}
                        onChange={(e) =>
                            setForm({
                                ...form,
                                source: e.target.value.toLowerCase(),
                            })
                        }
                        pattern="[a-z0-9_]+"
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                <label className="text-xs font-medium">
                    Campaign
                    <input
                        value={form.campaign}
                        onChange={(e) =>
                            setForm({ ...form, campaign: e.target.value })
                        }
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                <label className="text-xs font-medium">
                    Date
                    <input
                        required
                        type="date"
                        value={form.spent_on}
                        onChange={(e) =>
                            setForm({ ...form, spent_on: e.target.value })
                        }
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                <label className="text-xs font-medium">
                    Amount (UGX)
                    <input
                        required
                        type="number"
                        min="0"
                        value={form.amount}
                        onChange={(e) =>
                            setForm({ ...form, amount: e.target.value })
                        }
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                <label className="text-xs font-medium">
                    Note
                    <input
                        value={form.note}
                        onChange={(e) =>
                            setForm({ ...form, note: e.target.value })
                        }
                        className={`${fieldClass} mt-1`}
                    />
                </label>
                <div className="flex items-end">
                    <button
                        type="submit"
                        disabled={busy}
                        className={primaryButton}
                    >
                        <Plus aria-hidden="true" className="h-4 w-4" /> Record
                    </button>
                </div>
            </form>
            {block.rows.length > 0 && (
                <ul className="mt-3 divide-y divide-line text-sm">
                    {block.rows.map((r) => (
                        <li
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                        >
                            <span>
                                {dateText(r.spent_on)} ·{' '}
                                <strong>{r.source}</strong>
                                {r.campaign ? ` · ${r.campaign}` : ''} ·{' '}
                                {formatValue(r.amount, 'money')}
                                {r.note ? ` · ${r.note}` : ''}
                            </span>
                            <button
                                type="button"
                                aria-label="Remove this spend"
                                className={outlineButton}
                                onClick={() => remove(r.id)}
                            >
                                <Trash2
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}
