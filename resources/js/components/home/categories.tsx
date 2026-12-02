import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { CategoryTile } from '@/data/home/home-content';

/** Illustrated shortcuts: four across on phones, a single row on desktop. */
export function CategoryGrid({
    tiles,
    className = '',
}: {
    tiles: CategoryTile[];
    className?: string;
}) {
    return (
        <nav aria-label="Categories" className={className}>
            <ul className="flex [scrollbar-width:none] gap-1 overflow-x-auto md:grid md:grid-cols-8 md:gap-y-2 md:overflow-visible lg:grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] [&::-webkit-scrollbar]:hidden">
                {tiles.map((tile) => (
                    <li
                        key={tile.label}
                        className="w-19 shrink-0 md:w-auto md:min-w-0"
                    >
                        <Link
                            href={tile.href}
                            className="group flex flex-col items-center gap-1 rounded-lg py-1 active:opacity-70"
                        >
                            <span
                                className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl md:h-18 md:w-18 ${tile.tint}`}
                            >
                                {/* Categories are photos that fill the tile; "View all" stays an icon. */}
                                <img
                                    src={tile.image}
                                    alt=""
                                    width={72}
                                    height={72}
                                    className={`motion-safe:transition-transform motion-safe:group-hover:scale-105 ${
                                        tile.id
                                            ? 'h-full w-full object-cover'
                                            : 'h-13 w-13 md:h-16 md:w-16'
                                    }`}
                                />
                            </span>
                            <span className="line-clamp-2 max-w-full text-center text-[11px] leading-tight font-medium text-ink min-[22.5rem]:text-xs">
                                {tile.label}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

export function DesktopCategorySidebar({ tiles }: { tiles: CategoryTile[] }) {
    return (
        <nav
            aria-label="Browse categories"
            className="hidden h-80 overflow-hidden rounded-xl border border-line bg-white py-1 lg:block"
        >
            <ul className="flex h-full flex-col justify-between">
                {tiles.map((tile) => (
                    <li key={tile.label}>
                        <Link
                            href={tile.href}
                            className="flex h-7.5 items-center gap-2.5 px-3 text-sm text-ink hover:bg-brand-light hover:text-brand"
                        >
                            <img
                                src={tile.image}
                                alt=""
                                width={24}
                                height={24}
                                className="h-6 w-6 rounded-md object-cover"
                            />
                            <span className="flex-1 truncate">
                                {tile.id ? tile.label : 'All categories'}
                            </span>
                            <ChevronRight
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-muted-ink"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
