import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Pause,
    Play,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { bannersAt } from '@/data/home/hero-content';
import type { HeroOverrides, PromoBanner } from '@/data/home/hero-content';

/** Pictures and wording staff set in the Admin Centre. */
const useHeroOverrides = (): HeroOverrides =>
    (usePage<{ heroSlides?: HeroOverrides }>().props.heroSlides ??
        {}) as HeroOverrides;

/** The sweeping curves of the Aire mark, kept faint behind the pictures. */
function Curves() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 600 300"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
        >
            <path
                d="M-20 300 C120 130 360 70 640 120 L640 150 C380 110 150 180 40 300 Z"
                fill="#009afa"
                opacity=".28"
            />
            <path
                d="M-20 300 C160 190 380 140 640 190 L640 205 C400 165 190 215 90 300 Z"
                fill="#fff"
                opacity=".12"
            />
        </svg>
    );
}

function Slide({
    banner,
    priority,
    focusable,
}: {
    banner: PromoBanner;
    priority: boolean;
    focusable: boolean;
}) {
    const dark = banner.tone === 'dark';

    return (
        <Link
            href={banner.href}
            // Off-screen slides are skipped by the keyboard.
            tabIndex={focusable ? 0 : -1}
            style={{ background: banner.background }}
            className="relative flex h-full items-center overflow-hidden"
        >
            {dark && <Curves />}
            <span
                className={`relative z-10 w-[55%] py-3 pl-4 md:w-[48%] md:pl-16 ${dark ? 'text-white' : 'text-ink'}`}
            >
                <span className="block text-[21px] leading-[1.15] font-bold tracking-tight md:text-4xl lg:text-[40px]">
                    {banner.heading}
                </span>
                <span
                    className={`mt-1 line-clamp-2 text-[13px] leading-snug md:mt-3 md:text-base ${dark ? 'text-sky-100' : 'text-slate-600'}`}
                >
                    {banner.description}
                </span>
                <span
                    className={`mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold md:mt-5 md:h-11 md:px-5 md:text-sm ${dark ? 'bg-white text-brand' : 'bg-brand text-white'}`}
                >
                    {banner.action}
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </span>
            </span>
            <img
                src={banner.mobileImage ?? banner.image}
                alt=""
                width={640}
                height={400}
                loading={priority ? 'eager' : 'lazy'}
                className="absolute right-0 bottom-0 h-full w-[46%] object-contain object-right-bottom md:w-[56%]"
            />
        </Link>
    );
}

/** Time each slide stays, and how long after a touch before it moves on. */
const SLIDE_MS = 5000;
const RESUME_MS = 8000;

/**
 * The large banner. It moves on every five seconds; it stops while the pointer
 * or focus is on it, after a swipe or tap, when the tab is hidden, and when the
 * visitor pauses it. With reduced motion it does not move by itself.
 */
