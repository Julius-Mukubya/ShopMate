/**
 * Homepage hero banners. Static for now, but shaped like records so a Super
 * Admin screen can manage them later: each one has a heading, description,
 * image, mobile image, background, action label, destination and position.
 * Every destination is an existing page.
 */
export type BannerPosition = 'carousel' | 'secondary-top' | 'secondary-bottom';

export type PromoBanner = {
    id: string;
    position: BannerPosition;
    /** Order within the position. */
    order: number;
    heading: string;
    description: string;
    action: string;
    /** Where the banner goes. */
    href: string;
    image: string;
    /** A tighter picture for phones; the main image is used when absent. */
    mobileImage?: string;
    /** A CSS background (colour or gradient). */
    background: string;
    /** Whether the banner is dark (white text) or light (dark text). */
    tone: 'dark' | 'light';
};

const art = (file: string) => `/images/hero/${file}.svg`;

export const promoBanners: PromoBanner[] = [
    {
        id: 'everything-within-reach',
        position: 'carousel',
        order: 1,
        heading: 'Everything within reach.',
        description:
            'Discover products and shop from independent businesses across Uganda.',
        action: 'Start shopping',
        href: '/products',
        image: art('products-primary'),
        background:
            'linear-gradient(115deg, #082763 0%, #0a3585 52%, #0c5fd0 100%)',
        tone: 'dark',
    },
    {
        id: 'big-choices',
        position: 'carousel',
        order: 2,
        heading: 'Big choices. Local shops.',
        description: 'Find products for every part of your life.',
        action: 'Browse categories',
        href: '/categories',
        image: art('slide-choices'),
        background: 'linear-gradient(115deg, #d6ebff 0%, #eaf5ff 60%, #ffffff)',
        tone: 'light',
    },
    {
        id: 'favourite-shop',
        position: 'carousel',
        order: 3,
        heading: 'Discover your next favourite shop.',
        description: 'Explore businesses and shop directly from them.',
        action: 'Discover shops',
        href: '/suppliers',
        image: art('slide-shops'),
        background:
            'linear-gradient(115deg, #0a3585 0%, #0b6fd8 60%, #009afa 100%)',
        tone: 'dark',
    },
    {
        id: 'request-a-product',
        position: 'carousel',
        order: 4,
        heading: 'Can’t find what you need?',
        description: 'Post a request and receive offers from shops.',
        action: 'Post a request',
        href: '/requests',
        image: art('slide-request'),
        background: 'linear-gradient(115deg, #fff3e2 0%, #fff9f0 60%, #ffffff)',
        tone: 'light',
    },
    {
        id: 'fashion',
        position: 'secondary-top',
        order: 1,
        heading: 'Find your style.',
        description: 'Explore fashion from independent shops.',
        action: 'Shop fashion',
        href: '/category/fashion',
        image: art('products-fashion'),
        background: 'linear-gradient(120deg, #f4e9dc 0%, #fbf5ee 100%)',
        tone: 'light',
    },
    {
        id: 'electronics',
        position: 'secondary-bottom',
        order: 1,
        heading: 'Upgrade your everyday.',
        description: 'Discover electronics and accessories.',
        action: 'Explore electronics',
        href: '/category/gadget',
        image: art('products-electronics'),
        background: 'linear-gradient(120deg, #cfe8ff 0%, #e8f4ff 100%)',
        tone: 'light',
    },
];

/** What staff chose for one slot; anything missing keeps the built-in version. */
export type HeroOverride = {
    heading?: string | null;
    description?: string | null;
    href?: string | null;
    image?: string | null;
};

export type HeroOverrides = Record<string, HeroOverride | undefined>;

/** The built-in banner with staff's picture and wording laid over it. */
const withOverride = (
    banner: PromoBanner,
    overrides: HeroOverrides,
): PromoBanner => {
    const own = overrides[banner.id];

    if (!own) {
        return banner;
    }

    return {
        ...banner,
        heading: own.heading || banner.heading,
        description: own.description || banner.description,
        href: own.href || banner.href,
        // One uploaded picture serves both desktop and phone.
        image: own.image || banner.image,
        mobileImage: own.image ? undefined : banner.mobileImage,
    };
};

export const bannersAt = (
    position: BannerPosition,
    overrides: HeroOverrides = {},
) =>
    promoBanners
        .filter((banner) => banner.position === position)
        .sort((a, b) => a.order - b.order)
        .map((banner) => withOverride(banner, overrides));
