import { Camera, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Pill } from '@/components/supplier/kit';

export type Angle = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

const info: Record<Angle, { label: string; tip: string }> = {
    front: {
        label: 'Front',
        tip: 'The main photo shoppers see first. Show the whole product, facing the camera.',
    },
    back: {
        label: 'Back',
        tip: 'Turn the product around. Show labels, ports or the back design.',
    },
    left: {
        label: 'Left side',
        tip: 'Stand on the product’s left and take the photo from the side.',
    },
    right: {
        label: 'Right side',
        tip: 'Stand on the product’s right and take the photo from the side.',
    },
    top: {
        label: 'Top',
        tip: 'Hold the camera above the product, looking straight down.',
    },
    bottom: {
        label: 'Bottom',
        tip: 'Tip the product or lift it to show the underside, such as the base or sole.',
    },
};

/** Which angles matter most for a kind of product. The rest stay available. */
export function anglesFor(category: string): { main: Angle[]; more: Angle[] } {
    if (['fashion', 'baby-kids'].includes(category)) {
        return {
            main: ['front', 'back', 'left', 'right'],
            more: ['top', 'bottom'],
        };
    }

    if (['groceries', 'beauty-health', 'food'].includes(category)) {
        return {
            main: ['front', 'back', 'top'],
            more: ['left', 'right', 'bottom'],
        };
    }

    return {
        main: ['front', 'back', 'left', 'right', 'top', 'bottom'],
        more: [],
    };
}

/** A small diagram of where the camera goes. */
function AngleArt({ angle }: { angle: Angle }) {
    const topDown = !['top', 'bottom'].includes(angle);
    const cam = {
        front: [60, 92],
        back: [60, 18],
        left: [14, 60],
        right: [106, 60],
    }[angle as 'front'] ?? [60, 18];

    return (
        <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={`Camera position for the ${info[angle].label.toLowerCase()} photo`}
            className="h-full w-full"
        >
            <rect width="120" height="120" rx="14" fill="#eff6ff" />
            {topDown ? (
                <>
                    <rect
                        x="38"
                        y="38"
                        width="44"
                        height="44"
                        rx="6"
                        fill="#bfdbfe"
                        stroke="#2563eb"
                        strokeWidth="2"
                    />
                    <text
                        x="60"
                        y="64"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="#1d4ed8"
                    >
                        FRONT
                    </text>
                    <g transform={`translate(${cam[0]} ${cam[1]})`}>
                        <rect
                            x="-11"
                            y="-8"
                            width="22"
                            height="16"
                            rx="4"
                            fill="#0b1f4d"
                        />
                        <circle r="4.5" fill="#ffffff" />
                    </g>
                    <text
                        x="60"
                        y="114"
                        textAnchor="middle"
                        fontSize="8"
                        fill="#64748b"
                    >
                        Seen from above
                    </text>
                </>
            ) : (
                <>
                    <rect
                        x="34"
                        y="48"
                        width="52"
                        height="30"
                        rx="4"
                        fill="#bfdbfe"
                        stroke="#2563eb"
                        strokeWidth="2"
                    />
                    <g
                        transform={`translate(60 ${angle === 'top' ? 18 : 100})`}
                    >
                        <rect
                            x="-11"
                            y="-8"
                            width="22"
                            height="16"
                            rx="4"
                            fill="#0b1f4d"
                        />
                        <circle r="4.5" fill="#ffffff" />
                    </g>
                    <path
                        d={angle === 'top' ? 'M60 30 V44' : 'M60 90 V82'}
                        stroke="#0ea5e9"
                        strokeWidth="2"
                    />
                    <text
                        x="60"
                        y="114"
                        textAnchor="middle"
                        fontSize="8"
                        fill="#64748b"
                    >
                        Seen from the side
                    </text>
                </>
            )}
        </svg>
    );
}

export type Slots = Partial<Record<Angle | `detail${number}`, File | null>>;

function useUrl(file: File | null | undefined) {
    const [url, setUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!file) {
            setUrl(null);

            return;
        }

        const next = URL.createObjectURL(file);

        setUrl(next);

        return () => URL.revokeObjectURL(next);
    }, [file]);

    return url;
}

