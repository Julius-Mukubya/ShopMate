/**
 * Permanent homepage content: navigation tiles and promotional copy. Nothing
 * here describes a product, shop or offer, so it is shown with or without the
 * illustrative preview. Every link goes to an existing page.
 */
import { categoryPhoto } from '@/lib/category-photos';

const art = (path: string) => `/images/illustrations/${path}.svg`;
/** Real photos (CC0 / public domain); credits in each folder's CREDITS.md. */
const photo = (path: string) => `/images/photos/${path}.jpg`;

export type CategoryTile = {
    /** Matches a key in config/catalog.php, or null for "all categories". */
    id: string | null;
    label: string;
    href: string;
    image: string;
    tint: string;
};

const category = (id: string, label: string, tint: string): CategoryTile => ({
    id,
    label,
    href: `/category/${id}`,
    image: categoryPhoto(id, 'square') ?? art('categories/view-all'),
    tint,
});

const viewAll: CategoryTile = {
    id: null,
    label: 'View all',
    href: '/categories',
    image: art('categories/view-all'),
    tint: 'bg-slate-100',
};

const electronics = category('gadget', 'Electronics', 'bg-blue-50');
const fashion = category('fashion', 'Fashion', 'bg-rose-50');
const home = category('home-living', 'Home & Living', 'bg-amber-50');
const beauty = category('skincare', 'Beauty', 'bg-pink-50');
const groceries = category('groceries', 'Groceries', 'bg-emerald-50');
const baby = category('baby-kids', 'Baby & Kids', 'bg-violet-50');
const hardware = category('tools-hardware', 'Hardware', 'bg-slate-100');
const watches = category('jewelry-watches', 'Watches', 'bg-sky-50');
const sports = category('sports-fitness', 'Sports', 'bg-orange-50');

/** Two rows of four on a phone. */
export const mobileCategories = [
    electronics,
    fashion,
    home,
    beauty,
    groceries,
    baby,
    hardware,
    viewAll,
];

export const desktopCategories = [
    electronics,
    fashion,
    home,
    beauty,
    groceries,
    baby,
    hardware,
    watches,
    sports,
    viewAll,
];

export type Banner = {
    title: string;
    message: string;
    action: string;
    href: string;
    image: string;
    tint: string;
};

export const banners: Banner[] = [
    {
        title: 'Find your next great deal.',
        message: 'Discover products from local shops.',
        action: 'Shop now',
        href: '/products',
        image: photo('banners/deals'),
        tint: 'bg-blue-100',
    },
    {
        title: 'Upgrade your everyday.',
        message: 'Explore electronics and accessories.',
        action: 'See electronics',
        href: '/category/gadget',
        image: photo('banners/electronics'),
        tint: 'bg-sky-100',
    },
    {
        title: 'Can’t find what you need?',
        message: 'Request a product and receive offers.',
        action: 'Request it',
        href: '/requests',
        image: photo('banners/requests'),
        tint: 'bg-amber-100',
    },
    {
        title: 'Discover local shops.',
        message: 'Explore businesses across Uganda.',
        action: 'Browse shops',
        href: '/suppliers',
        image: photo('banners/shops'),
        tint: 'bg-emerald-100',
    },
];

export const promoStrips = {
    fashion: {
        title: 'Explore fashion',
        message: 'Clothes, shoes and bags.',
        href: '/category/fashion',
        image: fashion.image,
        tint: 'bg-rose-50',
    },
    home: {
        title: 'Home essentials',
        message: 'Furniture, kitchen and decor.',
        href: '/category/home-living',
        image: home.image,
        tint: 'bg-amber-50',
    },
    electronics: {
        title: 'Find electronics',
        message: 'Phones, audio and accessories.',
        href: '/category/gadget',
        image: electronics.image,
        tint: 'bg-blue-50',
    },
    shops: {
        title: 'Shop from local businesses',
        message: 'See who is selling on ShopMate.',
        href: '/suppliers',
        image: photo('shops/tech'),
        tint: 'bg-emerald-50',
    },
};
