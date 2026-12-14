import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { readPosition } from '@/lib/device-location';

export type DeliveryPinValue = {
    source: string;
    latitude: string;
    longitude: string;
    accuracy: string;
    district: string;
};

const EMPTY: DeliveryPinValue = {
    source: '',
    latitude: '',
    longitude: '',
    accuracy: '',
    district: '',
};

/**
 * Where this order is going, confirmed for this order only. It is never taken
 * from the saved address or from where the device was earlier: the customer
 * either shares their position now, types a district, or gives nothing. There
 * is no map, so the position cannot be dragged; the district choice is the
 * alternative when the position is wrong or unavailable.
 */
export default function DeliveryPin({
    value,
    onChange,
}: {
    value: DeliveryPinValue;
    onChange: (next: DeliveryPinValue) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const [typing, setTyping] = useState(value.source === 'manual');

    const useDevice = async () => {
        setBusy(true);
        setNote(null);

        try {
            const fix = await readPosition();
            setTyping(false);
            onChange({
                source: 'gps',
                latitude: String(fix.latitude),
                longitude: String(fix.longitude),
                accuracy: fix.accuracy === null ? '' : String(fix.accuracy),
                district: '',
            });
        } catch (e) {
            setNote(
                e instanceof Error && e.message === 'denied'
                    ? 'Location is blocked in your browser. Type a district instead.'
                    : 'Your location could not be read. Type a district instead.',
            );
            setTyping(true);
        } finally {
            setBusy(false);
        }
    };

    const clear = () => {
        setTyping(false);
        setNote(null);
        onChange(EMPTY);
    };

    return (
        <div className="mt-4 rounded-xl border border-line bg-white p-3">
            <p className="text-sm font-medium">Pin this delivery (optional)</p>
            <p className="mt-0.5 text-xs text-muted-ink">
                Helps the rider find you. It applies to this order only and does
                not change your saved addresses.
            </p>

            {value.source === 'gps' ? (
                <p className="mt-2 text-sm text-ink">
                    Your current position will be used for this order
                    {value.accuracy !== ''
                        ? ` (accurate to about ${value.accuracy} m)`
                        : ''}
                    .
                </p>
            ) : null}

            <div className="mt-2 flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={useDevice}
                    disabled={busy}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line px-3 text-xs font-semibold disabled:opacity-60"
                >
                    <LocateFixed className="size-4" aria-hidden />
                    {busy
                        ? 'Locating…'
                        : value.source === 'gps'
                          ? 'Use my position again'
                          : 'Use my current position'}
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setTyping(true);
                        onChange(EMPTY);
                    }}
                    className="min-h-9 rounded-md border border-line px-3 text-xs font-semibold"
                >
                    Choose a district
                </button>
                {value.source !== '' && (
                    <button
                        type="button"
                        onClick={clear}
                        className="min-h-9 px-2 text-xs text-muted-ink underline"
                    >
                        Don’t pin
                    </button>
                )}
            </div>

            {typing && (
                <div className="mt-2">
                    <label
                        htmlFor="delivery_district"
                        className="mb-1 block text-xs font-medium"
                    >
                        District where this order should be delivered
                    </label>
                    <input
                        id="delivery_district"
                        value={value.district}
                        maxLength={100}
                        onChange={(e) =>
                            onChange({
                                ...EMPTY,
                                source: e.target.value === '' ? '' : 'manual',
                                district: e.target.value,
                            })
                        }
                        className="h-10 w-full rounded-lg border border-line px-3 text-sm"
                    />
                </div>
            )}

            {note && <p className="mt-2 text-xs text-red-600">{note}</p>}
        </div>
    );
}
