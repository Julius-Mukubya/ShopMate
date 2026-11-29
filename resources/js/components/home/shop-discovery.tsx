import { Link } from '@inertiajs/react';
import { BadgeCheck, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PreviewShop } from '@/data/preview/preview-marketplace';
import { categoryPhoto } from '@/lib/category-photos';
import type { ShopData } from '@/lib/shop';

type Shop = {
    key: string;
    name: string;
    location: string | null;
    cover: string | null;
    previews: string[];
    verified: boolean;
    action: ReactNode;
};

const action =
    'mt-2.5 flex min-h-11 w-full items-center justify-center rounded-lg border border-brand-soft bg-brand-light text-sm font-semibold text-brand-hover hover:bg-brand-soft';

export const realShop = (shop: ShopData): Shop => ({
    key: String(shop.id),
    name: shop.name,
    location: shop.location,
    // Shops cannot upload a cover yet, so their category's photo stands in.
    cover: categoryPhoto(shop.categoryId, 'wide'),
    previews: shop.previews ?? [],
    verified: shop.isVerified,
    action: (
        <Link href={`/suppliers/${shop.id}`} className={action}>
            Visit shop
        </Link>
    ),
});

export const previewShop = (
    shop: PreviewShop,
    onSelect: (name: string) => void,
): Shop => ({
    key: shop.id,
    name: shop.name,
    location: shop.location,
    cover: shop.cover,
    previews: shop.previews,
    verified: false,
    action: (
        <button
            type="button"
            onClick={() => onSelect(shop.name)}
            className={action}
        >
            Visit shop
        </button>
    ),
});

function ShopCard({ shop }: { shop: Shop }) {
    return (
        <li className="flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-line bg-white md:w-auto">
            {shop.cover ? (
                <img
                    src={shop.cover}
                    alt=""
                    width={600}
                    height={240}
                    loading="lazy"
                    className="aspect-[5/2] w-full object-cover"
                />
            ) : (
                // A shop whose category has no photo.
                <div className="aspect-[5/2] w-full bg-gradient-to-br from-brand-soft to-sky-100" />
            )}
            <div className="flex flex-1 flex-col p-3">
                <div className="flex items-center gap-2.5">
                    <span
                        aria-hidden="true"
                        className="relative -mt-7 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white bg-brand text-lg font-bold text-white shadow-sm"
                    >
                        {shop.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                        <h3 className="flex items-center gap-1 text-sm font-semibold text-ink">
                            <span className="truncate">{shop.name}</span>
                            {shop.verified && (
                                <BadgeCheck
                                    role="img"
                                    aria-label="Verified shop"
                                    className="h-4 w-4 shrink-0 text-brand"
                                />
                            )}
                        </h3>
                        {shop.location && (
                            <p className="flex items-center gap-0.5 text-xs text-muted-ink">
                                <MapPin
                                    aria-hidden="true"
                                    className="h-3 w-3 shrink-0"
                                />
                                <span className="truncate">
                                    {shop.location}
                                </span>
                            </p>
                        )}
                    </div>
                </div>
                {shop.previews.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {shop.previews.slice(0, 3).map((image) => (
                            <img
                                key={image}
                                src={image}
                                alt=""
                                width={120}
                                height={120}
                                loading="lazy"
                                className="aspect-square w-full rounded-lg bg-page object-cover"
                            />
                        ))}
                    </div>
                )}
                <div className="mt-auto">{shop.action}</div>
            </div>
        </li>
    );
}

/** Scrolls sideways on phones; a grid on larger screens. */
export default function ShopDiscovery({ shops }: { shops: Shop[] }) {
    return (
        <ul className="-mx-3.5 flex snap-x scroll-px-3.5 [scrollbar-width:none] gap-3 overflow-x-auto px-3.5 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4 xl:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {shops.map((shop) => (
                <ShopCard key={shop.key} shop={shop} />
            ))}
        </ul>
    );
}
