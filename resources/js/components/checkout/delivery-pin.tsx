import { LocateFixed, PenLine } from 'lucide-react';
import { useState } from 'react';
import { readPosition } from '@/lib/device-location';

export type DeliveryPinValue = {
    source: '' | 'gps' | 'manual';
    latitude: string;
    longitude: string;
    accuracy: string;
    confirmed: boolean;
    note: string;
};

export const EMPTY_PIN: DeliveryPinValue = {
    source: '',
    latitude: '',
    longitude: '',
    accuracy: '',
    confirmed: false,
    note: '',
};

type Problem = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

const MESSAGES: Record<Problem, string> = {
    denied: 'Your browser is blocking location for this site. You can allow it in the browser’s site settings, or describe the place instead.',
    unavailable:
        'Your location could not be read. Check that location is on for this device, or describe the place instead.',
    timeout:
        'Finding your location took too long. Try again, or describe the place instead.',
    unsupported:
        'This browser cannot share a location. Describe the place instead.',
};

/**
 * Where this order goes, confirmed for this order only. Two ways: use the
 * position this device reports right now (and say it is the right place), or
 * describe the place in words. It is never taken from the saved address or
 * from where the device was earlier, and never assumed: a customer may be
 * ordering from one place for delivery to another.
 */
export default function DeliveryPin({
    value,
    onChange,
}: {
    value: DeliveryPinValue;
    onChange: (next: DeliveryPinValue) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<Problem | null>(null);

    const locate = async () => {
        setBusy(true);
        setProblem(null);

        try {
            const fix = await readPosition({ fresh: true });
            // Tapping "use my current location" is the customer's approval: nothing else has to be ticked or typed.
            onChange({
                ...EMPTY_PIN,
                source: 'gps',
                latitude: String(fix.latitude),
                longitude: String(fix.longitude),
                accuracy: fix.accuracy === null ? '' : String(fix.accuracy),
                confirmed: true,
                note: value.note,
            });
        } catch (e) {
            const code = e instanceof Error ? e.message : 'unavailable';
            setProblem(
                code === 'denied' ||
                    code === 'timeout' ||
                    code === 'unsupported'
                    ? code
                    : 'unavailable',
            );
        } finally {
            setBusy(false);
        }
    };

    const choose = (source: 'gps' | 'manual' | '') => {
        setProblem(null);
        onChange({ ...EMPTY_PIN, source, note: value.note });
    };

    return (
        <fieldset className="mt-4 rounded-xl border border-line bg-white p-3">
            <legend className="px-1 text-sm font-medium">
                Where should this order be delivered?
            </legend>
            <p className="text-xs text-muted-ink">
                Use your current location, or describe the place. Either one is
                enough. It is read fresh each time and applies to this order
                only, and the supplier can share it with the rider.
            </p>

            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <button
                    type="button"
                    onClick={locate}
                    disabled={busy}
                    aria-pressed={value.source === 'gps'}
                    className={`flex min-h-12 items-center gap-2 rounded-lg border px-3 text-left text-sm font-semibold disabled:opacity-60 ${value.source === 'gps' ? 'border-brand bg-brand-light' : 'border-line'}`}
                >
                    <LocateFixed className="size-5 shrink-0" aria-hidden />
                    {busy
                        ? 'Finding your location…'
                        : 'Use my current location'}
                </button>
                <button
                    type="button"
                    onClick={() => choose('manual')}
                    aria-pressed={value.source === 'manual'}
                    className={`flex min-h-12 items-center gap-2 rounded-lg border px-3 text-left text-sm font-semibold ${value.source === 'manual' ? 'border-brand bg-brand-light' : 'border-line'}`}
                >
                    <PenLine className="size-5 shrink-0" aria-hidden />
                    Enter location manually
                </button>
            </div>

            {problem && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                    {MESSAGES[problem]}
                </p>
            )}

            {value.source === 'gps' && (
                <div
                    className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"
                    data-testid="captured-location"
                >
                    <p className="font-medium">
                        Location found. It will be used for delivery.
                    </p>
                    <p className="mt-0.5 text-xs text-muted-ink">
                        {Number(value.latitude).toFixed(5)},{' '}
                        {Number(value.longitude).toFixed(5)}
                        {value.accuracy !== ''
                            ? ` · accurate to about ${value.accuracy} m`
                            : ''}
                    </p>
                </div>
            )}

            {value.source !== '' && (
                <div className="mt-3">
                    <label
                        htmlFor="delivery_note"
                        className="mb-1 block text-xs font-medium"
                    >
                        {value.source === 'manual'
                            ? 'Describe where to deliver (street, landmark, nearby building)'
                            : 'Nearby landmark'}
                    </label>
                    {value.source === 'gps' ? (
                        <input
                            id="delivery_note"
                            type="text"
                            maxLength={1000}
                            value={value.note}
                            placeholder="e.g. opposite the Shell petrol station"
                            onChange={(e) =>
                                onChange({ ...value, note: e.target.value })
                            }
                            className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                        />
                    ) : (
                        <textarea
                            id="delivery_note"
                            rows={3}
                            maxLength={1000}
                            value={value.note}
                            onChange={(e) =>
                                onChange({ ...value, note: e.target.value })
                            }
                            className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                        />
                    )}
                </div>
            )}

            {value.source !== '' && (
                <button
                    type="button"
                    onClick={() => choose('')}
                    className="mt-2 min-h-9 px-1 text-xs text-muted-ink underline"
                >
                    Don’t add a delivery location
                </button>
            )}
        </fieldset>
    );
}