function HeroCarousel() {
    const slides = bannersAt('carousel', useHeroOverrides());
    const track = useRef<HTMLUListElement>(null);
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    // Paused by the visitor's pointer, focus or touch (not by the button).
    const [held, setHeld] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [still, setStill] = useState(false);
    const resume = useRef<number>(0);
    const playing = !paused && !held && !hidden && !still;

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setStill(query.matches);
        const visibility = () => setHidden(document.hidden);
        update();
        query.addEventListener('change', update);
        document.addEventListener('visibilitychange', visibility);

        return () => {
            query.removeEventListener('change', update);
            document.removeEventListener('visibilitychange', visibility);
            window.clearTimeout(resume.current);
        };
    }, []);

    useEffect(() => {
        if (!playing) {
            return;
        }

        const timer = window.setTimeout(() => show(index + 1), SLIDE_MS);

        return () => window.clearTimeout(timer);
        // show only reads the track and the slide count.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing, index]);

    // A touch holds the carousel, then lets it go on again a while later.
    const touched = () => {
        window.clearTimeout(resume.current);
        setHeld(true);
        resume.current = window.setTimeout(() => setHeld(false), RESUME_MS);
    };
    const hold = () => {
        window.clearTimeout(resume.current);
        setHeld(true);
    };
    const release = () => {
        window.clearTimeout(resume.current);
        setHeld(false);
    };

    const show = (next: number) => {
        const element = track.current;

        if (element) {
            const wrapped = (next + slides.length) % slides.length;
            element.scrollTo({ left: wrapped * element.clientWidth });
        }
    };

    const arrow =
        'absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-md hover:bg-white md:flex';

    return (
        <section
            aria-label="Featured"
            aria-roledescription="carousel"
            onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') {
                    hold();
                }
            }}
            onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') {
                    release();
                }
            }}
            onFocus={hold}
            onBlur={release}
            onTouchStart={touched}
            className="relative h-40 min-w-0 overflow-hidden rounded-xl sm:h-44 md:h-64 lg:h-75"
        >
            <ul
                ref={track}
                onScroll={(event) => {
                    const element = event.currentTarget;
                    setIndex(
                        Math.round(element.scrollLeft / element.clientWidth),
                    );
                }}
                className="flex h-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden"
            >
                {slides.map((banner, i) => (
                    <li
                        key={banner.id}
                        className="h-full w-full shrink-0 snap-center"
                    >
                        <Slide
                            banner={banner}
                            priority={i === 0}
                            focusable={i === index}
                        />
                    </li>
                ))}
            </ul>
            <button
                type="button"
                aria-label="Previous slide"
                onClick={() => {
                    touched();
                    show(index - 1);
                }}
                className={`${arrow} left-3`}
            >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
                type="button"
                aria-label="Next slide"
                onClick={() => {
                    touched();
                    show(index + 1);
                }}
                className={`${arrow} right-3`}
            >
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
            <div className="absolute right-2 bottom-1.5 z-20 flex rounded-full bg-black/25 px-1 md:right-auto md:left-1/2 md:-translate-x-1/2">
                {!still && (
                    <button
                        type="button"
                        aria-label={
                            paused ? 'Play slideshow' : 'Pause slideshow'
                        }
                        aria-pressed={paused}
                        onClick={() => setPaused((value) => !value)}
                        className="flex h-5 w-5 items-center justify-center text-white"
                    >
                        {paused ? (
                            <Play
                                aria-hidden="true"
                                className="h-3 w-3 fill-current"
                            />
                        ) : (
                            <Pause
                                aria-hidden="true"
                                className="h-3 w-3 fill-current"
                            />
                        )}
                    </button>
                )}
                {slides.map((banner, i) => (
                    <button
                        key={banner.id}
                        type="button"
                        aria-label={`Show slide ${i + 1}`}
                        aria-current={i === index}
                        onClick={() => {
                            touched();
                            show(i);
                        }}
                        className="flex h-5 w-5 items-center justify-center"
                    >
                        <span
                            className={`h-1.5 rounded-full motion-safe:transition-all ${i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/55'}`}
                        />
                    </button>
                ))}
            </div>
        </section>
    );
}

function SecondaryBanner({ banner }: { banner: PromoBanner }) {
    return (
        <Link
            href={banner.href}
            style={{ background: banner.background }}
            className="relative flex h-24 w-[78%] shrink-0 snap-start items-center overflow-hidden rounded-xl border border-line/60 sm:w-[48%] lg:h-auto lg:w-auto"
        >
            <span className="relative z-10 w-[62%] py-2 pl-3.5 text-ink lg:pl-5">
                <span className="block text-[15px] leading-tight font-bold lg:text-xl">
                    {banner.heading}
                </span>
                <span className="mt-0.5 line-clamp-2 hidden text-[13px] leading-snug text-slate-600 lg:block">
                    {banner.description}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-brand lg:mt-2 lg:text-sm">
                    {banner.action}
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
            </span>
            <img
                src={banner.image}
                alt=""
                width={480}
                height={360}
                loading="lazy"
                className="absolute right-0 bottom-0 h-full w-[48%] object-contain object-right-bottom"
            />
        </Link>
    );
}

/**
 * Phones: a full-width carousel, then the two promotions as swipeable tiles.
 * Desktop: the carousel takes about two thirds, the promotions stack beside it.
 */
export default function Hero() {
    const overrides = useHeroOverrides();
    const secondary = [
        ...bannersAt('secondary-top', overrides),
        ...bannersAt('secondary-bottom', overrides),
    ];

    return (
        <div className="grid min-w-0 gap-2.5 md:gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-3">
            <HeroCarousel />
            <div className="flex snap-x [scrollbar-width:none] gap-2.5 overflow-x-auto sm:gap-3 lg:grid lg:h-75 lg:grid-rows-2 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
                {secondary.map((banner) => (
                    <SecondaryBanner key={banner.id} banner={banner} />
                ))}
            </div>
        </div>
    );
}
