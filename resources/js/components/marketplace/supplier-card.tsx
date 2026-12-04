import { Link } from '@inertiajs/react';
import { BadgeCheck, MapPin, Package } from 'lucide-react';
import { categoryPhoto } from '@/lib/category-photos';
import type { ShopData } from '@/lib/shop';

/** The round letter badge shops have until they can upload a logo. */
export function ShopBadge({
    name,
    className = 'h-12 w-12 text-lg',
}: {
    name: string;
    className?: string;
}) {
    return (
        <span
            aria-hidden="true"
            className={`relative flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-primary font-bold text-white shadow-sm ${className}`}
        >
            {name.charAt(0).toUpperCase()}
        </span>
    );
}

export default function SupplierCard({ shop }: { shop: ShopData }) {
    // Shops cannot upload a cover yet, so their category's photo stands in.
    const cover = categoryPhoto(shop.categoryId, 'wide');
    const previews = shop.previews ?? [];

    return (
        <Link
            href={`/suppliers/${shop.id}`}
            className="group flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-primary hover:shadow-md"
        >
            <div className="relative aspect-[5/2] overflow-hidden bg-gradient-to-br from-blue-100 to-sky-50">
                {cover && (
                    <img
                        src={cover}
                        alt=""
                        width={960}
                        height={360}
                        loading="lazy"
                        className="h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
                    />
                )}
                {shop.category && (
                    <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-gray-800">
                        {shop.category}
                    </span>
                )}
            </div>

            <div className="flex flex-1 flex-col p-3 sm:p-4">
                <div className="flex items-center gap-2.5">
                    <ShopBadge
                        name={shop.name}
                        className="-mt-9 h-12 w-12 text-lg"
                    />
                    <div className="min-w-0">
                        <h3 className="flex items-center gap-1 font-semibold text-gray-900">
                            <span className="truncate">{shop.name}</span>
                            {shop.isVerified && (
                                <BadgeCheck
                                    role="img"
                                    aria-label="Verified shop"
                                    className="h-4 w-4 shrink-0 text-primary"
                                />
                            )}
                        </h3>
                        {shop.location && (
                            <p className="flex items-center gap-0.5 text-xs text-gray-600">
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

                {previews.length > 0 && (
                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                        {previews.slice(0, 3).map((image) => (
                            <img
                                key={image}
                                src={image}
                                alt=""
                                width={120}
                                height={120}
                                loading="lazy"
                                className="aspect-square w-full rounded-lg bg-gray-100 object-cover"
                            />
                        ))}
                    </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                    <span className="flex items-center gap-1">
                        <Package aria-hidden="true" className="h-3.5 w-3.5" />
                        {shop.productCount}{' '}
                        {shop.productCount === 1 ? 'product' : 'products'}
                    </span>
                    {shop.isAcceptingBrokers && (
                        <span className="rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-700">
                            Open to brokers · up to {shop.maxMarkupPercent}%
                        </span>
                    )}
                </div>

                <span className="mt-auto pt-3">
                    <span className="flex min-h-10 w-full items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-sm font-semibold text-primary group-hover:bg-blue-100">
                        Visit shop
                    </span>
                </span>
            </div>
        </Link>
    );
}
