import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronRight, LayoutGrid } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { categoryPhoto } from '@/lib/category-photos';

type MenuCategory = { id: string; name: string; subcategories: string[] };

/**
 * The header's Categories menu: main categories on the left, the one under the
 * pointer (or focus) on the right with its types and a link to all of it.
 */
export default function CategoryMenu() {
    const categories =
        (usePage().props as { categoryMenu?: MenuCategory[] }).categoryMenu ??
        [];
    const [open, setOpen] = useState(false);
    const [activeId, setActiveId] = useState<string | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const timer = useRef<number>(0);
    const hover = (value: boolean) => {
        window.clearTimeout(timer.current);

        if (value) {
            setOpen(true);
        } else {
            // A short grace period so the pointer can cross the gap.
            timer.current = window.setTimeout(() => setOpen(false), 150);
        }
    };
    const active =
        categories.find((category) => category.id === activeId) ??
        categories[0];

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };
        const outside = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        window.addEventListener('keydown', close);
        window.addEventListener('pointerdown', outside);

        return () => {
            window.removeEventListener('keydown', close);
            window.removeEventListener('pointerdown', outside);
        };
    }, [open]);

    if (categories.length === 0) {
        return (
            <Link
                href="/categories"
                className="flex h-9 items-center gap-2 rounded-lg px-2.5 font-semibold text-brand hover:bg-brand-light"
            >
                <LayoutGrid aria-hidden="true" className="h-4 w-4" />
                Categories
            </Link>
        );
    }

    return (
        <div
            ref={root}
            className="static"
            onMouseEnter={() => hover(true)}
            onMouseLeave={() => hover(false)}
        >
            <button
                type="button"
                aria-expanded={open}
                aria-controls="category-menu"
                onClick={() => setOpen((value) => !value)}
                className="flex h-9 items-center gap-2 rounded-lg px-2.5 font-semibold text-brand hover:bg-brand-light"
            >
                <LayoutGrid aria-hidden="true" className="h-4 w-4" />
                Categories
                <ChevronDown
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {open && (
                <div
                    id="category-menu"
                    className="absolute top-full left-1/2 z-40 w-[min(62rem,calc(100vw-3rem))] -translate-x-1/2 pt-0"
                >
                    <div className="grid max-h-[26rem] grid-cols-[16rem_minmax(0,1fr)] overflow-hidden rounded-b-xl border border-line bg-white shadow-xl">
                        <ul className="overflow-y-auto border-r border-line bg-page/60 py-1.5">
                            {categories.map((category) => {
                                const photo = categoryPhoto(
                                    category.id,
                                    'square',
                                );

                                return (
                                    <li key={category.id}>
                                        <Link
                                            href={`/category/${category.id}`}
                                            onMouseEnter={() =>
                                                setActiveId(category.id)
                                            }
                                            onFocus={() =>
                                                setActiveId(category.id)
                                            }
                                            onClick={() => setOpen(false)}
                                            className={`flex h-10 items-center gap-2.5 px-3 text-sm ${active?.id === category.id ? 'bg-white font-semibold text-brand' : 'text-ink hover:bg-white'}`}
                                        >
                                            {photo ? (
                                                <img
                                                    src={photo}
                                                    alt=""
                                                    width={28}
                                                    height={28}
                                                    loading="lazy"
                                                    className="h-7 w-7 rounded-md object-cover"
                                                />
                                            ) : (
                                                <span className="h-7 w-7 rounded-md bg-brand-light" />
                                            )}
                                            <span className="flex-1 truncate">
                                                {category.name}
                                            </span>
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="h-3.5 w-3.5 text-muted-ink"
                                            />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                        {active && (
                            <div className="flex min-w-0 flex-col p-5">
                                <h2 className="text-lg font-bold text-ink">
                                    {active.name}
                                </h2>
                                <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-0.5 lg:grid-cols-3">
                                    {active.subcategories.map((name) => (
                                        <li key={name}>
                                            <Link
                                                href={`/category/${active.id}?subcategory=${encodeURIComponent(name)}`}
                                                onClick={() => setOpen(false)}
                                                className="flex h-9 items-center rounded-md px-2 text-sm text-ink hover:bg-brand-light hover:text-brand"
                                            >
                                                {name}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-auto flex flex-wrap gap-4 pt-4 text-sm font-semibold text-brand">
                                    <Link
                                        href={`/category/${active.id}`}
                                        onClick={() => setOpen(false)}
                                        className="hover:underline"
                                    >
                                        Shop all {active.name}
                                    </Link>
                                    <Link
                                        href="/categories"
                                        onClick={() => setOpen(false)}
                                        className="hover:underline"
                                    >
                                        All categories
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
