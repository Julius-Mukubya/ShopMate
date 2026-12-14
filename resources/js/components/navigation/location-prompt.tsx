import { usePage } from '@inertiajs/react';
import { MapPin, X } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import {
    enableLocation,
    locationSupported,
    onPreference,
    readPreference,
    writePreference,
} from '@/lib/device-location';

/**
 * A quiet, dismissible offer under the header. It never opens the browser's
 * permission dialog by itself: only the "Enable location" button does. "Not
 * now" is remembered for a month, and the choice can be changed later in
 * Settings > Location. Browsing is never blocked.
 */
export default function LocationPrompt() {
    const preference = useSyncExternalStore(
        onPreference,
        readPreference,
        () => 'granted' as const,
    );
    const { user } = usePage<{ auth: { user: { role?: string } | null } }>()
        .props.auth;
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<string | null>(null);

    // Only shoppers are asked: sellers, brokers and staff are using Aire for work.
    if (
        preference !== 'unset' ||
        !locationSupported() ||
        (user?.role && user.role !== 'customer')
    ) {
        return null;
    }

    const enable = async () => {
        setBusy(true);
        const outcome = await enableLocation();
        setBusy(false);

        if (outcome === 'unavailable') {
            setNote('Your location could not be read right now.');
        }
    };

    return (
        <div
            className="border-b border-line bg-brand-light"
            role="region"
            aria-label="Location"
        >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-3.5 py-2">
                <MapPin className="size-5 shrink-0 text-brand" aria-hidden />
                <p className="min-w-0 flex-1 text-xs leading-snug text-ink sm:text-sm">
                    {note ??
                        'Allow Aire to identify your area so we can provide relevant shopping information and improve our marketplace.'}
                </p>
                <button
                    type="button"
                    onClick={enable}
                    disabled={busy}
                    className="shrink-0 rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                    {busy ? 'Asking…' : 'Enable location'}
                </button>
                <button
                    type="button"
                    onClick={() => writePreference('dismissed')}
                    aria-label="Not now"
                    className="shrink-0 rounded-md p-1.5 text-muted-ink hover:bg-white/60"
                >
                    <X className="size-4" aria-hidden />
                </button>
            </div>
        </div>
    );
}
