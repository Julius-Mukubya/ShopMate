import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    Panel,
    StatTile,
    StatTiles,
    fieldClass,
    outlineButton,
    primaryButton,
} from '@/components/admin-centre/kit';
import CampaignCards from '@/components/home/campaigns';
import { SecondaryBanner, Slide } from '@/components/home/hero';
import type { HomeBanner } from '@/components/home/hero';
import type { CampaignCardData } from '@/lib/campaigns';

type BannerRow = {
    id: number;
    kind: 'custom' | 'image';
    alt_text: string | null;
    hasMobilePicture: boolean;
    title: string;
    subtitle: string | null;
    cta_label: string | null;
    link_url: string | null;
    placement: string;
    theme: string;
    position: number;
    is_active: boolean;
    starts_on: string | null;
    ends_on: string | null;
    hasPicture: boolean;
    showing: boolean;
    reason: string | null;
    card: HomeBanner;
};

type FeaturedRow = {
    id: number;
    subjectId: number;
    name: string;
    position: number;
    showing: boolean;
    reason: string | null;
};

type CampaignRow = CampaignCardData & {
    status: string;
    bucket: 'active' | 'upcoming' | 'expired' | 'pending' | 'rejected';
    featured: boolean;
    position: number | null;
    showing: boolean;
    reason: string | null;
};

type State = {
    timezone: string;
    today: string;
    placements: Record<string, string>;
    themes: Record<string, { label: string; background: string; tone: string }>;
    imageSizes: Record<string, Record<string, string>>;
    banners: BannerRow[];
    featuredProducts: FeaturedRow[];
    featuredShops: FeaturedRow[];
    campaigns: CampaignRow[];
};

const BASE = '/admin/operations/homepage';

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );

async function send<T = State>(
    url: string,
    method: 'GET' | 'POST' | 'DELETE',
    body?: FormData | Record<string, unknown>,
): Promise<T> {
    const json = body !== undefined && !(body instanceof FormData);
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-XSRF-TOKEN': xsrf(),
    };

    if (json) {
        headers['Content-Type'] = 'application/json';
    }

    const init: RequestInit = { method, credentials: 'same-origin', headers };

    if (body !== undefined) {
        init.body = json ? JSON.stringify(body) : body;
    }

    const response = await fetch(url, init);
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

const pill = (ok: boolean) =>
    `inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`;

type Draft = {
    kind: 'custom' | 'image';
    title: string;
    subtitle: string;
    cta_label: string;
    alt_text: string;
    link_url: string;
    placement: string;
    theme: string;
    is_active: boolean;
    starts_on: string;
    ends_on: string;
};

const blank: Draft = {
    kind: 'custom',
    title: '',
    subtitle: '',
    cta_label: '',
    alt_text: '',
    link_url: '',
    placement: 'carousel',
    theme: 'royal',
    is_active: true,
    starts_on: '',
    ends_on: '',
};

/** The real size of each place on the home page, for previews (pixels at the widest layout, and on a typical phone). */
const boxes: Record<
    string,
    { desktop: [number, number]; mobile: [number, number] }
> = {
    carousel: { desktop: [909, 300], mobile: [362, 160] },
    'secondary-top': { desktop: [454, 144], mobile: [270, 96] },
    'secondary-bottom': { desktop: [454, 144], mobile: [270, 96] },
};

function Preview({
    banner,
    placement,
    device,
}: {
    banner: HomeBanner;
    placement: string;
    device: 'mobile' | 'desktop';
}) {
    const [width, height] = (boxes[placement] ?? boxes.carousel)[device];

    return (
        <div
            className="w-full overflow-hidden rounded-xl"
            style={{ maxWidth: width, aspectRatio: `${width} / ${height}` }}
        >
            {placement === 'carousel' ? (
                <Slide
                    banner={banner}
                    preview
                    focusable={false}
                    device={device}
                />
            ) : (
                <SecondaryBanner banner={banner} preview fill />
            )}
        </div>
    );
}

