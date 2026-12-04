import {
    ChevronLeft,
    ChevronRight,
    Expand,
    Minus,
    Plus,
    ZoomIn,
} from 'lucide-react';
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
    const zoomViewport = useRef<HTMLDivElement>(null);
    const current = images[active];

    function select(index: number) {
        const next = (index + images.length) % images.length;
        setActive(next);
        setZoom(1);
        zoomViewport.current?.scrollTo(0, 0);
        track.current?.scrollTo({
            left: next * track.current.clientWidth,
            behavior: 'instant',
        });
    }

    const thumbnails = (inDialog = false) => (
        <div
            className="flex [scrollbar-width:none] justify-center gap-3 overflow-x-auto py-1 [&::-webkit-scrollbar]:hidden"
            aria-label={
                inDialog
                    ? 'Enlarged image thumbnails'
                    : 'Product image thumbnails'
            }
        >
            {images.map((image, index) => (
                <button
                    key={image.url}
                    type="button"
                    aria-label={`View photo ${index + 1}`}
                    aria-pressed={index === active}
                    onClick={() => select(index)}
                    className={cn(
                        'size-17 shrink-0 overflow-hidden rounded-xl border bg-white p-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:size-20',
                        index === active
                            ? 'border-primary ring-1 ring-primary'
                            : 'border-gray-200 hover:border-gray-400',
                    )}
                >
                    <img
                        src={image.thumbnail}
                        alt={image.alt ?? `${name}, view ${index + 1}`}
                        loading="lazy"
                        className="h-full w-full rounded-lg object-contain"
                    />
                </button>
            ))}
        </div>
    );

    if (!current) {
        return (
            <div className="flex aspect-square items-center justify-center rounded-2xl bg-gray-50 text-sm text-gray-500">
                Photos coming soon
            </div>
        );
    }

    return (
        <div className="min-w-0 space-y-4">
            <div className="group relative overflow-hidden rounded-2xl border border-gray-100 bg-[#f7f8fa]">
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
                            aria-label={`Enlarge photo ${index + 1} of ${name}`}
                            onClick={() => {
                                setZoom(1);
                                setOpen(true);
                            }}
                            className="aspect-square w-full shrink-0 cursor-zoom-in snap-center p-6 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset sm:p-10"
                        >
                            <img
                                src={image.url}
                                alt={image.alt ?? `${name}, view ${index + 1}`}
                                loading={index === 0 ? 'eager' : 'lazy'}
                                fetchPriority={index === 0 ? 'high' : 'auto'}
                                className="h-full w-full object-contain mix-blend-multiply"
                            />
                        </button>
                    ))}
                </div>
                <span className="pointer-events-none absolute top-4 left-4 rounded-full border border-gray-200 bg-white/95 px-3 py-1 text-xs font-medium text-gray-600">
                    {active + 1} / {images.length}
                </span>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label="Open image zoom"
                    onClick={() => {
                        setZoom(1);
                        setOpen(true);
                    }}
                    className="absolute top-3 right-3 size-11 rounded-full border-gray-200 bg-white"
                >
                    <Expand className="size-4" />
                </Button>
                {images.length > 1 && (
                    <>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Previous product photo"
                            onClick={() => select(active - 1)}
                            className="absolute top-1/2 left-3 size-11 -translate-y-1/2 rounded-full bg-white/95"
                        >
                            <ChevronLeft />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Next product photo"
                            onClick={() => select(active + 1)}
                            className="absolute top-1/2 right-3 size-11 -translate-y-1/2 rounded-full bg-white/95"
                        >
                            <ChevronRight />
                        </Button>
                    </>
                )}
                <div className="pointer-events-none absolute right-0 bottom-4 left-0 flex items-center justify-center gap-1.5 text-xs text-gray-500">
                    <ZoomIn className="size-3.5" /> Click to zoom · Swipe to
                    explore
                </div>
            </div>
            {images.length > 1 && thumbnails()}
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
                        <DialogDescription className="mt-2 text-sm">
                            Photo {active + 1} of {images.length}. Use + to
                            zoom, then scroll to explore the details.
                        </DialogDescription>
                    </div>
                    <div
                        ref={zoomViewport}
                        className="min-h-0 overflow-auto rounded-xl bg-gray-50"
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
                    <div className="space-y-3">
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
                                    onClick={() =>
                                        setZoom(Math.max(1, zoom - 0.5))
                                    }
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
                                    onClick={() =>
                                        setZoom(Math.min(3, zoom + 0.5))
                                    }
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
                        {images.length > 1 && thumbnails(true)}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
