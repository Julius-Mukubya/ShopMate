import { Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { paymentMethods } from '@/data/footer-content';

export type Community = {
    shoppers: number;
    shops: number;
    initials: string[];
};

const count = new Intl.NumberFormat('en-UG');

/** Bright everyday products from the category pages, as small tiles. */
const TILES = [
    { name: 'Groceries', image: 'groceries' },
    { name: 'Fashion', image: 'fashion' },
    { name: 'Gadgets', image: 'gadget' },
    { name: 'Skincare', image: 'skincare' },
    { name: 'Home & living', image: 'home-living' },
    { name: 'Sports', image: 'sports-fitness' },
];

function Logo() {
    return (
        <Link href="/" className="flex min-h-11 w-fit items-center gap-2.5">
            <img
                src="/images/logo.svg"
                alt=""
                width={34}
                height={34}
                className="rounded-lg bg-white"
            />
            <span className="text-xl font-bold tracking-tight text-white">
                ShopMate
            </span>
        </Link>
    );
}

/**
 * Sign-in pages. Desktop: a brand-blue panel on the left, the form on a
 * warm background on the right. Phones: a short blue bar with the logo,
 * then the form.
 */
export default function AuthShell({
    community = null,
    children,
}: {
    community?: Community | null;
    children: ReactNode;
}) {
    return (
        <div className="min-h-svh bg-warm text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {/* Phones and tablets: a short blue bar with the logo. */}
            <div className="bg-brand px-4 py-3 lg:hidden">
                <Logo />
            </div>

            <aside className="relative hidden overflow-hidden bg-brand lg:block">
                {/* Soft light shapes so the blue is not flat. */}
                <div
                    aria-hidden="true"
                    className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-white/10"
                />
                <div
                    aria-hidden="true"
                    className="absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-white/5"
                />
                <div className="relative flex h-full min-h-svh flex-col justify-center gap-8 p-10 text-white xl:p-14">
                    <Logo />
                    <h2 className="max-w-lg font-display text-[40px] leading-[1.08] font-extrabold tracking-tight xl:text-[44px]">
                        Shop from trusted local stores across Uganda.
                    </h2>

                    <ul className="grid max-w-lg grid-cols-3 gap-3">
                        {TILES.map((tile) => (
                            <li
                                key={tile.image}
                                className="overflow-hidden rounded-xl bg-white shadow-lg shadow-black/10"
                            >
                                <img
                                    src={`/images/photos/categories/${tile.image}.jpg`}
                                    alt=""
                                    className="aspect-[4/3] w-full object-cover"
                                />
                                <p className="px-2.5 py-1.5 text-xs font-semibold text-ink">
                                    {tile.name}
                                </p>
                            </li>
                        ))}
                    </ul>

                    {community && (
                        <div className="flex items-center gap-3">
                            <span
                                className="flex -space-x-2"
                                aria-hidden="true"
                            >
                                {community.initials.map((letter, index) => (
                                    <span
                                        key={index}
                                        className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-brand text-xs font-bold text-white ${['bg-amber-600', 'bg-emerald-600', 'bg-rose-600', 'bg-sky-700'][index % 4]}`}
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

                    <div className="flex max-w-lg flex-wrap items-center gap-3 border-t border-white/20 pt-5">
                        <p className="flex items-center gap-1.5 text-sm text-white/90">
                            <Lock aria-hidden="true" className="h-4 w-4" />
                            Secure payment through Flutterwave
                        </p>
                        <ul
                            aria-label="Payment methods"
                            className="flex gap-1.5"
                        >
                            {paymentMethods
                                .filter(
                                    (method) => method.name !== 'Mastercard',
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
            </aside>

            <main className="flex flex-col px-4 pt-4 pb-6 sm:px-6 sm:pt-6 lg:min-h-svh lg:justify-center lg:px-12 lg:py-12">
                <div className="mx-auto w-full max-w-[400px]">{children}</div>
            </main>
        </div>
    );
}
