import { Link } from '@inertiajs/react';
import { BadgeCheck, Lock, MapPin, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { paymentMethods } from '@/data/footer-content';

export type ShowcaseShop = {
    id: number;
    name: string;
    location: string | null;
    logo: string | null;
    rating: number | null;
};

export type Community = {
    shoppers: number;
    shops: number;
    initials: string[];
};

/** Used when a page does not send its own photo (forgot password, …). */
export const DEFAULT_PHOTO = '/images/photos/auth/owino-shop.jpg';

const count = new Intl.NumberFormat('en-UG');

function Logo({ light = false }: { light?: boolean }) {
    return (
        <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <img
                src="/images/logo.svg"
                alt=""
                width={34}
                height={34}
                className={light ? 'rounded-lg bg-white' : ''}
            />
            <span
                className={`text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
            >
                ShopMate
            </span>
        </Link>
    );
}

/** A real verified shop from the marketplace, on frosted glass. */
function ShopCard({ shop }: { shop: ShowcaseShop }) {
    return (
        <Link
            href={`/suppliers/${shop.id}`}
            className="flex max-w-sm items-center gap-3 rounded-2xl border border-white/30 bg-white/15 p-3 pr-4 text-white shadow-lg backdrop-blur-md transition-colors hover:bg-white/20"
        >
            {shop.logo ? (
                <img
                    src={shop.logo}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-full bg-white object-cover"
                />
            ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-lg font-bold text-brand">
                    {shop.name.charAt(0).toUpperCase()}
                </span>
            )}
            <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate">{shop.name}</span>
                    <BadgeCheck
                        aria-label="Verified shop"
                        role="img"
                        className="h-4 w-4 shrink-0"
                    />
                </span>
                <span className="mt-0.5 flex items-center gap-3 text-sm text-white/85">
                    {shop.location && (
                        <span className="flex min-w-0 items-center gap-1">
                            <MapPin
                                aria-hidden="true"
                                className="h-3.5 w-3.5 shrink-0"
                            />
                            <span className="truncate">{shop.location}</span>
                        </span>
                    )}
                    {shop.rating !== null && (
                        <span className="flex shrink-0 items-center gap-1">
                            <Star
                                aria-hidden="true"
                                className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                            />
                            {shop.rating.toFixed(1)}
                        </span>
                    )}
                </span>
            </span>
        </Link>
    );
}

/**
 * Sign-in pages. Desktop: the photo panel on the left, the form on a warm
 * background on the right. Phones: a short photo strip with the logo, then
 * the form.
 */
export default function AuthShell({
    photo = DEFAULT_PHOTO,
    shop = null,
    community = null,
    children,
}: {
    photo?: string;
    shop?: ShowcaseShop | null;
    community?: Community | null;
    children: ReactNode;
}) {
    return (
        <div className="min-h-svh bg-warm text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {/* Phones and tablets: a short photo strip with the logo. */}
            <div className="relative h-24 overflow-hidden sm:h-40 lg:hidden">
                <img
                    src={photo}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/30" />
                <div className="relative px-4 pt-3">
                    <Logo light />
                </div>
            </div>

            <aside className="relative hidden overflow-hidden lg:block">
                <img
                    src={photo}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                />
                {/* Darkens the top for the logo and the bottom for the text. */}
                <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent via-35% to-black/85" />
                <div className="relative flex h-full min-h-svh flex-col justify-between p-10 xl:p-14">
                    <Logo light />
                    <div className="space-y-7 text-white">
                        <h2 className="max-w-lg font-display text-[44px] leading-[1.05] font-extrabold tracking-tight xl:text-5xl">
                            Shop from trusted local stores across Uganda.
                        </h2>
                        {shop && <ShopCard shop={shop} />}
                        {community && (
                            <div className="flex items-center gap-3">
                                <span
                                    className="flex -space-x-2"
                                    aria-hidden="true"
                                >
                                    {community.initials.map((letter, index) => (
                                        <span
                                            key={index}
                                            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-black/40 text-xs font-bold text-white ${['bg-brand', 'bg-amber-600', 'bg-emerald-600', 'bg-rose-600'][index % 4]}`}
                                        >
                                            {letter}
                                        </span>
                                    ))}
                                </span>
                                <p className="text-sm text-white/90">
                                    Join {count.format(community.shoppers)}+
                                    shoppers buying from{' '}
                                    {count.format(community.shops)} local shops
                                </p>
                            </div>
                        )}
                        <div className="flex flex-wrap items-center gap-3 border-t border-white/20 pt-5">
                            <p className="flex items-center gap-1.5 text-sm text-white/85">
                                <Lock aria-hidden="true" className="h-4 w-4" />
                                Secure payment through Flutterwave
                            </p>
                            <ul
                                aria-label="Payment methods"
                                className="flex gap-1.5"
                            >
                                {paymentMethods
                                    .filter(
                                        (method) =>
                                            method.name !== 'Mastercard',
                                    )
                                    .map((method) => (
                                        <li
                                            key={method.name}
                                            className={`flex h-6 items-center rounded px-1.5 text-[10px] font-bold ${method.className}`}
                                        >
                                            {method.name}
                                        </li>
                                    ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </aside>

            <main className="flex flex-col px-4 pt-4 pb-6 sm:px-6 sm:pt-6 lg:min-h-svh lg:justify-center lg:px-12 lg:py-12">
                <div className="mx-auto w-full max-w-[400px]">{children}</div>
            </main>
        </div>
    );
}