function Slot({
    id,
    label,
    tip,
    art,
    file,
    cover,
    canAdd,
    onChange,
    onCover,
}: {
    id: string;
    label: string;
    tip: string;
    art?: Angle;
    file: File | null | undefined;
    cover: boolean;
    canAdd: boolean;
    onChange: (file: File | null) => void;
    onCover: () => void;
}) {
    const url = useUrl(file);
    const pick = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);
    const take = (list: FileList | null) => {
        const next = list?.[0];

        if (next) {
            onChange(next);
        }
    };

    return (
        <li
            className={`flex flex-col overflow-hidden rounded-2xl border bg-white ${cover && file ? 'border-brand ring-1 ring-brand' : 'border-line'}`}
        >
            <div className="relative aspect-square bg-page">
                {url ? (
                    <img
                        src={url}
                        alt={`${label} photo preview`}
                        className="h-full w-full object-cover"
                    />
                ) : art ? (
                    <AngleArt angle={art} />
                ) : (
                    <div className="flex h-full items-center justify-center text-slate-400">
                        <ImagePlus aria-hidden="true" className="h-8 w-8" />
                    </div>
                )}
                {cover && file && (
                    <span className="absolute top-2 left-2">
                        <Pill tone="blue">Cover photo</Pill>
                    </span>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-3">
                <p className="text-sm font-semibold">{label}</p>
                <p className="text-xs leading-snug text-muted-ink">{tip}</p>
                <input
                    ref={pick}
                    id={`${id}-file`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                        take(event.target.files);
                        event.target.value = '';
                    }}
                />
                <input
                    ref={camera}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    aria-label={`Take the ${label} photo with the camera`}
                    onChange={(event) => {
                        take(event.target.files);
                        event.target.value = '';
                    }}
                />
                {file ? (
                    <div className="mt-auto space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                            <button
                                type="button"
                                onClick={() => pick.current?.click()}
                                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-semibold hover:bg-page"
                            >
                                <RefreshCw
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                                Replace
                            </button>
                            <button
                                type="button"
                                onClick={() => onChange(null)}
                                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                                <Trash2
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                                Remove
                            </button>
                        </div>
                        <label className="flex min-h-9 items-center gap-2 text-xs">
                            <input
                                type="radio"
                                name="cover-slot"
                                checked={cover}
                                onChange={onCover}
                                className="h-4 w-4"
                            />
                            Use as cover photo
                        </label>
                    </div>
                ) : (
                    <div className="mt-auto grid grid-cols-2 gap-1.5">
                        <button
                            type="button"
                            disabled={!canAdd}
                            onClick={() => pick.current?.click()}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-40"
                        >
                            <ImagePlus
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                            />
                            Upload
                        </button>
                        <button
                            type="button"
                            disabled={!canAdd}
                            onClick={() => camera.current?.click()}
                            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-semibold hover:bg-page disabled:opacity-40"
                        >
                            <Camera
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                            />
                            Camera
                        </button>
                    </div>
                )}
            </div>
        </li>
    );
}

/** Guided photo slots. The photos are sent in order, with the cover first. */
export default function PhotoSlots({
    category,
    slots,
    setSlots,
    cover,
    setCover,
    room,
    maxMegabytes,
    existingCount,
}: {
    category: string;
    slots: Slots;
    setSlots: (next: Slots) => void;
    cover: string;
    setCover: (key: string) => void;
    /** How many photos can still be added in total. */
    room: number;
    maxMegabytes: number;
    existingCount: number;
}) {
    const [showMore, setShowMore] = useState(false);
    const { main, more } = anglesFor(category);
    const used = Object.values(slots).filter(Boolean).length;
    const canAdd = used < room;
    const set = (key: string, file: File | null) => {
        if (file && file.size > maxMegabytes * 1024 * 1024) {
            window.alert(
                `That photo is larger than ${maxMegabytes} MB. Please choose a smaller one.`,
            );

            return;
        }

        setSlots({ ...slots, [key]: file });

        if (
            file &&
            !Object.values(slots).some(Boolean) &&
            existingCount === 0
        ) {
            setCover(key);
        }

        if (!file && cover === key) {
            setCover('front');
        }
    };
    const detailKeys = [1, 2, 3].map((n) => `detail${n}` as const);

    return (
        <div className="space-y-4">
            <p className="text-sm text-muted-ink">
                Good photos sell. Take about five or six, one for each angle
                below. The front photo is the cover by default, and you can
                choose another. No angle is compulsory: add the ones that suit
                your product.
            </p>
            <p className="text-sm font-medium">
                {used} of {room} photos added{' '}
                <span className="font-normal text-muted-ink">
                    · up to {maxMegabytes} MB each
                </span>
            </p>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {main.map((angle) => (
                    <Slot
                        key={angle}
                        id={angle}
                        label={
                            angle === 'front'
                                ? 'Front (cover)'
                                : info[angle].label
                        }
                        tip={info[angle].tip}
                        art={angle}
                        file={slots[angle]}
                        cover={cover === angle}
                        canAdd={canAdd}
                        onChange={(file) => set(angle, file)}
                        onCover={() => setCover(angle)}
                    />
                ))}
            </ul>
            {more.length > 0 && (
                <>
                    <button
                        type="button"
                        onClick={() => setShowMore((value) => !value)}
                        className="min-h-11 text-sm font-semibold text-brand"
                    >
                        {showMore ? 'Hide other angles' : 'Add other angles'}
                    </button>
                    {showMore && (
                        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                            {more.map((angle) => (
                                <Slot
                                    key={angle}
                                    id={angle}
                                    label={info[angle].label}
                                    tip={info[angle].tip}
                                    art={angle}
                                    file={slots[angle]}
                                    cover={cover === angle}
                                    canAdd={canAdd}
                                    onChange={(file) => set(angle, file)}
                                    onCover={() => setCover(angle)}
                                />
                            ))}
                        </ul>
                    )}
                </>
            )}
            <div>
                <p className="mb-2 text-sm font-semibold">
                    Detail photos{' '}
                    <span className="font-normal text-muted-ink">
                        (optional)
                    </span>
                </p>
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {detailKeys.map((key, index) => (
                        <Slot
                            key={key}
                            id={key}
                            label={`Close-up ${index + 1}`}
                            tip="A close look at a feature, texture, label or flaw so buyers know what to expect."
                            file={slots[key]}
                            cover={cover === key}
                            canAdd={canAdd}
                            onChange={(file) => set(key, file)}
                            onCover={() => setCover(key)}
                        />
                    ))}
                </ul>
            </div>
        </div>
    );
}

/** The files in the order they are sent: the cover first. */
export function orderedFiles(slots: Slots, cover: string): File[] {
    const keys = Object.keys(slots).filter((key) => slots[key as keyof Slots]);

    return keys
        .sort((a, b) => (a === cover ? -1 : b === cover ? 1 : 0))
        .map((key) => slots[key as keyof Slots] as File);
}
