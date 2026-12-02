import { Head, Link, router, usePage } from '@inertiajs/react';
import { LayoutGrid, List, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import Carousel from '@/components/marketplace/carousel';
import {
    FeaturedShopCard,
    NewShopCard,
    ShopGridCard,
    ShopListRow,
} from '@/components/marketplace/shop-cards';
import type { DirectoryShop } from '@/components/marketplace/shop-cards';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { categoryPhoto } from '@/lib/category-photos';
import { Pagination } from '@/lib/shop';
import type { Paginated } from '@/lib/shop';

type Filters = {
    search: string;
    category: string;
    location: string;
    verified: boolean;
    brokers: boolean;
    sort: string;
};

type Props = {
    filters: Filters;
    categories: { id: string; name: string }[];
    locations: string[];
    shops: Paginated<DirectoryShop>;
    featured: DirectoryShop[];
    newShops: DirectoryShop[];
    following: number[];
};

const sorts = [
    { value: 'popular', label: 'Popular' },
    { value: 'rated', label: 'Top rated' },
    { value: 'newest', label: 'Newest' },
    { value: 'products', label: 'Most products' },
];

const select =
    'h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none';

/** Filters and the grid/list choice live in the URL, so a link shares them. */
const toQuery = (filters: Filters, view: string) =>
    Object.fromEntries(
        Object.entries({
            search: filters.search,
            category: filters.category,
            location: filters.location,
            verified: filters.verified ? '1' : '',
            brokers: filters.brokers ? '1' : '',
            sort: filters.sort === 'popular' ? '' : filters.sort,
            view: view === 'list' ? 'list' : '',
        }).filter(([, value]) => value !== ''),
    );

/**
 * Every shop shown gets its own cover: its product photo, else its
 * category's photo if no other shop on the page has it, else a plain tint.
 */
function assignCovers(shops: DirectoryShop[]) {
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

function Switch({
    checked,
    onChange,
    children,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    children: ReactNode;
}) {
    return (
        <label className="flex h-10 cursor-pointer items-center gap-2 text-sm text-ink">
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-gray-300'}`}
            >
                <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[1.125rem]' : 'left-0.5'}`}
                />
            </button>
            {children}
        </label>
    );
}

export default function SuppliersPage({
    filters,
    categories,
    locations,
    shops,
    featured,
    newShops,
    following,
}: Props) {
    const { url } = usePage();
    const { sellHref } = useAccount();
    const view =
        new URLSearchParams(url.split('?')[1] ?? '').get('view') === 'list'
            ? 'list'
            : 'grid';
    const [search, setSearch] = useState(filters.search);
    const [sheetOpen, setSheetOpen] = useState(false);
    const followed = new Set(following);
    const covers = assignCovers([...featured, ...shops.data]);
    const filtered =
        filters.search !== '' ||
        filters.category !== '' ||
        filters.location !== '' ||
        filters.verified ||
        filters.brokers;

    const apply = (next: Filters, nextView = view) =>
        router.get('/suppliers', toQuery(next, nextView), {
            preserveScroll: true,
            preserveState: true,
        });
    const cleared: Filters = {
        search: '',
        category: '',
        location: '',
        verified: false,
        brokers: false,
        sort: filters.sort,
    };

    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        apply({ ...filters, search: search.trim() });
    };

    const categoryButtons = (
        <div className="flex flex-wrap gap-2">
            {[{ id: '', name: 'All' }, ...categories].map((category) => {
                const on = filters.category === category.id;

                return (
                    <button
                        key={category.id || 'all'}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                            apply({ ...filters, category: category.id })
                        }
                        className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:border-brand'}`}
                    >
                        {category.name}
                    </button>
                );
            })}
        </div>
    );

    const otherFilters = (
        <>
            <select
                aria-label="Location"
                value={filters.location}
                onChange={(event) =>
                    apply({ ...filters, location: event.target.value })
                }
                className={select}
            >
                <option value="">All Uganda</option>
                {locations.map((location) => (
                    <option key={location}>{location}</option>
                ))}
            </select>
            <Switch
                checked={filters.verified}
                onChange={(verified) => apply({ ...filters, verified })}
            >
                Verified only
            </Switch>
            <Switch
                checked={filters.brokers}
                onChange={(brokers) => apply({ ...filters, brokers })}
            >
                Open to brokers
            </Switch>
        </>
    );

    const count = `${shops.total.toLocaleString('en-UG')} ${shops.total === 1 ? 'shop' : 'shops'} found`;
    const activeCount = [
        filters.category,
        filters.location,
        filters.verified,
        filters.brokers,
    ].filter(Boolean).length;

    return (
        <StorefrontPageLayout>
            <Head title="Shops and suppliers — ShopMate" />
            <div className="mx-auto max-w-[1440px] px-3.5 py-5 md:px-6 lg:px-8">
                <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-ink sm:text-3xl">
                            Shops and suppliers
                        </h1>
                        <p className="mt-1 text-sm text-muted-ink">
                            Buy straight from local shops, or resell their
                            products and earn from your markup.
                        </p>
                    </div>
                    <form
                        onSubmit={submitSearch}
                        role="search"
                        className="relative w-full md:max-w-sm"
                    >
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
                        />
                        <input
                            type="search"
                            aria-label="Search shops"
                            placeholder="Search shops"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className="h-11 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-base text-ink focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm"
                        />
                    </form>
                </div>
            </div>

            {/* Stays at the top while scrolling. */}
            <div className="sticky top-0 z-30 border-y border-line bg-white/95 backdrop-blur">
                <div className="mx-auto max-w-[1440px] px-3.5 py-2.5 md:px-6 lg:px-8">
                    <div className="hidden lg:block">{categoryButtons}</div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:mt-2.5">
                        <button
                            type="button"
                            onClick={() => setSheetOpen(true)}
                            className="flex h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink lg:hidden"
                        >
                            <SlidersHorizontal
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            Filters
                            {activeCount > 0 && (
                                <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                                    {activeCount}
                                </span>
                            )}
                        </button>
                        <div className="hidden items-center gap-4 lg:flex">
                            {otherFilters}
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                            <p
                                className="hidden text-sm text-muted-ink sm:block"
                                aria-live="polite"
                            >
                                {count}
                            </p>
                            <select
                                aria-label="Sort shops"
                                value={filters.sort}
                                onChange={(event) =>
                                    apply({
                                        ...filters,
                                        sort: event.target.value,
                                    })
                                }
                                className={select}
                            >
                                {sorts.map((sort) => (
                                    <option key={sort.value} value={sort.value}>
                                        {sort.label}
                                    </option>
                                ))}
                            </select>
                            <div
                                role="group"
                                aria-label="Show shops as"
                                className="flex rounded-lg border border-line bg-white p-0.5"
                            >
                                {(
                                    [
                                        ['grid', LayoutGrid, 'Grid'],
                                        ['list', List, 'List'],
                                    ] as const
                                ).map(([value, Icon, text]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={view === value}
                                        aria-label={text}
                                        onClick={() => apply(filters, value)}
                                        className={`flex h-8 w-9 items-center justify-center rounded-md ${view === value ? 'bg-brand text-white' : 'text-ink hover:bg-page'}`}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    <p className="mt-1.5 text-sm text-muted-ink sm:hidden">
                        {count}
                    </p>
                </div>
            </div>

            <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-3.5 py-6 md:px-6 lg:px-8">
                {featured.length > 0 && (
                    <section aria-labelledby="featured-shops">
                        <h2
                            id="featured-shops"
                            className="mb-3 text-lg font-bold text-ink md:text-[22px]"
                        >
                            Featured shops
                        </h2>
                        <Carousel label="Featured shops" size="cards">
                            {featured.map((shop) => (
                                <li key={shop.id}>
                                    <FeaturedShopCard
                                        shop={shop}
                                        cover={covers.get(shop.id) ?? null}
                                    />
                                </li>
                            ))}
                        </Carousel>
                    </section>
                )}

                <section aria-labelledby="all-shops">
                    <h2
                        id="all-shops"
                        className="mb-3 text-lg font-bold text-ink md:text-[22px]"
                    >
                        {filtered ? 'Matching shops' : 'All shops'}
                    </h2>
                    {shops.data.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-line bg-white px-4 py-10 text-center">
                            <p className="font-semibold text-ink">
                                No shops match these filters
                            </p>
                            <p className="mt-1 text-sm text-muted-ink">
                                Try another category or place.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    apply(cleared);
                                }}
                                className="mt-3 inline-flex h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
                            >
                                Clear filters
                            </button>
                        </div>
                    ) : view === 'list' ? (
                        <ul className="space-y-3">
                            {shops.data.map((shop) => (
                                <li key={shop.id}>
                                    <ShopListRow
                                        shop={shop}
                                        following={followed.has(shop.id)}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {shops.data.map((shop) => (
                                <li key={shop.id}>
                                    <ShopGridCard
                                        shop={shop}
                                        cover={covers.get(shop.id) ?? null}
                                        following={followed.has(shop.id)}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                    <Pagination page={shops} />
                </section>

                {newShops.length > 0 && (
                    <section aria-labelledby="new-shops">
                        <h2
                            id="new-shops"
                            className="mb-3 text-lg font-bold text-ink md:text-[22px]"
                        >
                            New on ShopMate
                        </h2>
                        <Carousel label="New on ShopMate" size="compact">
                            {newShops.map((shop) => (
                                <li key={shop.id}>
                                    <NewShopCard shop={shop} />
                                </li>
                            ))}
                        </Carousel>
                    </section>
                )}

                <section className="flex flex-col items-start gap-3 rounded-xl bg-brand p-5 text-white sm:flex-row sm:items-center sm:justify-between md:p-6">
                    <div>
                        <h2 className="text-lg font-bold md:text-xl">
                            Own a shop? Start selling on ShopMate
                        </h2>
                        <p className="text-sm text-white/85">
                            Reach buyers across Uganda. Listing your products is
                            free.
                        </p>
                    </div>
                    <Link
                        href={sellHref}
                        className="flex h-11 shrink-0 items-center rounded-lg bg-white px-5 text-sm font-semibold text-brand hover:bg-brand-light"
                    >
                        Sell on ShopMate
                    </Link>
                </section>
            </div>

            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85vh] gap-0 overflow-y-auto rounded-t-2xl bg-white p-0"
                >
                    <SheetHeader className="border-b border-line p-4">
                        <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="space-y-4 p-4">
                        <div>
                            <p className="mb-2 text-sm font-semibold text-ink">
                                Category
                            </p>
                            {categoryButtons}
                        </div>
                        <div className="flex flex-col items-start gap-2">
                            {otherFilters}
                        </div>
                        <button
                            type="button"
                            onClick={() => setSheetOpen(false)}
                            className="flex h-11 w-full items-center justify-center rounded-lg bg-brand text-sm font-semibold text-white"
                        >
                            Show {count.replace(' found', '')}
                        </button>
                    </div>
                </SheetContent>
            </Sheet>
        </StorefrontPageLayout>
    );
}
