import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { ProductImage } from '@/types/product-detail';

/**
 * The product photos: one 5:4 frame that swipes sideways, with small dots
 * under it when there is more than one photo. No thumbnails, counters or
 * overlays. Tapping a photo opens it larger. Photos are shown whole
 * (contained, never stretched or cropped); the frame is only a light backdrop.
 */
export default function ProductGallery({
    images,
    name,
}: {
    images: ProductImage[];
    name: string;
}) {
    const [active, setActive] = useState(0);
    const [open, setOpen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const track = useRef<HTMLDivElement>(null);
    const current = images[active];

    function select(index: number) {
        const next = (index + images.length) % images.length;
        setActive(next);
        setZoom(1);
        track.current?.scrollTo({
            left: next * track.current.clientWidth,
            behavior: 'smooth',
        });
    }

    if (!current) {
        return (
            <div className="mx-1 flex aspect-[5/4] items-center justify-center rounded-lg bg-page text-sm text-muted-ink md:mx-0">
                Photos coming soon
            </div>
        );
    }

    return (
        <div className="min-w-0">
            <div className="group relative mx-1 overflow-hidden rounded-lg bg-page md:mx-0">
                <div
                    ref={track}
                    className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
                    onScroll={(event) => {
                        const element = event.currentTarget;
                        setActive(
                            Math.round(
                                element.scrollLeft / element.clientWidth,
                            ),
                        );
                    }}
                >
                    {images.map((image, index) => (
                        <button
                            key={image.url}
                            type="button"
                            aria-label={`Enlarge photo ${index + 1} of ${images.length}, ${name}`}
                            onClick={() => {
                                setZoom(1);
                                setOpen(true);
                            }}
                            className="aspect-[5/4] w-full shrink-0 snap-center outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset"
                        >
                            <img
                                src={image.url}
                                alt={image.alt ?? `${name}, view ${index + 1}`}
                                width={1000}
                                height={800}
                                decoding="async"
                                loading={index === 0 ? 'eager' : 'lazy'}
                                fetchPriority={index === 0 ? 'high' : 'auto'}
                                className="h-full w-full object-contain mix-blend-multiply"
                            />
                        </button>
                    ))}
                </div>
                {images.length > 1 && (
                    <>
                        {/* Phones swipe; the arrows are for mouse users only. */}
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Previous photo"
                            onClick={() => select(active - 1)}
                            className="absolute top-1/2 left-2 hidden size-9 -translate-y-1/2 rounded-full bg-white/90 md:flex"
                        >
                            <ChevronLeft />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Next photo"
                            onClick={() => select(active + 1)}
                            className="absolute top-1/2 right-2 hidden size-9 -translate-y-1/2 rounded-full bg-white/90 md:flex"
                        >
                            <ChevronRight />
                        </Button>
                    </>
                )}
            </div>
            {images.length > 1 && (
                <div
                    className="flex items-center justify-center gap-[5px] py-1.5"
                    role="group"
                    aria-label="Photos"
                >
                    {images.map((image, index) => (
                        <button
                            key={image.url}
                            type="button"
                            aria-label={`Show photo ${index + 1}`}
                            aria-current={index === active}
                            onClick={() => select(index)}
                            // The touch area is larger than the 5px dot.
                            className="-m-2 flex size-6 items-center justify-center"
                        >
                            <span
                                className={cn(
                                    'size-[5px] rounded-full',
                                    index === active
                                        ? 'bg-brand'
                                        : 'bg-gray-300',
                                )}
                            />
                        </button>
                    ))}
                </div>
            )}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent
                    className="grid h-[90dvh] max-w-[calc(100%-1rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-2xl bg-white p-4 sm:max-w-5xl sm:p-6"
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowLeft') {
                            event.preventDefault();
                            select(active - 1);
                        }
                        if (event.key === 'ArrowRight') {
                            event.preventDefault();
                            select(active + 1);
                        }
                    }}
                >
                    <div className="pr-7">
                        <DialogTitle className="text-base">{name}</DialogTitle>
                        <DialogDescription className="mt-1 text-sm">
                            Photo {active + 1} of {images.length}.
                        </DialogDescription>
                    </div>
                    <div
                        className="min-h-0 overflow-auto rounded-xl bg-page"
                        tabIndex={0}
                        aria-label="Zoomed product image"
                    >
                        <img
                            src={current.url}
                            alt={current.alt ?? name}
                            className="object-contain mix-blend-multiply"
                            style={{
                                width: `${zoom * 100}%`,
                                height: `${zoom * 100}%`,
                                maxWidth: 'none',
                            }}
                        />
                    </div>
                    <div className="flex items-center justify-center gap-3">
                        <Button
                            variant="outline"
                            size="icon"
                            className="size-11"
                            aria-label="Previous enlarged photo"
                            onClick={() => select(active - 1)}
                            disabled={images.length < 2}
                        >
                            <ChevronLeft />
                        </Button>
                        <div className="flex items-center rounded-lg border">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-11"
                                aria-label="Zoom out"
                                disabled={zoom === 1}
                                onClick={() => setZoom(Math.max(1, zoom - 0.5))}
                            >
                                <Minus />
                            </Button>
                            <span
                                className="w-14 text-center text-sm tabular-nums"
                                aria-live="polite"
                            >
                                {Math.round(zoom * 100)}%
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-11"
                                aria-label="Zoom in"
                                disabled={zoom === 3}
                                onClick={() => setZoom(Math.min(3, zoom + 0.5))}
                            >
                                <Plus />
                            </Button>
                        </div>
                        <Button
                            variant="outline"
                            size="icon"
                            className="size-11"
                            aria-label="Next enlarged photo"
                            onClick={() => select(active + 1)}
                            disabled={images.length < 2}
                        >
                            <ChevronRight />
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
