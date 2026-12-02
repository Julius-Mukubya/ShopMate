import { Link } from '@inertiajs/react';
import { priceBandHref } from '@/data/home/home-content';
import type { PriceBand } from '@/data/home/home-content';

/** A row of price ranges; swipeable on phones, five across on desktop. */
export default function ShopByPrice({ bands }: { bands: PriceBand[] }) {
    return (
        <ul className="-mx-3.5 flex snap-x [scrollbar-width:none] gap-2.5 overflow-x-auto px-3.5 md:mx-0 md:grid md:grid-cols-5 md:gap-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {bands.map((band) => (
                <li
                    key={band.label}
                    className="w-40 shrink-0 snap-start md:w-auto"
                >
                    <Link
                        href={priceBandHref(band)}
                        className="flex h-full min-h-24 flex-col justify-between rounded-xl border border-line bg-white p-3.5 hover:border-brand hover:bg-brand-light"
                    >
                        <span className="text-xs font-medium text-muted-ink">
                            UGX
                        </span>
                        <span className="text-base leading-tight font-bold text-ink md:text-lg">
                            {band.label}
                        </span>
                        <span className="mt-1 text-xs text-muted-ink">
                            {band.note}
                        </span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
