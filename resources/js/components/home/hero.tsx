import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Pause,
    Play,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** One banner staff scheduled for the homepage, as the server sends it. */
export type HomeBanner = {
    id: number;
    /** A custom banner is built here; an image banner is one finished advertisement shown whole. */
    kind: 'custom' | 'image';
    heading: string;
    description: string | null;
    /** What a screen reader says about an image banner. */
    alt: string;
    /** The button text; there is no button without it and a link. */
    action: string | null;
    href: string | null;
    image: string | null;
    /** An image banner's own picture for phones, when there is one. */
    mobileImage: string | null;
    /** A CSS background chosen from the Aire themes. */
    background: string;
    /** Whether the banner is dark (white text) or light (dark text). */
    tone: 'dark' | 'light';
};

export type HomeBanners = {
    carousel: HomeBanner[];
    top: HomeBanner | null;
    bottom: HomeBanner | null;
};

const useBanners = (): HomeBanners =>
    usePage<{ banners?: HomeBanners }>().props.banners ?? {
        carousel: [],
        top: null,
        bottom: null,
    };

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

/** A banner's face. Live pages link it; the admin preview shows it without a link. */
function Face({
    href,
    ...rest
}: {
    href: string | null;
    tabIndex?: number;
    style: React.CSSProperties;
    className: string;
    children: React.ReactNode;
    'data-aire-banner'?: number;
    'data-aire-placement'?: string;
}) {
    return href === null ? (
        <div
            style={rest.style}
            className={rest.className}
            data-aire-banner={rest['data-aire-banner']}
            data-aire-placement={rest['data-aire-placement']}
        >
            {rest.children}
        </div>
    ) : (
        <Link href={href} {...rest}>
            {rest.children}
        </Link>
    );
}

/**
 * A complete-image banner: the uploaded advertisement fills its whole box, with nothing drawn over it and no colour
 * behind it. It is scaled to cover the box without distortion, so only a little at the edges can be trimmed when the box
 * is a different shape (the admin screen says which part is always kept). The whole banner is the link, when there is one.
 */
function ImageBanner({
    banner,
    href,
    tabIndex,
    priority = false,
    device,
    className = 'relative block h-full w-full overflow-hidden',
    phoneUntil,
    placement = 'carousel',
}: {
    banner: HomeBanner;
    href: string | null;
    tabIndex?: number;
    priority?: boolean;
    device?: 'mobile' | 'desktop';
    className?: string;
    phoneUntil: string;
    placement?: string;
}) {
    const picture = (
        <picture className="block h-full w-full">
            {banner.mobileImage && device !== 'desktop' && (
                <source
                    srcSet={banner.mobileImage}
                    media={device === 'mobile' ? 'all' : `(${phoneUntil})`}
                />
            )}
            <img
                src={banner.image ?? ''}
                alt={banner.alt}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="block h-full w-full object-cover object-center"
            />
        </picture>
    );

    return href === null ? (
        <div
            className={className}
            data-aire-banner={banner.id}
            data-aire-placement={placement}
        >
            {picture}
        </div>
    ) : (
        <Link
            href={href}
            tabIndex={tabIndex}
            className={className}
            data-aire-banner={banner.id}
            data-aire-placement={placement}
            aria-label={banner.alt || banner.heading}
        >
            {picture}
        </Link>
    );
}

