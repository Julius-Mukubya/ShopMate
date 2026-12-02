import { Link } from '@inertiajs/react';

export type CategoryGroup = {
    id: string;
    name: string;
    tiles: { name: string; image: string; href: string }[];
};

/**
 * Big cards, one per category, each holding up to four of its types with a
 * photo, e.g. Fashion: Dresses, Bags, Shoes, Tops & shirts. A type opens the
 * category already filtered to it.
 */
export default function CategoryGroups({
    groups,
    label,
}: {
    groups: CategoryGroup[];
    label: string;
}) {
    if (groups.length === 0) {
        return null;
    }

    return (
        <section aria-label={label}>
            {/* A swipe row on phones; a grid from tablets up. */}
            <ul className="-mx-3.5 flex snap-x [scrollbar-width:none] gap-3 overflow-x-auto px-3.5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
                {groups.map((group) => (
                    <li
                        key={group.id}
                        className="flex w-[78%] shrink-0 snap-start flex-col rounded-xl border border-line bg-white p-3 sm:w-auto"
                    >
                        <h2 className="text-[17px] font-bold text-ink">
                            {group.name}
                        </h2>
                        <ul className="mt-2 grid grid-cols-2 gap-2.5">
                            {group.tiles.map((tile) => (
                                <li key={tile.name}>
                                    <Link
                                        href={tile.href}
                                        className="group block"
                                    >
                                        <img
                                            src={tile.image}
                                            alt=""
                                            width={240}
                                            height={240}
                                            loading="lazy"
                                            decoding="async"
                                            className="aspect-square w-full rounded-lg bg-gray-100 object-cover"
                                        />
                                        <span className="mt-1 block truncate text-[13px] text-ink group-hover:text-brand">
                                            {tile.name}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <Link
                            href={`/category/${group.id}`}
                            className="mt-auto flex min-h-10 items-end pt-2 text-sm font-semibold text-brand hover:text-brand-hover"
                        >
                            See all in {group.name}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
