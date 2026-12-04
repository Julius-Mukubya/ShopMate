/**
 * Permanent homepage content: navigation tiles and promotional copy. Nothing
 * here describes a product, shop or offer, so it is shown with or without the
 * illustrative preview. Every link goes to an existing page.
 */
import { categoryPhoto } from '@/lib/category-photos';

const art = (path: string) => `/images/illustrations/${path}.svg`;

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

export type PriceBand = {
    label: string;
    note: string;
    min?: number;
    max?: number;
};

/** Price ranges for "Shop by price"; each opens /products filtered to it. */
export const priceBands: PriceBand[] = [
    { label: '20,000 & below', note: 'Everyday basics', max: 20000 },
    { label: '20,000 – 50,000', note: 'Small treats', min: 20000, max: 50000 },
    {
        label: '50,000 – 100,000',
        note: 'Gifts and outfits',
        min: 50000,
        max: 100000,
    },
    {
        label: '100,000 – 500,000',
        note: 'Electronics and home',
        min: 100000,
        max: 500000,
    },
    { label: '500,000 & above', note: 'Big purchases', min: 500000 },
];

export const priceBandHref = ({ min, max }: PriceBand) => {
    const query = new URLSearchParams();
    if (min !== undefined) query.set('min', String(min));
    if (max !== undefined) query.set('max', String(max));

    return `/products?${query.toString()}`;
};
