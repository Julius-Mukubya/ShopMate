import { Link, router, usePage } from '@inertiajs/react';
import { BadgeCheck, Heart, MapPin, Star } from 'lucide-react';
import { categoryPhoto } from '@/lib/category-photos';
import { money } from '@/lib/shop';
import type { ShopData } from '@/lib/shop';

export type DirectoryShop = ShopData & {
    rating: number | null;
    reviewCount: number;
    tagline: string | null;
    joined: string | null;
    products: {
        id: number;
        name: string;
        price: number;
        image: string | null;
    }[];
    /** A product photo for the cover; the page may swap it for another. */
    cover: string | null;
};

/**
 * Every shop shown gets its own cover: its product photo, else its
 * category's photo if no other shop on the page has it, else a plain tint.
 */
export function assignCovers(shops: DirectoryShop[]) {
    const covers = new Map<number, string | null>();
    const used = new Set<string>();

    for (const shop of shops) {
        if (covers.has(shop.id)) continue;

        const choice = [
            shop.cover,
            categoryPhoto(shop.categoryId, 'wide'),
        ].find(
            (src): src is string => Boolean(src) && !used.has(src as string),
        );

        if (choice) used.add(choice);
        covers.set(shop.id, choice ?? null);
    }

    return covers;
}

/** The shop's logo, or its first letter when it has none. */
export function ShopLogo({
    shop,
    className,
}: {
    shop: Pick<ShopData, 'name' | 'logo'>;
    className: string;
}) {
    return shop.logo ? (
        <img
            src={shop.logo}
            alt=""
            loading="lazy"
            className={`shrink-0 rounded-full border-2 border-white bg-white object-cover shadow-sm ${className}`}
        />
    ) : (
        <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-brand font-bold text-white shadow-sm ${className}`}
        >
            {shop.name.charAt(0).toUpperCase()}
        </span>
    );
}

export function Rating({ shop }: { shop: DirectoryShop }) {
    return shop.rating === null ? (
        <span className="text-[13px] text-muted-ink">No reviews yet</span>
    ) : (
        <span className="flex items-center gap-1 text-[13px] text-ink">
            <Star
                aria-hidden="true"
                className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
            />
            <span className="font-semibold">{shop.rating.toFixed(1)}</span>
            <span className="text-muted-ink">
                ({shop.reviewCount}{' '}
                {shop.reviewCount === 1 ? 'review' : 'reviews'})
            </span>
        </span>
    );
}

function Location({ location }: { location: string | null }) {
    return location ? (
        <span className="flex min-w-0 items-center gap-1 text-[13px] text-muted-ink">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{location}</span>
        </span>
    ) : null;
}

function Name({ shop }: { shop: ShopData }) {
    return (
        <span className="flex min-w-0 items-center gap-1 font-semibold text-ink">
            <span className="truncate">{shop.name}</span>
            {shop.isVerified && (
                <BadgeCheck
                    role="img"
                    aria-label="Verified shop"
                    className="h-4 w-4 shrink-0 text-brand"
                />
            )}
        </span>
    );
}

/** Follow a shop; guests are asked to sign in. */
export function FollowButton({
    shopId,
    following,
}: {
    shopId: number;
    following: boolean;
}) {
    const signedIn = Boolean(
        usePage<{ auth?: { user?: unknown } }>().props.auth?.user,
    );
    const className = `flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${following ? 'border-red-200 bg-red-50 text-red-600' : 'border-line bg-white text-ink hover:border-brand'}`;
    const icon = (
        <Heart
            aria-hidden="true"
            className={`h-5 w-5 ${following ? 'fill-current' : ''}`}
        />
    );

    return signedIn ? (
        <button
            type="button"
            aria-pressed={following}
            aria-label={following ? 'Unfollow shop' : 'Follow shop'}
            onClick={() =>
                router.post(
                    `/shops/${shopId}/follow`,
                    {},
                    { preserveScroll: true, preserveState: true },
                )
            }
            className={className}
        >
            {icon}
        </button>
    ) : (
        <Link
            href="/login"
            aria-label="Sign in to follow this shop"
            className={className}
        >
            {icon}
        </Link>
    );
}

const visit =
    'flex h-11 flex-1 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover';

function Cover({ src, className }: { src: string | null; className: string }) {
    return src ? (
        <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className={`w-full bg-gray-100 object-cover ${className}`}
        />
    ) : (
        // No photo to spare: a plain tint rather than a repeated picture.
        <div
            className={`w-full bg-gradient-to-br from-brand-soft to-sky-100 ${className}`}
        />
    );
}

function Thumbnails({ shop }: { shop: DirectoryShop }) {
    return (
        <ul className="grid grid-cols-3 gap-2">
            {shop.products.map((product) => (
                <li key={product.id}>
                    <Link href={`/product/${product.id}`} className="block">
                        {product.image && (
                            <img
                                src={product.image}
                                alt={product.name}
                                loading="lazy"
                                decoding="async"
                                className="aspect-square w-full rounded-md bg-gray-100 object-cover"
                            />
                        )}
                        <span className="mt-0.5 block truncate text-xs font-semibold text-ink">
                            {money(product.price)}
                        </span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

export function ShopGridCard({
    shop,
    cover,
    following,
}: {
    shop: DirectoryShop;
    cover: string | null;
    following: boolean;
}) {
    return (
        <article className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white">
            <div className="relative">
                <Cover src={cover} className="aspect-[5/2]" />
                {shop.category && (
                    <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-sm">
                        {shop.category}
                    </span>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-2.5 p-3">
                <div className="flex items-center gap-2.5">
                    <ShopLogo shop={shop} className="-mt-8 h-13 w-13 text-lg" />
                    <div className="min-w-0">
                        <Name shop={shop} />
                        <Location location={shop.location} />
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <Rating shop={shop} />
                    <span className="text-[13px] text-muted-ink">
                        {shop.productCount}{' '}
                        {shop.productCount === 1 ? 'product' : 'products'}
                    </span>
                </div>
                {shop.products.length > 0 && <Thumbnails shop={shop} />}
                {shop.isAcceptingBrokers && (
                    <span className="self-start rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        Open to brokers – up to{' '}
                        {Math.round(shop.maxMarkupPercent)}%
                    </span>
                )}
                <div className="mt-auto flex gap-2 pt-1">
                    <Link href={`/suppliers/${shop.id}`} className={visit}>
                        Visit shop
                    </Link>
                    <FollowButton shopId={shop.id} following={following} />
                </div>
            </div>
        </article>
    );
}

export function ShopListRow({
    shop,
    following,
}: {
    shop: DirectoryShop;
    following: boolean;
}) {
    return (
        <article className="flex flex-col gap-3 rounded-xl border border-line bg-white p-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <ShopLogo shop={shop} className="h-14 w-14 text-xl" />
                <div className="min-w-0">
                    <Name shop={shop} />
                    <Location location={shop.location} />
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
                        <Rating shop={shop} />
                        <span className="text-[13px] text-muted-ink">
                            {shop.productCount}{' '}
                            {shop.productCount === 1 ? 'product' : 'products'}
                        </span>
                    </div>
                </div>
            </div>
            <ul className="flex gap-2">
                {shop.products.map(
                    (product) =>
                        product.image && (
                            <li key={product.id}>
                                <img
                                    src={product.image}
                                    alt={product.name}
                                    loading="lazy"
                                    className="h-14 w-14 rounded-md bg-gray-100 object-cover"
                                />
                            </li>
                        ),
                )}
            </ul>
            <div className="flex gap-2 sm:w-44">
                <Link href={`/suppliers/${shop.id}`} className={visit}>
                    Visit shop
                </Link>
                <FollowButton shopId={shop.id} following={following} />
            </div>
        </article>
    );
}

export function FeaturedShopCard({
    shop,
    cover,
    showTagline = true,
}: {
    shop: DirectoryShop;
    cover: string | null;
    showTagline?: boolean;
}) {
    return (
        <article className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white">
            <Cover src={cover} className="aspect-[2/1]" />
            <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-center gap-3">
                    <ShopLogo
                        shop={shop}
                        className="-mt-10 h-16 w-16 text-2xl"
                    />
                    <div className="min-w-0">
                        <Name shop={shop} />
                        <Location location={shop.location} />
                    </div>
                </div>
                {showTagline && shop.tagline && (
                    <p className="line-clamp-2 text-sm text-slate-600">
                        {shop.tagline}
                    </p>
                )}
                <Rating shop={shop} />
                <Link
                    href={`/suppliers/${shop.id}`}
                    className={`${visit} mt-auto flex-none`}
                >
                    Visit shop
                </Link>
            </div>
        </article>
    );
}

/** A small card for the "New on ShopMate" row. */
export function NewShopCard({ shop }: { shop: DirectoryShop }) {
    return (
        <Link
            href={`/suppliers/${shop.id}`}
            className="flex h-full items-center gap-3 rounded-xl border border-line bg-white p-3 hover:border-brand"
        >
            <ShopLogo shop={shop} className="h-12 w-12 text-lg" />
            <span className="min-w-0">
                <Name shop={shop} />
                <Location location={shop.location} />
                <span className="block text-xs text-muted-ink">
                    {shop.category ?? 'Shop'} · {shop.productCount}{' '}
                    {shop.productCount === 1 ? 'product' : 'products'}
                </span>
            </span>
        </Link>
    );
}