export function Slide({
    banner,
    priority = false,
    focusable = true,
    preview = false,
    device,
}: {
    banner: HomeBanner;
    priority?: boolean;
    focusable?: boolean;
    preview?: boolean;
    /** The admin preview shows one device at a time; the live page decides by the screen. */
    device?: 'mobile' | 'desktop';
}) {
    const dark = banner.tone === 'dark';

    if (banner.kind === 'image') {
        return (
            <ImageBanner
                banner={banner}
                href={preview ? null : banner.href}
                tabIndex={focusable ? 0 : -1}
                priority={priority}
                device={device}
                phoneUntil="max-width: 479px"
            />
        );
    }

    return (
        <Face
            href={preview ? null : banner.href}
            // Off-screen slides are skipped by the keyboard.
            tabIndex={focusable ? 0 : -1}
            style={{ background: banner.background }}
            data-aire-banner={banner.id}
            data-aire-placement="carousel"
            className="relative flex h-full items-center overflow-hidden"
        >
            {dark && <Curves />}
            <span
                className={`relative z-10 w-[55%] py-3 pl-4 md:w-[48%] md:pl-16 ${dark ? 'text-white' : 'text-ink'}`}
            >
                <span className="block text-[21px] leading-[1.15] font-bold tracking-tight md:text-4xl lg:text-[40px]">
                    {banner.heading}
                </span>
                {banner.description && (
                    <span
                        className={`mt-1 line-clamp-2 text-[13px] leading-snug md:mt-3 md:text-base ${dark ? 'text-sky-100' : 'text-slate-600'}`}
                    >
                        {banner.description}
                    </span>
                )}
                {banner.action && (banner.href || preview) && (
                    <span
                        className={`mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold md:mt-5 md:h-11 md:px-5 md:text-sm ${dark ? 'bg-white text-brand' : 'bg-brand text-white'}`}
                    >
                        {banner.action}
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </span>
                )}
            </span>
            {banner.image && (
                <img
                    src={banner.image}
                    alt=""
                    width={640}
                    height={400}
                    loading={priority ? 'eager' : 'lazy'}
                    className="absolute right-0 bottom-0 h-full w-[46%] object-contain object-right-bottom md:w-[56%]"
                />
            )}
        </Face>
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
function HeroCarousel({ slides }: { slides: HomeBanner[] }) {
    const several = slides.length > 1;
    const track = useRef<HTMLUListElement>(null);
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    // Paused by the visitor's pointer, focus or touch (not by the button).
    const [held, setHeld] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [still, setStill] = useState(false);
    const resume = useRef<number>(0);
    const playing = several && !paused && !held && !hidden && !still;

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
            {several && (
                <>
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
                                    paused
                                        ? 'Play slideshow'
                                        : 'Pause slideshow'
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
                </>
            )}
        </section>
    );
}

export function SecondaryBanner({
    banner,
    preview = false,
    fill = false,
    placement = 'other',
}: {
    banner: HomeBanner;
    placement?: string;
    preview?: boolean;
    /** The admin preview gives the banner a box of the real size to fill. */
    fill?: boolean;
}) {
    const size = fill
        ? 'h-full w-full'
        : 'h-24 w-[78%] shrink-0 snap-start sm:w-[48%] lg:h-auto lg:min-h-36 lg:w-auto';

    if (banner.kind === 'image') {
        return (
            <ImageBanner
                banner={banner}
                href={preview ? null : banner.href}
                className={`relative flex overflow-hidden rounded-xl ${size}`}
                phoneUntil="max-width: 0px"
                placement={placement}
            />
        );
    }

    return (
        <Face
            href={preview ? null : banner.href}
            style={{ background: banner.background }}
            data-aire-banner={banner.id}
            data-aire-placement={placement}
            className={`relative flex items-center overflow-hidden rounded-xl border border-line/60 ${size}`}
        >
            <span className="relative z-10 w-[62%] py-2 pl-3.5 text-ink lg:pl-5">
                <span className="block text-[15px] leading-tight font-bold lg:text-xl">
                    {banner.heading}
                </span>
                {banner.description && (
                    <span className="mt-0.5 line-clamp-2 hidden text-[13px] leading-snug text-slate-600 lg:block">
                        {banner.description}
                    </span>
                )}
                {banner.action && (banner.href || preview) && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-brand lg:mt-2 lg:text-sm">
                        {banner.action}
                        <ArrowRight
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                        />
                    </span>
                )}
            </span>
            {banner.image && (
                <img
                    src={banner.image}
                    alt=""
                    width={480}
                    height={360}
                    loading="lazy"
                    className="absolute right-0 bottom-0 h-full w-[48%] object-contain object-right-bottom"
                />
            )}
        </Face>
    );
}

/**
 * Phones: a full-width carousel, then the two promotions as swipeable tiles.
 * Desktop: the carousel takes about two thirds, the promotions stack beside it.
 */
export default function Hero() {
    const { carousel, top, bottom } = useBanners();
    const secondary = [top, bottom].filter(
        (banner): banner is HomeBanner => banner !== null,
    );

    // Nothing scheduled: no empty band; search and the shortcuts below stay.
    if (carousel.length === 0 && secondary.length === 0) {
        return null;
    }

    const both = carousel.length > 0 && secondary.length > 0;

    return (
        <div
            className={`grid min-w-0 gap-2.5 md:gap-3 ${both ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : ''}`}
        >
            {carousel.length > 0 && <HeroCarousel slides={carousel} />}
            {secondary.length > 0 && (
                <div
                    className={`flex snap-x [scrollbar-width:none] gap-2.5 overflow-x-auto sm:gap-3 lg:overflow-visible [&::-webkit-scrollbar]:hidden ${
                        both
                            ? `lg:grid lg:h-75 ${secondary.length > 1 ? 'lg:grid-rows-2' : 'lg:grid-rows-1'}`
                            : 'lg:grid lg:grid-cols-2'
                    }`}
                >
                    {secondary.map((banner) => (
                        <SecondaryBanner key={banner.id} banner={banner} />
                    ))}
                </div>
            )}
        </div>
    );
}
