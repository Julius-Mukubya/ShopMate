import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

/** A broker's own offer on a supplier's product; null on the supplier's card. */
export type BrokerOfferData = {
    listingId: number;
    brokerId: number;
    brokerName: string;
    /** The broker's own shop page. */
    shopHref: string;
    /** The supplier who owns the product, stock and delivery. */
    supplier: string;
    href: string;
};

export type ProductCardData = {
    id: number;
    /** The product's own address. */
    url?: string;
    /** Unique among cards: the supplier and a broker can offer the same product. */
    key: string;
    offer: BrokerOfferData | null;
    name: string;
    price: number;
    priceVaries: boolean;
    /** Original price when discounted, else null. */
    compareAtPrice: number | null;
    discountPercent: number | null;
    image: string | null;
    seller: string;
    sellerId: number;
    location: string | null;
    isVerified: boolean;
    rating: number | null;
    reviewCount: number;
    stock: string;
    inStock: boolean;
    hasOptions: boolean;
    /** The product's only option, when it has exactly one. */
    variantId: number | null;
    minOrder: number;
};

export type ShopData = {
    id: number;
    name: string;
    /** Uploaded by the shop; null shows its first letter. */
    logo?: string | null;
    category: string | null;
    /** Catalogue category id, for categoryPhoto(). */
    categoryId: string | null;
    location: string | null;
    description: string | null;
    isVerified: boolean;
    isAcceptingBrokers: boolean;
    maxMarkupPercent: number;
    productCount: number;
    /** Newest product thumbnails; sent by the homepage and the shops list. */
    previews?: string[];
};

export type RequestData = {
    id: number;
    title: string;
    category: string | null;
    categoryId: string | null;
    description: string | null;
    quantity: number;
    budgetMin: number;
    budgetMax: number;
    subcategory?: string | null;
    status: string;
    statusLabel?: string;
    buyerName: string;
    offersCount: number;
    image?: string | null;
    expiresAt?: string | null;
    createdAt: string | null;
};

export type Category = {
    id: string;
    name: string;
    subcategories: string[];
    /** Detail names from config/catalog.php that apply to this category. */
    details?: string[];
};

export type Paginated<T> = {
    data: T[];
    total: number;
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

export const money = (amount: number | string) =>
    `UGX ${Number(amount).toLocaleString('en-UG', { maximumFractionDigits: 0 })}`;

/** "UGX 20,000 – 50,000", "UGX 50,000 & below" or "UGX 500,000 & above". */
export const priceRangeLabel = (min: string, max: string) => {
    if (min !== '' && max !== '')
        return `${money(min)} – ${Number(max).toLocaleString('en-UG')}`;
    if (max !== '') return `${money(max)} & below`;
    if (min !== '') return `${money(min)} & above`;

    return '';
};

/** Turns stored values such as "needs_attention" into "Needs attention". */
export const label = (value: string) => {
    const words = value.replaceAll('_', ' ');

    return words.charAt(0).toUpperCase() + words.slice(1);
};

export const inputClass =
    'block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm';

export const buttonClass =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50';

export const secondaryButtonClass =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-50';

export function EmptyState({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white px-4 py-10 text-center">
            <p className="font-semibold text-gray-900">{title}</p>
            {children && (
                <div className="mt-2 text-sm text-gray-600">{children}</div>
            )}
        </div>
    );
}

export function Pagination({ page }: { page: Paginated<unknown> }) {
    if (page.last_page <= 1) {
        return null;
    }

    return (
        <nav
            aria-label="Pages"
            className="mt-8 flex items-center justify-center gap-3"
        >
            {page.prev_page_url ? (
                <Link
                    href={page.prev_page_url}
                    className={secondaryButtonClass}
                >
                    Previous
                </Link>
            ) : null}
            <span className="text-sm text-gray-600">
                Page {page.current_page} of {page.last_page}
            </span>
            {page.next_page_url ? (
                <Link
                    href={page.next_page_url}
                    className={secondaryButtonClass}
                >
                    Next
                </Link>
            ) : null}
        </nav>
    );
}

export function Photo({
    src,
    alt,
    className = '',
}: {
    src: string | null;
    alt: string;
    className?: string;
}) {
    return src ? (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            className={`object-cover ${className}`}
        />
    ) : (
        <div
            role="img"
            aria-label={`${alt}: no photo`}
            className={`flex items-center justify-center bg-gray-100 text-xs text-gray-500 ${className}`}
        >
            No photo
        </div>
    );
}

export function Errors({ errors }: { errors: object }) {
    const messages = [...new Set(Object.values(errors) as string[])];

    return messages.length === 0 ? null : (
        <ul role="alert" className="space-y-1 text-sm text-red-600">
            {messages.map((message) => (
                <li key={message}>{message}</li>
            ))}
        </ul>
    );
}
