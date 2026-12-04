import {
    Copy,
    ExternalLink,
    MapPin,
    MessageCircle,
    Navigation,
    Search,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { CopyButton, outlineButton } from '@/components/supplier/kit';
import type { SamplePlace } from '@/data/supplier/business';

/**
 * An illustration of where a pin sits. It is not a real map: no map tiles are
 * loaded, so it works offline and sends nothing to a map company. The buttons
 * next to it open the real map.
 */
function PinIllustration() {
    return (
        <svg
            viewBox="0 0 320 170"
            role="img"
            aria-label="Illustration of the delivery pin on a street map"
            className="h-full w-full"
            preserveAspectRatio="xMidYMid slice"
        >
            <rect width="320" height="170" fill="#e8f0fb" />
            <g fill="#d3e4f7">
                <rect x="14" y="14" width="86" height="52" rx="6" />
                <rect x="14" y="108" width="62" height="48" rx="6" />
                <rect x="124" y="14" width="64" height="34" rx="6" />
                <rect x="214" y="14" width="92" height="52" rx="6" />
                <rect x="214" y="104" width="92" height="52" rx="6" />
                <rect x="104" y="108" width="84" height="48" rx="6" />
            </g>
            <g
                stroke="#ffffff"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
            >
                <path d="M0 84 H320" />
                <path d="M110 0 V170" />
                <path d="M200 0 V170" />
                <path d="M0 150 C80 120 120 160 320 130" strokeWidth="6" />
            </g>
            <path
                d="M0 84 H320"
                stroke="#f6c958"
                strokeWidth="2.5"
                strokeDasharray="10 8"
                fill="none"
            />
            <ellipse
                cx="160"
                cy="98"
                rx="9"
                ry="3.5"
                fill="#0b1f4d"
                opacity=".18"
            />
            <path
                d="M160 96 C148 80 144 72 144 64 a16 16 0 1 1 32 0 c0 8 -4 16 -16 32 z"
                fill="#2563eb"
                stroke="#ffffff"
                strokeWidth="2.5"
            />
            <circle cx="160" cy="64" r="6" fill="#ffffff" />
        </svg>
    );
}

export function LocationCard({
    place,
    orderNumber,
    recipientFirstName,
    phone,
    instructions,
}: {
    place: SamplePlace;
    orderNumber: string;
    recipientFirstName: string;
    phone: string;
    instructions: string;
}) {
    const [withPhone, setWithPhone] = useState(false);
    const address = `${place.street}, ${place.area}, ${place.district}`;
    const pin = place.pin;
    const mapLink = pin
        ? `https://www.google.com/maps?q=${pin.lat},${pin.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.area}, ${place.district}, Uganda`)}`;
    const directions = pin
        ? `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`
        : '';
    // Only what a rider needs: where, the landmark, and how to ask. No prices.
    const shareText = [
        `Delivery for order ${orderNumber}`,
        `Deliver to: ${recipientFirstName}`,
        `Address: ${address}`,
        `Landmark: ${place.landmark}`,
        pin
            ? `Map pin: ${mapLink}`
            : 'No exact pin was shared. Please call to confirm the spot.',
        instructions ? `Note: ${instructions}` : '',
        withPhone ? `Phone: ${phone}` : '',
    ]
        .filter(Boolean)
        .join('\n');
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

    return (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-3 text-sm">
                <div>
                    <p className="text-xs font-semibold tracking-wide text-muted-ink uppercase">
                        Delivery address
                    </p>
                    <p className="mt-1 font-semibold">{place.street}</p>
                    <p>
                        {place.area}, {place.district}
                    </p>
                    <p className="mt-1 text-muted-ink">
                        Landmark: {place.landmark}
                    </p>
                </div>
                <div>
                    <p className="text-xs font-semibold tracking-wide text-muted-ink uppercase">
                        Delivery instructions
                    </p>
                    <p className="mt-1">{instructions}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                    <CopyButton
                        text={`${address}. ${place.landmark}${pin ? `. ${pin.lat}, ${pin.lng}` : ''}`}
                        label="Copy address"
                    />
                </div>
            </div>

            <div className="min-w-0 space-y-3">
                {pin ? (
                    <>
                        <div className="relative h-40 overflow-hidden rounded-xl border border-line sm:h-44">
                            <PinIllustration />
                            <span className="absolute bottom-2 left-2 rounded-md bg-white/90 px-2 py-1 text-[11px] font-medium text-slate-600 shadow-sm">
                                Illustration · pin {pin.lat.toFixed(4)},{' '}
                                {pin.lng.toFixed(4)}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <a
                                href={mapLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={outlineButton}
                            >
                                <ExternalLink
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                View on map
                            </a>
                            <a
                                href={directions}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={outlineButton}
                            >
                                <Navigation
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Directions
                            </a>
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(
                                            mapLink,
                                        );
                                        toast.success('Map link copied');
                                    } catch {
                                        toast.error('Could not copy the link.');
                                    }
                                }}
                                className={outlineButton}
                            >
                                <Copy aria-hidden="true" className="h-4 w-4" />
                                Copy location
                            </button>
                            <a
                                href={whatsapp}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#128c4a] px-3 text-sm font-semibold text-white hover:bg-[#0f7a40]"
                            >
                                <MessageCircle
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Share on WhatsApp
                            </a>
                        </div>
                    </>
                ) : (
                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                        <p className="flex items-center gap-2 font-semibold">
                            <MapPin aria-hidden="true" className="h-4 w-4" />
                            Precise location not available
                        </p>
                        <p className="mt-1">
                            The customer did not share an exact map pin, so we
                            cannot show one. Call the customer to confirm the
                            spot before the rider leaves.
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <a
                                href={mapLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={outlineButton}
                            >
                                <Search
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Search the area
                            </a>
                            <a
                                href={whatsapp}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#128c4a] px-3 text-sm font-semibold text-white hover:bg-[#0f7a40]"
                            >
                                <MessageCircle
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Share details
                            </a>
                        </div>
                    </div>
                )}
                <label className="flex min-h-11 items-center gap-2 text-xs text-muted-ink">
                    <input
                        type="checkbox"
                        checked={withPhone}
                        onChange={(event) => setWithPhone(event.target.checked)}
                        className="h-4 w-4"
                    />
                    Include the customer’s phone number when sharing
                </label>
            </div>
        </div>
    );
}
