import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * How wide each item is, per screen size. Phones show a part of the next item
 * so it is clear the row scrolls; wider screens show whole items.
 */
export const carouselSizes = {
    products:
        'auto-cols-[44%] sm:auto-cols-[calc((100%-1.5rem)/3)] lg:auto-cols-[calc((100%-3rem)/5)]',
    cards: 'auto-cols-[80%] sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-1.5rem)/3)]',
    groups: 'auto-cols-[80%] sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-2.25rem)/4)]',
    shops: 'auto-cols-[80%] sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-2.25rem)/4)]',
    compact:
        'auto-cols-[75%] sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-2.25rem)/4)]',
} as const;

const arrow =
    'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-ink shadow-md hover:border-brand hover:text-brand md:flex';

/**
 * One row that scrolls sideways when its items do not fit: swipe on phones,
 * arrows on larger screens. Arrows show only when there is more to see.
 */
export default function Carousel({
    label,
    size,
    children,
}: {
    label: string;
    size: keyof typeof carouselSizes;
    children: ReactNode;
}) {
    const track = useRef<HTMLUListElement>(null);
    const [canBack, setCanBack] = useState(false);
    const [canForward, setCanForward] = useState(false);

    const update = useCallback(() => {
        const element = track.current;

        if (!element) return;

        setCanBack(element.scrollLeft > 4);
        setCanForward(
            element.scrollLeft + element.clientWidth < element.scrollWidth - 4,
        );
    }, []);

    useEffect(() => {
        const element = track.current;

        if (!element) return;

        update();
        const observer = new ResizeObserver(update);
        observer.observe(element);
        element.addEventListener('scroll', update, { passive: true });

        return () => {
            observer.disconnect();
            element.removeEventListener('scroll', update);
        };
    }, [update]);

    const move = (direction: 1 | -1) =>
        track.current?.scrollBy({
            left: direction * track.current.clientWidth * 0.9,
            behavior: 'smooth',
        });

    return (
        <div className="relative">
            <ul
                ref={track}
                aria-label={label}
                className={`-mx-3.5 grid snap-x snap-mandatory scroll-px-3.5 [scrollbar-width:none] grid-flow-col gap-3 overflow-x-auto px-3.5 pb-1 md:mx-0 md:scroll-px-0 md:px-0 [&::-webkit-scrollbar]:hidden [&>li]:snap-start ${carouselSizes[size]}`}
            >
                {children}
            </ul>
            {canBack && (
                <button
                    type="button"
                    onClick={() => move(-1)}
                    aria-label="Scroll back"
                    className={`${arrow} -left-4`}
                >
                    <ChevronLeft aria-hidden="true" className="h-5 w-5" />
                </button>
            )}
            {canForward && (
                <button
                    type="button"
                    onClick={() => move(1)}
                    aria-label="Scroll forward"
                    className={`${arrow} -right-4`}
                >
                    <ChevronRight aria-hidden="true" className="h-5 w-5" />
                </button>
            )}
        </div>
    );
}
