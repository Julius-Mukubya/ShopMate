import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    Panel,
    fieldClass,
    outlineButton,
    primaryButton,
} from '@/components/admin-centre/kit';
import { promoBanners } from '@/data/home/hero-content';

type Saved = {
    heading: string | null;
    description: string | null;
    href: string | null;
    image: string | null;
    active: boolean;
};
type Slides = Record<string, Saved | undefined>;

const where: Record<string, string> = {
    carousel: 'Large banner (slides in turn)',
    'secondary-top': 'Small banner, top',
    'secondary-bottom': 'Small banner, bottom',
};

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );

async function send(url: string, method: 'POST' | 'DELETE', body?: FormData) {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() },
        body,
    });
    const data = (await response.json().catch(() => ({}))) as {
        slides?: Slides;
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        const first = data.errors ? Object.values(data.errors)[0]?.[0] : null;

        throw new Error(first ?? data.message ?? 'This could not be saved.');
    }

    return data.slides ?? {};
}

function Slot({
    id,
    saved,
    onChange,
}: {
    id: string;
    saved?: Saved;
    onChange: (slides: Slides) => void;
}) {
    const builtIn = promoBanners.find((banner) => banner.id === id)!;
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!file) {
            setPreview(null);

            return;
        }

        const url = URL.createObjectURL(file);
        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set('active', form.get('active') ? '1' : '0');

        if (file) {
            form.set('image', file);
        } else {
            form.delete('image');
        }

        setBusy(true);

        try {
            onChange(await send(`/admin/operations/hero/${id}`, 'POST', form));
            setFile(null);
            toast.success(`${builtIn.heading} saved.`);
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const restore = async () => {
        setBusy(true);

        try {
            onChange(await send(`/admin/operations/hero/${id}`, 'DELETE'));
            setFile(null);
            toast.success('The built-in banner is back.');
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const shown = preview ?? saved?.image ?? builtIn.image;

    return (
        <form
            onSubmit={submit}
            className="grid gap-4 rounded-xl border border-line p-4 md:grid-cols-[220px_1fr]"
        >
            <div>
                <div
                    className="flex aspect-[2/1] items-center justify-center overflow-hidden rounded-lg"
                    style={{ background: builtIn.background }}
                >
                    <img
                        src={shown}
                        alt=""
                        className="h-full w-full object-contain"
                    />
                </div>
                <p className="mt-1.5 text-xs text-muted-ink">
                    {where[builtIn.position]} ·{' '}
                    {saved?.image ? 'Your picture' : 'Built-in picture'}
                </p>
            </div>
            <div className="grid gap-3">
                <label className="text-sm font-medium">
                    Picture
                    <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(event) =>
                            setFile(event.target.files?.[0] ?? null)
                        }
                        className={`${fieldClass} mt-1.5 py-2`}
                    />
                </label>
                <label className="text-sm font-medium">
                    Heading
                    <input
                        name="heading"
                        maxLength={120}
                        defaultValue={saved?.heading ?? ''}
                        placeholder={builtIn.heading}
                        className={`${fieldClass} mt-1.5 py-2`}
                    />
                </label>
                <label className="text-sm font-medium">
                    Description
                    <input
                        name="description"
                        maxLength={200}
                        defaultValue={saved?.description ?? ''}
                        placeholder={builtIn.description}
                        className={`${fieldClass} mt-1.5 py-2`}
                    />
                </label>
                <label className="text-sm font-medium">
                    Opens (a page on this site)
                    <input
                        name="href"
                        maxLength={255}
                        defaultValue={saved?.href ?? ''}
                        placeholder={builtIn.href}
                        className={`${fieldClass} mt-1.5 py-2`}
                    />
                </label>
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        name="active"
                        defaultChecked={saved?.active ?? true}
                    />
                    Show my version on the home page
                </label>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="submit"
                        disabled={busy}
                        className={primaryButton}
                    >
                        {busy ? 'Saving…' : 'Save'}
                    </button>
                    {saved && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={restore}
                            className={outlineButton}
                        >
                            Restore built-in banner
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
}

/** Replace the home-page hero pictures; the design itself does not change. */
export function HomepageHero() {
    const [slides, setSlides] = useState<Slides | null>(null);

    const load = useCallback(async () => {
        const response = await fetch('/admin/operations/hero', {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        });

        if (response.ok) {
            setSlides(((await response.json()) as { slides: Slides }).slides);
        } else {
            setSlides({});
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    return (
        <Panel title="Home page banners">
            <p className="mb-4 text-sm text-muted-ink">
                The banners keep their design and colours. Upload a picture to
                replace the built-in artwork. Transparent PNG or WebP, about
                1200 × 600 px with the subject on the right, looks best. The
                wording and link are optional; leave them empty to keep the
                original.
            </p>
            {slides === null ? (
                <p className="text-sm text-muted-ink">Loading…</p>
            ) : (
                <div className="grid gap-4">
                    {promoBanners.map((banner) => (
                        <Slot
                            key={banner.id}
                            id={banner.id}
                            saved={slides[banner.id]}
                            onChange={setSlides}
                        />
                    ))}
                </div>
            )}
        </Panel>
    );
}
