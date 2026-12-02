import { useForm, usePage } from '@inertiajs/react';
import { ChevronDown, LocateFixed, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { LOCATION_EVENT } from '@/lib/shopper';
import type { User } from '@/types';

const STORAGE_KEY = 'shopmate_location';

/**
 * The delivery town: saved on the account when signed in, otherwise in the
 * browser. It does not filter products.
 */
export default function LocationSelector({
    variant,
}: {
    variant: 'row' | 'compact';
}) {
    const { auth } = usePage<{
        auth?: { user?: (User & { shipping_city?: string | null }) | null };
    }>().props;
    const user = auth?.user ?? null;
    const [stored, setStored] = useState('');
    const [open, setOpen] = useState(false);
    const [detecting, setDetecting] = useState(false);
    const [error, setError] = useState('');
    const form = useForm({ shipping_city: user?.shipping_city ?? '' });
    const city = user?.shipping_city || stored;

    useEffect(() => {
        setStored(window.localStorage.getItem(STORAGE_KEY) ?? '');
    }, [open]);

    const save = (value: string) => {
        const trimmed = value.trim();

        if (!trimmed) {
            return;
        }

        window.localStorage.setItem(STORAGE_KEY, trimmed);
        setStored(trimmed);
        // The homepage puts shops in this town first.
        window.dispatchEvent(new Event(LOCATION_EVENT));

        if (user) {
            form.transform(() => ({ shipping_city: trimmed }));
            form.patch('/location', {
                preserveScroll: true,
                onSuccess: () => setOpen(false),
            });
        } else {
            setOpen(false);
        }
    };

    const detect = () => {
        if (!navigator.geolocation) {
            setError('Your browser cannot share a location.');

            return;
        }

        setError('');
        setDetecting(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.coords.latitude}&lon=${position.coords.longitude}`,
                    );
                    const address = (await response.json())?.address ?? {};
                    const found =
                        address.city ||
                        address.town ||
                        address.municipality ||
                        address.suburb ||
                        address.county ||
                        address.state;

                    if (found) {
                        form.setData('shipping_city', found);
                        save(found);
                    } else {
                        setError('Enter your town below.');
                    }
                } catch {
                    setError('Could not find your town. Enter it below.');
                } finally {
                    setDetecting(false);
                }
            },
            () => {
                setDetecting(false);
                setError('Location was not shared. Enter your town below.');
            },
            { timeout: 10000 },
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        save(form.data.shipping_city);
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={
                    variant === 'row'
                        ? 'flex min-h-11 items-center gap-1.5 text-sm text-ink active:opacity-70'
                        : 'flex min-h-11 max-w-44 items-center gap-2 rounded-lg px-2 text-left text-sm text-ink hover:bg-page'
                }
            >
                <MapPin
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-brand"
                />
                <span className="truncate">
                    {city ? (
                        <>
                            Shopping in <strong>{city}</strong>
                        </>
                    ) : (
                        <strong>Set your location</strong>
                    )}
                </span>
                <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-muted-ink"
                />
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="bg-white text-ink">
                    <DialogTitle>Delivery location</DialogTitle>
                    <DialogDescription>
                        Used to fill in your delivery details.
                    </DialogDescription>
                    <button
                        type="button"
                        onClick={detect}
                        disabled={detecting}
                        className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line text-sm font-semibold disabled:opacity-50"
                    >
                        <LocateFixed aria-hidden="true" className="h-4 w-4" />
                        {detecting ? 'Finding you…' : 'Use my current location'}
                    </button>
                    {error && (
                        <p role="alert" className="text-sm text-danger">
                            {error}
                        </p>
                    )}
                    <form onSubmit={submit} className="space-y-3">
                        <label className="block text-sm font-medium">
                            Town or area
                            <input
                                required
                                value={form.data.shipping_city}
                                onChange={(event) =>
                                    form.setData(
                                        'shipping_city',
                                        event.target.value,
                                    )
                                }
                                placeholder="e.g. Kampala, Jinja, Mbarara"
                                className="mt-1 block h-11 w-full rounded-lg border border-line px-3 text-base"
                            />
                        </label>
                        <button
                            disabled={form.processing}
                            className="min-h-11 w-full rounded-lg bg-brand text-sm font-semibold text-white disabled:opacity-50"
                        >
                            Save location
                        </button>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
