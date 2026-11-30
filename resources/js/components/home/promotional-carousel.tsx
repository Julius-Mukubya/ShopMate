import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Banner } from '@/data/home/home-content';

/** Swipeable, never moves by itself. */
export default function PromotionalCarousel({
    banners,
}: {
    banners: Banner[];
}) {
    const track = useRef<HTMLUListElement>(null);
    const [index, setIndex] = useState(0);

    const show = (next: number) => {
        const element = track.current;

        if (element) {
            const wrapped = (next + banners.length) % banners.length;
            element.scrollTo({ left: wrapped * element.clientWidth });
        }
    };

    const arrow =
        'absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-md hover:bg-brand-light md:flex';

    return (
        <section aria-label="Promotions" className="relative min-w-0">
            <ul
                ref={track}
                onScroll={(event) => {
                    const element = event.currentTarget;
                    setIndex(
                        Math.round(element.scrollLeft / element.clientWidth),
                    );
                }}
                className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-xl motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden"
            >
                {banners.map((banner, i) => (
                    <li
                        key={banner.title}
                        className="w-full shrink-0 snap-center"
                    >
                        <Link
                            href={banner.href}
                            // Off-screen slides are skipped by the keyboard.
                            tabIndex={i === index ? 0 : -1}
                            className={`flex h-41 items-center overflow-hidden md:h-60 lg:h-80 ${banner.tint}`}
                        >
                            <span className="z-10 w-[58%] py-3 pl-4 md:w-1/2 md:pl-16">
                                <span className="block text-xl leading-tight font-bold text-ink md:text-3xl lg:text-4xl">
                                    {banner.title}
                                </span>
                                <span className="mt-1 block text-[13px] text-slate-700 md:mt-2 md:text-base">
                                    {banner.message}
                                </span>
                                <span className="mt-2.5 inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13px] font-semibold text-white md:mt-5 md:h-11 md:px-5 md:text-sm">
                                    {banner.action}
                                </span>
                            </span>
                            <img
                                src={banner.image}
                                alt=""
                                width={420}
                                height={320}
                                loading={i === 0 ? 'eager' : 'lazy'}
                                className="h-full w-[42%] object-contain pr-1 md:w-1/2 md:p-3"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
            <button
                type="button"
                aria-label="Previous promotion"
                onClick={() => show(index - 1)}
                className={`${arrow} left-2`}
            >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
                type="button"
                aria-label="Next promotion"
                onClick={() => show(index + 1)}
                className={`${arrow} right-2`}
            >
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
            <div className="absolute inset-x-0 bottom-0 flex justify-center">
                {banners.map((banner, i) => (
                    <button
                        key={banner.title}
                        type="button"
                        aria-label={`Show promotion ${i + 1}`}
                        aria-current={i === index}
                        onClick={() => show(i)}
                        className="flex h-6 w-6 items-center justify-center"
                    >
                        <span
                            className={`h-1.5 rounded-full motion-safe:transition-all ${i === index ? 'w-4 bg-brand' : 'w-1.5 bg-slate-400'}`}
                        />
                    </button>
                ))}
            </div>
        </section>
    );
}