function Editor({
    state,
    editing,
    onDone,
    onState,
}: {
    state: State;
    editing: BannerRow | null;
    onDone: () => void;
    onState: (state: State) => void;
}) {
    const [draft, setDraft] = useState<Draft>(
        editing
            ? {
                  kind: editing.kind,
                  title: editing.title,
                  subtitle: editing.subtitle ?? '',
                  cta_label: editing.cta_label ?? '',
                  alt_text: editing.alt_text ?? '',
                  link_url: editing.link_url ?? '',
                  placement: editing.placement,
                  theme: editing.theme,
                  is_active: editing.is_active,
                  starts_on: editing.starts_on ?? '',
                  ends_on: editing.ends_on ?? '',
              }
            : blank,
    );
    const [file, setFile] = useState<File | null>(null);
    const [mobileFile, setMobileFile] = useState<File | null>(null);
    const [shown, setShown] = useState<string | null>(null);
    const [shownMobile, setShownMobile] = useState<string | null>(null);
    const [removeImage, setRemoveImage] = useState(false);
    const [removeMobile, setRemoveMobile] = useState(false);
    const [busy, setBusy] = useState(false);

    // The pictures chosen but not yet saved are shown from addresses made and released together.
    useEffect(() => {
        const first = file ? URL.createObjectURL(file) : null;
        const second = mobileFile ? URL.createObjectURL(mobileFile) : null;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setShown(first);
        setShownMobile(second);

        return () => {
            if (first) URL.revokeObjectURL(first);
            if (second) URL.revokeObjectURL(second);
        };
    }, [file, mobileFile]);

    const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
        setDraft((current) => ({ ...current, [key]: value }));

    const complete = draft.kind === 'image';
    const carousel = draft.placement === 'carousel';
    const theme = state.themes[draft.theme];
    // Changing the kind or the place never shows another banner's picture: a custom banner may use shipped art, an image banner may not.
    const current =
        editing && editing.kind === draft.kind ? editing.card : null;
    const sizes = state.imageSizes[draft.placement] ?? {};

    const preview: HomeBanner = {
        id: editing?.id ?? 0,
        kind: draft.kind,
        heading: draft.title || (complete ? 'Banner name' : 'Your heading'),
        description: complete ? null : draft.subtitle || null,
        alt: draft.alt_text || draft.title,
        action: complete ? null : draft.cta_label || null,
        href: draft.link_url || null,
        image: removeImage ? null : (shown ?? current?.image ?? null),
        mobileImage: complete
            ? removeMobile
                ? null
                : (shownMobile ?? current?.mobileImage ?? null)
            : null,
        background: theme?.background ?? '#0a3585',
        tone: theme?.tone === 'light' ? 'light' : 'dark',
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        const form = new FormData();

        for (const [key, value] of Object.entries(draft)) {
            form.set(
                key,
                typeof value === 'boolean' ? (value ? '1' : '0') : value,
            );
        }

        if (file) form.set('image', file);
        if (mobileFile && complete && carousel)
            form.set('mobile_image', mobileFile);
        if (removeImage) form.set('remove_image', '1');
        if (removeMobile) form.set('remove_mobile_image', '1');

        setBusy(true);

        try {
            onState(
                await send(
                    editing
                        ? `${BASE}/banners/${editing.id}`
                        : `${BASE}/banners`,
                    'POST',
                    form,
                ),
            );
            toast.success('Banner saved.');
            onDone();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const label = 'text-sm font-medium';
    const input = `${fieldClass} mt-1.5 py-2`;
    const kinds = [
        {
            id: 'custom',
            name: 'Customisable banner',
            help: 'Built here: heading, description, button, colours and a product picture.',
        },
        {
            id: 'image',
            name: 'Complete image banner',
            help: 'One finished advertisement, shown whole, with nothing added over it.',
        },
    ] as const;

    return (
        <form onSubmit={submit} className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-3">
                <fieldset className="grid gap-2 sm:grid-cols-2">
                    <legend className={label}>Banner type</legend>
                    {kinds.map((kind) => (
                        <label
                            key={kind.id}
                            className={`cursor-pointer rounded-xl border p-3 text-sm ${draft.kind === kind.id ? 'border-brand bg-brand-light' : 'border-line'}`}
                        >
                            <input
                                type="radio"
                                name="kind"
                                className="mr-2"
                                checked={draft.kind === kind.id}
                                onChange={() => set('kind', kind.id)}
                            />
                            <span className="font-semibold">{kind.name}</span>
                            <span className="mt-1 block text-xs text-muted-ink">
                                {kind.help}
                            </span>
                        </label>
                    ))}
                </fieldset>
                <label className={label}>
                    {complete ? 'Banner name (only you see it)' : 'Heading'}
                    <input
                        required
                        maxLength={120}
                        value={draft.title}
                        onChange={(e) => set('title', e.target.value)}
                        className={input}
                    />
                </label>
                {!complete && (
                    <>
                        <label className={label}>
                            Description (optional)
                            <input
                                maxLength={200}
                                value={draft.subtitle}
                                onChange={(e) =>
                                    set('subtitle', e.target.value)
                                }
                                className={input}
                            />
                        </label>
                        <label className={label}>
                            Button text (optional; shown only with a link)
                            <input
                                maxLength={40}
                                value={draft.cta_label}
                                onChange={(e) =>
                                    set('cta_label', e.target.value)
                                }
                                className={input}
                            />
                        </label>
                    </>
                )}
                {complete && (
                    <label className={label}>
                        Description for screen readers (optional)
                        <input
                            maxLength={200}
                            value={draft.alt_text}
                            onChange={(e) => set('alt_text', e.target.value)}
                            placeholder="What the advertisement says"
                            className={input}
                        />
                    </label>
                )}
                <label className={label}>
                    Opens (a page on this site, optional)
                    <input
                        maxLength={255}
                        value={draft.link_url}
                        onChange={(e) => set('link_url', e.target.value)}
                        placeholder="/products — leave empty for a banner that only informs"
                        className={input}
                    />
                </label>
                <div className={complete ? '' : 'grid grid-cols-2 gap-3'}>
                    <label className={label}>
                        Where
                        <select
                            value={draft.placement}
                            onChange={(e) => set('placement', e.target.value)}
                            className={input}
                        >
                            {Object.entries(state.placements).map(
                                ([value, name]) => (
                                    <option key={value} value={value}>
                                        {name}
                                    </option>
                                ),
                            )}
                        </select>
                    </label>
                    {!complete && (
                        <label className={label}>
                            Colours
                            <select
                                value={draft.theme}
                                onChange={(e) => set('theme', e.target.value)}
                                className={input}
                            >
                                {Object.entries(state.themes).map(
                                    ([value, item]) => (
                                        <option key={value} value={value}>
                                            {item.label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <label className={label}>
                        Show from (optional)
                        <input
                            type="date"
                            value={draft.starts_on}
                            onChange={(e) => set('starts_on', e.target.value)}
                            className={input}
                        />
                    </label>
                    <label className={label}>
                        Show until (optional)
                        <input
                            type="date"
                            value={draft.ends_on}
                            onChange={(e) => set('ends_on', e.target.value)}
                            className={input}
                        />
                    </label>
                </div>
                <p className="text-xs text-muted-ink">
                    Dates use the site&apos;s time zone ({state.timezone});
                    today is {state.today}. A banner starts on its first day and
                    stops after its last, with no one switching it. To change
                    the order, use the arrows in the list.
                </p>
                <label className={label}>
                    {complete ? 'Banner image' : 'Product picture'}
                    <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                            setFile(e.target.files?.[0] ?? null);
                            setRemoveImage(false);
                        }}
                        className={input}
                    />
                    <span className="mt-1 block text-xs font-normal text-muted-ink">
                        {complete
                            ? `Recommended: ${sizes.desktop ?? ''} JPG, PNG or WebP, up to 5 MB. A finished advertisement; it does not need a transparent background.`
                            : 'A transparent PNG or WebP of the product, about 1200 × 600 px with the subject on the right. It is shown whole and never stretched.'}
                    </span>
                </label>
                {complete && carousel && (
                    <label className={label}>
                        Picture for phones (optional)
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => {
                                setMobileFile(e.target.files?.[0] ?? null);
                                setRemoveMobile(false);
                            }}
                            className={input}
                        />
                        <span className="mt-1 block text-xs font-normal text-muted-ink">
                            Recommended: {sizes.mobile}
                        </span>
                    </label>
                )}
                {editing?.hasPicture &&
                    editing.kind === draft.kind &&
                    !file && (
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={removeImage}
                                onChange={(e) =>
                                    setRemoveImage(e.target.checked)
                                }
                            />
                            Remove the current picture
                        </label>
                    )}
                {complete && editing?.hasMobilePicture && !mobileFile && (
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={removeMobile}
                            onChange={(e) => setRemoveMobile(e.target.checked)}
                        />
                        Remove the picture for phones
                    </label>
                )}
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={draft.is_active}
                        onChange={(e) => set('is_active', e.target.checked)}
                    />
                    Switched on
                </label>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="submit"
                        disabled={busy}
                        className={primaryButton}
                    >
                        {busy ? 'Saving…' : 'Save banner'}
                    </button>
                    <button
                        type="button"
                        onClick={onDone}
                        className={outlineButton}
                    >
                        Cancel
                    </button>
                </div>
            </div>
            <div className="grid content-start gap-3">
                <p className="text-sm font-medium">Preview</p>
                <div>
                    <p className="mb-1 text-xs text-muted-ink">On a computer</p>
                    <Preview
                        banner={preview}
                        placement={draft.placement}
                        device="desktop"
                    />
                </div>
                <div>
                    <p className="mb-1 text-xs text-muted-ink">On a phone</p>
                    <Preview
                        banner={preview}
                        placement={draft.placement}
                        device="mobile"
                    />
                </div>
                <p className="text-xs text-muted-ink">
                    {complete
                        ? 'Shown exactly as the page will show it: the whole image, nothing added. The picture fills its box and may be trimmed a little at the edges on other screen widths, so keep wording in the safe area given beside the upload.'
                        : 'Text sizes follow the width of this screen, so check the phone preview on a phone as well.'}
                </p>
            </div>
        </form>
    );
}

function Banners({
    state,
    onState,
}: {
    state: State;
    onState: (state: State) => void;
}) {
    const [editing, setEditing] = useState<BannerRow | 'new' | null>(null);

    const run = async (task: () => Promise<State>, ok?: string) => {
        try {
            onState(await task());

            if (ok) toast.success(ok);
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const toggle = (banner: BannerRow) => {
        const form = new FormData();
        form.set('kind', banner.kind);
        form.set('alt_text', banner.alt_text ?? '');
        form.set('title', banner.title);
        form.set('subtitle', banner.subtitle ?? '');
        form.set('cta_label', banner.cta_label ?? '');
        form.set('link_url', banner.link_url ?? '');
        form.set('placement', banner.placement);
        form.set('theme', banner.theme);
        form.set('is_active', banner.is_active ? '0' : '1');
        form.set('starts_on', banner.starts_on ?? '');
        form.set('ends_on', banner.ends_on ?? '');

        return run(
            () => send(`${BASE}/banners/${banner.id}`, 'POST', form),
            banner.is_active ? 'Banner switched off.' : 'Banner switched on.',
        );
    };

    const move = (
        placement: string,
        ids: number[],
        from: number,
        by: number,
    ) => {
        const next = [...ids];
        const to = from + by;

        if (to < 0 || to >= next.length) return;

        [next[from], next[to]] = [next[to], next[from]];

        return run(() =>
            send(`${BASE}/banners/order`, 'POST', { placement, ids: next }),
        );
    };

    return (
        <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="max-w-2xl text-sm text-muted-ink">
                    The main carousel shows every banner that is on, in this
                    order. Each promotional place shows only its first banner
                    that is on. Time zone: {state.timezone}.
                </p>
                <button
                    type="button"
                    onClick={() => setEditing('new')}
                    className={primaryButton}
                >
                    New banner
                </button>
            </div>
            {editing !== null && (
                <Panel title={editing === 'new' ? 'New banner' : 'Edit banner'}>
                    <Editor
                        key={editing === 'new' ? 'new' : editing.id}
                        state={state}
                        editing={editing === 'new' ? null : editing}
                        onDone={() => setEditing(null)}
                        onState={onState}
                    />
                </Panel>
            )}
            {Object.entries(state.placements).map(([placement, name]) => {
                const rows = state.banners.filter(
                    (banner) => banner.placement === placement,
                );
                const ids = rows.map((banner) => banner.id);

                return (
                    <Panel key={placement} title={name}>
                        {rows.length === 0 ? (
                            <p className="text-sm text-muted-ink">
                                No banners here. This place is left out of the
                                home page until one is added.
                            </p>
                        ) : (
                            <ul className="grid gap-3">
                                {rows.map((banner, index) => (
                                    <li
                                        key={banner.id}
                                        className="grid gap-3 rounded-xl border border-line p-3 md:grid-cols-[220px_1fr]"
                                    >
                                        <Preview
                                            banner={banner.card}
                                            placement={placement}
                                            device="desktop"
                                        />
                                        <div className="grid content-start gap-1.5">
                                            <p className="font-semibold">
                                                {index + 1}. {banner.title}{' '}
                                                <span className="text-xs font-normal text-muted-ink">
                                                    {banner.kind === 'image'
                                                        ? 'Complete image'
                                                        : 'Customisable'}
                                                </span>
                                            </p>
                                            <p className="flex flex-wrap items-center gap-2 text-sm">
                                                <span
                                                    className={pill(
                                                        banner.showing,
                                                    )}
                                                >
                                                    {banner.showing
                                                        ? 'On the home page'
                                                        : 'Not showing'}
                                                </span>
                                                <span
                                                    className={pill(
                                                        banner.is_active,
                                                    )}
                                                >
                                                    {banner.is_active
                                                        ? 'Switched on'
                                                        : 'Switched off'}
                                                </span>
                                                <span className="text-muted-ink">
                                                    {banner.starts_on ??
                                                        'any time'}{' '}
                                                    →{' '}
                                                    {banner.ends_on ?? 'no end'}
                                                </span>
                                            </p>
                                            {banner.reason && (
                                                <p className="text-sm text-amber-800">
                                                    {banner.reason}
                                                </p>
                                            )}
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        setEditing(banner)
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        void toggle(banner)
                                                    }
                                                >
                                                    {banner.is_active
                                                        ? 'Switch off'
                                                        : 'Switch on'}
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label="Move earlier"
                                                    disabled={index === 0}
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        void move(
                                                            placement,
                                                            ids,
                                                            index,
                                                            -1,
                                                        )
                                                    }
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label="Move later"
                                                    disabled={
                                                        index ===
                                                        rows.length - 1
                                                    }
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        void move(
                                                            placement,
                                                            ids,
                                                            index,
                                                            1,
                                                        )
                                                    }
                                                >
                                                    ↓
                                                </button>
                                                <button
                                                    type="button"
                                                    className={outlineButton}
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                `Delete the banner "${banner.title}"? This cannot be undone.`,
                                                            )
                                                        ) {
                                                            void run(
                                                                () =>
                                                                    send(
                                                                        `${BASE}/banners/${banner.id}`,
                                                                        'DELETE',
                                                                    ),
                                                                'Banner deleted.',
                                                            );
                                                        }
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                );
            })}
        </div>
    );
}

function Featured({
    type,
    rows,
    onState,
}: {
    type: 'product' | 'shop';
    rows: FeaturedRow[];
    onState: (state: State) => void;
}) {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<{ id: number; name: string }[]>([]);

    useEffect(() => {
        const timer = window.setTimeout(async () => {
            try {
                const data = await send<{
                    items: { id: number; name: string }[];
                }>(
                    `${BASE}/search?type=${type}&q=${encodeURIComponent(query)}`,
                    'GET',
                );
                setFound(data.items);
            } catch {
                setFound([]);
            }
        }, 250);

        return () => window.clearTimeout(timer);
    }, [query, type]);

    const run = async (task: () => Promise<State>) => {
        try {
            onState(await task());
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const move = (index: number, by: number) => {
        const ids = rows.map((row) => row.id);
        const to = index + by;

        if (to < 0 || to >= ids.length) return;

        [ids[index], ids[to]] = [ids[to], ids[index]];

        return run(() => send(`${BASE}/featured/order`, 'POST', { type, ids }));
    };

    return (
        <div className="grid gap-4">
            <Panel title={`Add a ${type}`}>
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Search live ${type}s by name`}
                    className={`${fieldClass} py-2`}
                />
                <ul className="mt-2 grid gap-1">
                    {found.map((item) => {
                        const already = rows.some(
                            (row) => row.subjectId === item.id,
                        );

                        return (
                            <li
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm"
                            >
                                <span>{item.name}</span>
                                <button
                                    type="button"
                                    className={outlineButton}
                                    disabled={already}
                                    onClick={() =>
                                        void run(() =>
                                            send(`${BASE}/featured`, 'POST', {
                                                type,
                                                id: item.id,
                                            }),
                                        )
                                    }
                                >
                                    {already ? 'Featured' : 'Feature'}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </Panel>
            <Panel title={`Featured ${type}s, in the order shown`}>
                {rows.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                        Nothing is featured. The home page and the shops page
                        keep their usual selection.
                    </p>
                ) : (
                    <ul className="grid gap-2">
                        {rows.map((row, index) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"
                            >
                                <div>
                                    <p className="font-medium">
                                        {index + 1}. {row.name}
                                    </p>
                                    <span className={pill(row.showing)}>
                                        {row.showing
                                            ? 'Showing'
                                            : 'Not showing'}
                                    </span>
                                    {row.reason && (
                                        <p className="mt-1 text-sm text-amber-800">
                                            {row.reason}
                                        </p>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        aria-label="Move earlier"
                                        disabled={index === 0}
                                        className={outlineButton}
                                        onClick={() => void move(index, -1)}
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Move later"
                                        disabled={index === rows.length - 1}
                                        className={outlineButton}
                                        onClick={() => void move(index, 1)}
                                    >
                                        ↓
                                    </button>
                                    <button
                                        type="button"
                                        className={outlineButton}
                                        onClick={() =>
                                            void run(() =>
                                                send(
                                                    `${BASE}/featured/${row.id}/remove`,
                                                    'POST',
                                                    {},
                                                ),
                                            )
                                        }
                                    >
                                        Remove
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
}

const buckets: { id: CampaignRow['bucket'] | 'all'; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'expired', label: 'Expired' },
    { id: 'pending', label: 'Waiting for review' },
    { id: 'rejected', label: 'Rejected' },
];

function Campaigns({
    rows,
    onState,
}: {
    rows: CampaignRow[];
    onState: (state: State) => void;
}) {
    const [bucket, setBucket] = useState<CampaignRow['bucket'] | 'all'>('all');
    const [previewing, setPreviewing] = useState<number | null>(null);
    const shown = rows.filter(
        (row) => bucket === 'all' || row.bucket === bucket,
    );
    const featured = rows.filter((row) => row.featured);

    const run = async (task: () => Promise<State>) => {
        try {
            onState(await task());
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const move = (index: number, by: number) => {
        const ids = featured.map((row) => row.id);
        const to = index + by;

        if (to < 0 || to >= ids.length) return;

        [ids[index], ids[to]] = [ids[to], ids[index]];

        return run(() => send(`${BASE}/campaigns/order`, 'POST', { ids }));
    };

    return (
        <div className="grid gap-4">
            <p className="max-w-2xl text-sm text-muted-ink">
                Suppliers submit campaigns and operations approves them under
                Campaigns and Promotions. Here you choose which approved
                campaigns lead the home page, and in what order. The home page
                shows at most three. Prices and discounts always stay the
                supplier&apos;s.
            </p>
            <div className="flex flex-wrap gap-2">
                {buckets.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setBucket(item.id)}
                        aria-pressed={bucket === item.id}
                        className={`rounded-full border px-3 py-1 text-sm ${bucket === item.id ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-line'}`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>
            {shown.length === 0 ? (
                <Panel>
                    <p className="text-sm text-muted-ink">No campaigns here.</p>
                </Panel>
            ) : (
                <ul className="grid gap-2">
                    {shown.map((row) => {
                        const at = featured.findIndex(
                            (item) => item.id === row.id,
                        );

                        return (
                            <li
                                key={row.id}
                                className="rounded-xl border border-line bg-white p-3"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <p className="font-semibold">
                                            {row.title}{' '}
                                            <span className="font-normal text-muted-ink">
                                                · {row.shopName}
                                            </span>
                                        </p>
                                        <p className="text-sm text-muted-ink">
                                            {row.startsOn} → {row.endsOn} ·{' '}
                                            {row.productCount} product
                                            {row.productCount === 1
                                                ? ''
                                                : 's'}{' '}
                                            showing
                                        </p>
                                        <p className="mt-1 flex flex-wrap gap-2">
                                            <span
                                                className={pill(
                                                    row.bucket === 'active',
                                                )}
                                            >
                                                {
                                                    buckets.find(
                                                        (b) =>
                                                            b.id === row.bucket,
                                                    )?.label
                                                }
                                            </span>
                                            {row.featured && (
                                                <span
                                                    className={pill(
                                                        row.showing,
                                                    )}
                                                >
                                                    {row.showing
                                                        ? `Featured #${at + 1}`
                                                        : 'Featured, not showing'}
                                                </span>
                                            )}
                                        </p>
                                        {row.reason && row.featured && (
                                            <p className="mt-1 text-sm text-amber-800">
                                                {row.reason}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            className={outlineButton}
                                            onClick={() =>
                                                setPreviewing(
                                                    previewing === row.id
                                                        ? null
                                                        : row.id,
                                                )
                                            }
                                        >
                                            Preview
                                        </button>
                                        {row.status === 'approved' && (
                                            <button
                                                type="button"
                                                className={outlineButton}
                                                onClick={() =>
                                                    void run(() =>
                                                        send(
                                                            `${BASE}/campaigns/${row.id}/feature`,
                                                            'POST',
                                                            {
                                                                featured:
                                                                    !row.featured,
                                                            },
                                                        ),
                                                    )
                                                }
                                            >
                                                {row.featured
                                                    ? 'Remove from featured'
                                                    : 'Feature'}
                                            </button>
                                        )}
                                        {row.featured && (
                                            <>
                                                <button
                                                    type="button"
                                                    aria-label="Move earlier"
                                                    disabled={at === 0}
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        void move(at, -1)
                                                    }
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-label="Move later"
                                                    disabled={
                                                        at ===
                                                        featured.length - 1
                                                    }
                                                    className={outlineButton}
                                                    onClick={() =>
                                                        void move(at, 1)
                                                    }
                                                >
                                                    ↓
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                                {previewing === row.id && (
                                    <div className="mt-3 max-w-xs">
                                        <CampaignCards campaigns={[row]} />
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

const tabs = [
    { id: 'banners', label: 'Banners' },
    { id: 'products', label: 'Featured products' },
    { id: 'shops', label: 'Featured shops' },
    { id: 'campaigns', label: 'Campaigns' },
] as const;

/** Homepage Management: the banners, featured products and shops, and featured campaigns of the home page. */
export function HomepageManager() {
    const [state, setState] = useState<State | null>(null);
    const [failed, setFailed] = useState(false);
    const [tab, setTab] = useState<(typeof tabs)[number]['id']>('banners');

    const load = useCallback(async () => {
        try {
            setState(await send(BASE, 'GET'));
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    if (failed) {
        return (
            <Panel title="Homepage Management">
                <p className="text-sm text-red-700">
                    Homepage Management could not be loaded.{' '}
                    <button
                        type="button"
                        className="font-semibold underline"
                        onClick={() => {
                            setFailed(false);
                            void load();
                        }}
                    >
                        Try again
                    </button>
                </p>
            </Panel>
        );
    }

    if (state === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading…</p>;
    }

    const live = state.banners.filter((banner) => banner.showing).length;
    const scheduled = state.banners.filter(
        (banner) =>
            banner.is_active &&
            banner.starts_on !== null &&
            banner.starts_on > state.today,
    ).length;
    const ended = state.banners.filter(
        (banner) => banner.ends_on !== null && banner.ends_on < state.today,
    ).length;

    return (
        <div className="grid gap-4">
            <StatTiles label="Homepage Management summary">
                <StatTile
                    label="Banners"
                    value={state.banners.length}
                    note={`${live} showing`}
                    onClick={() => setTab('banners')}
                />
                <StatTile
                    label="Banners scheduled"
                    value={scheduled}
                    onClick={() => setTab('banners')}
                />
                <StatTile
                    label="Banners ended"
                    value={ended}
                    onClick={() => setTab('banners')}
                />
                <StatTile
                    label="Featured products"
                    value={state.featuredProducts.length}
                    note={`${state.featuredProducts.filter((row) => row.showing).length} showing`}
                    onClick={() => setTab('products')}
                />
                <StatTile
                    label="Featured shops"
                    value={state.featuredShops.length}
                    note={`${state.featuredShops.filter((row) => row.showing).length} showing`}
                    onClick={() => setTab('shops')}
                />
                <StatTile
                    label="Campaigns featured"
                    value={state.campaigns.filter((row) => row.featured).length}
                    note={`${state.campaigns.filter((row) => row.bucket === 'pending').length} waiting for review`}
                    onClick={() => setTab('campaigns')}
                />
            </StatTiles>
            <nav
                aria-label="Homepage Management"
                className="flex flex-wrap gap-1 border-b border-line"
            >
                {tabs.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        aria-current={tab === item.id ? 'page' : undefined}
                        className={`-mb-px min-h-11 border-b-2 px-3.5 text-sm font-semibold ${tab === item.id ? 'border-brand text-brand' : 'border-transparent text-slate-600'}`}
                    >
                        {item.label}
                    </button>
                ))}
            </nav>
            {tab === 'banners' && <Banners state={state} onState={setState} />}
            {tab === 'products' && (
                <Featured
                    type="product"
                    rows={state.featuredProducts}
                    onState={setState}
                />
            )}
            {tab === 'shops' && (
                <Featured
                    type="shop"
                    rows={state.featuredShops}
                    onState={setState}
                />
            )}
            {tab === 'campaigns' && (
                <Campaigns rows={state.campaigns} onState={setState} />
            )}
        </div>
    );
}
