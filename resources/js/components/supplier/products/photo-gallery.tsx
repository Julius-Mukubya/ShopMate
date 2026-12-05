import {
    ArrowLeft,
    ArrowRight,
    Camera,
    ImagePlus,
    Star,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { outlineButton } from '@/components/supplier/kit';

export type GalleryItem = {
    key: string;
    /** The saved photo's id, or null for one not uploaded yet. */
    id: number | null;
    file: File | null;
    url: string;
};

/** One gallery for all of a product's photos: add, take, reorder, choose the cover. */
export default function PhotoGallery({
    items,
    setItems,
    cover,
    setCover,
    max,
    maxMegabytes,
}: {
    items: GalleryItem[];
    setItems: (items: GalleryItem[]) => void;
    cover: string | null;
    setCover: (key: string | null) => void;
    max: number;
    maxMegabytes: number;
}) {
    const files = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const latest = useRef(items);

    useEffect(() => {
        latest.current = items;
    }, [items]);

    // Previews made here are released when the form closes.
    useEffect(
        () => () => {
            latest.current.forEach((item) => {
                if (item.file) {
                    URL.revokeObjectURL(item.url);
                }
            });
        },
        [],
    );

    const add = (list: FileList | null) => {
        if (!list) {
            return;
        }

        const accepted: GalleryItem[] = [];
        let skipped = 0;

        for (const file of Array.from(list)) {
            const fits = items.length + accepted.length < max;
            const ok =
                /^image\/(jpeg|png|webp)$/.test(file.type) &&
                file.size <= maxMegabytes * 1024 * 1024;

            if (fits && ok) {
                accepted.push({
                    key: `new-${crypto.randomUUID()}`,
                    id: null,
                    file,
                    url: URL.createObjectURL(file),
                });
            } else {
                skipped++;
            }
        }

        setNotice(
            skipped > 0
                ? `${skipped} ${skipped === 1 ? 'photo was' : 'photos were'} left out: use JPG, PNG or WebP under ${maxMegabytes} MB, and at most ${max} photos.`
                : null,
        );

        if (accepted.length > 0) {
            setItems([...items, ...accepted]);

            if (cover === null) {
                setCover(accepted[0].key);
            }
        }
    };

    const remove = (key: string) => {
        const item = items.find((entry) => entry.key === key);

        if (item?.file) {
            URL.revokeObjectURL(item.url);
        }

        const rest = items.filter((entry) => entry.key !== key);
        setItems(rest);

        if (cover === key) {
            setCover(rest[0]?.key ?? null);
        }
    };

    const move = (from: number, to: number) => {
        if (to < 0 || to >= items.length || from === to) {
            return;
        }

        const next = [...items];
        next.splice(to, 0, next.splice(from, 1)[0]);
        setItems(next);
    };

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => files.current?.click()}
                    disabled={items.length >= max}
                    className={outlineButton}
                >
                    <ImagePlus aria-hidden="true" className="h-4 w-4" />
                    Add photos
                </button>
                <button
                    type="button"
                    onClick={() => camera.current?.click()}
                    disabled={items.length >= max}
                    className={outlineButton}
                >
                    <Camera aria-hidden="true" className="h-4 w-4" />
                    Take a photo
                </button>
                <span className="text-xs text-muted-ink">
                    {items.length} of {max}
                </span>
                <input
                    ref={files}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                    onChange={(event) => {
                        add(event.target.files);
                        event.target.value = '';
                    }}
                />
                <input
                    ref={camera}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    hidden
                    onChange={(event) => {
                        add(event.target.files);
                        event.target.value = '';
                    }}
                />
            </div>

            {notice && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                    {notice}
                </p>
            )}

            {items.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted-ink">
                    No photos yet. Clear photos of the product help it sell.
                </p>
            ) : (
                <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {items.map((item, index) => (
                        <li
                            key={item.key}
                            draggable
                            onDragStart={() => setDragging(item.key)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={() => {
                                const from = items.findIndex(
                                    (entry) => entry.key === dragging,
                                );

                                if (from >= 0) {
                                    move(from, index);
                                }

                                setDragging(null);
                            }}
                            className={`relative overflow-hidden rounded-lg border bg-white ${cover === item.key ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}
                        >
                            <img
                                src={item.url}
                                alt={`Product photo ${index + 1}`}
                                className="aspect-square w-full object-cover"
                            />
                            {cover === item.key && (
                                <span className="absolute top-1 left-1 rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    Cover
                                </span>
                            )}
                            <button
                                type="button"
                                aria-label="Remove photo"
                                onClick={() => remove(item.key)}
                                className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-red-600 shadow"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                            <div className="flex items-center justify-between px-1 py-1">
                                <button
                                    type="button"
                                    aria-label="Move earlier"
                                    disabled={index === 0}
                                    onClick={() => move(index, index - 1)}
                                    className="flex h-8 w-8 items-center justify-center rounded disabled:opacity-30"
                                >
                                    <ArrowLeft
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Use as cover photo"
                                    aria-pressed={cover === item.key}
                                    onClick={() => setCover(item.key)}
                                    className={`flex h-8 w-8 items-center justify-center rounded ${cover === item.key ? 'text-brand' : 'text-slate-400'}`}
                                >
                                    <Star
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                        fill={
                                            cover === item.key
                                                ? 'currentColor'
                                                : 'none'
                                        }
                                    />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Move later"
                                    disabled={index === items.length - 1}
                                    onClick={() => move(index, index + 1)}
                                    className="flex h-8 w-8 items-center justify-center rounded disabled:opacity-30"
                                >
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-2 text-xs text-muted-ink">
                The star marks the cover photo shoppers see first. Drag photos,
                or use the arrows, to change their order.
            </p>
        </div>
    );
}
