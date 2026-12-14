import { Copy, MapPin, MessageCircle, Navigation, Share2 } from 'lucide-react';
import { useState } from 'react';

export type Destination = {
    kind: 'gps' | 'manual';
    latitude: number | null;
    longitude: number | null;
    accuracyM: number | null;
    note: string | null;
    district: string | null;
    confirmedAt: string | null;
    mapUrl: string | null;
    whatsappUrl: string;
    text: string;
};

const button =
    'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-semibold hover:bg-slate-50';

/**
 * Where one order is to be delivered, for the customer and for the supplier
 * fulfilling it. A pinned position opens in a maps app and is shared as a
 * standard map link; typed directions are shared exactly as the customer wrote
 * them. Nothing here is guessed: a typed address never becomes coordinates.
 */
export default function DeliveryDestination({
    destination,
    compact = false,
}: {
    destination: Destination;
    compact?: boolean;
}) {
    const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
    const canShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function';
    const link = destination.mapUrl ?? destination.text;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(
                destination.mapUrl ?? destination.text,
            );
            setCopied('ok');
        } catch {
            setCopied('failed');
        }
    };

    const share = async () => {
        try {
            await navigator.share({
                title: 'Delivery location',
                text: destination.text,
            });
        } catch {
            // The person closed the share sheet; nothing to do.
        }
    };

    return (
        <div
            className={
                compact
                    ? 'mt-1 text-sm'
                    : 'mt-2 rounded-lg border border-line bg-slate-50 p-3 text-sm'
            }
        >
            <p className="flex items-start gap-1.5 font-medium">
                <MapPin
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden
                />
                {destination.kind === 'gps'
                    ? 'Pinned by the customer'
                    : 'Directions from the customer'}
            </p>
            {destination.kind === 'gps' && destination.latitude !== null && (
                <p
                    className="mt-1 text-xs text-muted-ink"
                    data-testid="destination-coordinates"
                >
                    {destination.latitude.toFixed(5)},{' '}
                    {destination.longitude?.toFixed(5)}
                    {destination.accuracyM !== null
                        ? ` · accurate to about ${destination.accuracyM} m`
                        : ''}
                </p>
            )}
            {destination.note && (
                <p
                    className="mt-1 break-words whitespace-pre-line"
                    data-testid="destination-note"
                >
                    {destination.note}
                </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
                {destination.mapUrl && (
                    <a
                        href={destination.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={button}
                    >
                        <Navigation className="size-4" aria-hidden /> Open in
                        maps
                    </a>
                )}
                <a
                    href={destination.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={button}
                >
                    <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </a>
                {canShare && (
                    <button type="button" onClick={share} className={button}>
                        <Share2 className="size-4" aria-hidden /> Share
                    </button>
                )}
                <button
                    type="button"
                    onClick={copy}
                    className={button}
                    aria-label={
                        destination.mapUrl ? 'Copy map link' : 'Copy directions'
                    }
                >
                    <Copy className="size-4" aria-hidden />
                    {copied === 'ok'
                        ? 'Copied'
                        : destination.mapUrl
                          ? 'Copy link'
                          : 'Copy'}
                </button>
            </div>
            {copied === 'failed' && (
                <p
                    className="mt-1 text-xs break-all text-muted-ink"
                    data-testid="destination-fallback"
                >
                    Copy this: {link}
                </p>
            )}
        </div>
    );
}
