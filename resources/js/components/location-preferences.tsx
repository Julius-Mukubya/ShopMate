import { MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    areaLabel,
    enableLocation,
    forgetLocation,
    locationStatus,
    locationSupported,
    writePreference,
    type DeviceStatus,
} from '@/lib/device-location';

/**
 * Where a person reviews and changes what Aire knows about their area. It
 * shows the area only, never coordinates, and "Stop sharing" deletes what was
 * saved. Separate from delivery addresses: this is where the device was, not
 * where an order goes.
 */
export default function LocationPreferences() {
    const [status, setStatus] = useState<DeviceStatus | null>(null);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<string | null>(null);

    useEffect(() => {
        locationStatus()
            .then(setStatus)
            .catch(() => setStatus(null));
    }, []);

    const share = async () => {
        setBusy(true);
        setNote(null);
        const outcome = await enableLocation();

        if (outcome === 'denied') {
            setNote(
                'Your browser is blocking location for this site. Allow it in the browser’s site settings, then try again.',
            );
        } else if (outcome === 'unavailable') {
            setNote('Your location could not be read right now.');
        }

        setStatus(await locationStatus().catch(() => null));
        setBusy(false);
    };

    const stop = async () => {
        setBusy(true);
        await forgetLocation().catch(() => null);
        writePreference('dismissed');
        setStatus(await locationStatus().catch(() => null));
        setNote('Your saved location was deleted.');
        setBusy(false);
    };

    if (!locationSupported()) {
        return null;
    }

    const label = areaLabel(status?.area ?? null);

    return (
        <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-5 text-brand" aria-hidden />
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold">Your area</h2>
                    <p className="mt-1 text-xs text-muted-ink">
                        Aire can use your device’s location once, to learn which
                        area you shop from. It is not tracked in the background,
                        it is never shown to other people, and exact coordinates
                        are deleted after a short time. This does not change
                        where your orders are delivered.
                    </p>
                    <p className="mt-2 text-sm">
                        {status?.shared
                            ? label !== ''
                                ? `Saved area: ${label}.`
                                : 'Your location is saved, but the area could not be named.'
                            : 'No location is saved.'}
                    </p>
                    {note && <p className="mt-1 text-xs text-ink">{note}</p>}
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={share} disabled={busy}>
                    {status?.shared ? 'Update my area' : 'Enable location'}
                </Button>
                {status?.shared && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={stop}
                        disabled={busy}
                    >
                        Stop sharing and delete
                    </Button>
                )}
            </div>
        </section>
    );
}
