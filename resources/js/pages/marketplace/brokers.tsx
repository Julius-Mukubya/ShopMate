import { Head, Link } from '@inertiajs/react';
import { Star } from 'lucide-react';
import BrokerSearch from '@/components/marketplace/broker-search';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { EmptyState, Pagination } from '@/lib/shop';
import type { Paginated } from '@/lib/shop';

type Broker = {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
    listingsCount: number;
    rating: number | null;
    reviewCount: number;
};

type Props = {
    filters: { search: string };
    brokers: Paginated<Broker>;
};

export function BrokerLogo({
    name,
    logo,
    className,
}: {
    name: string;
    logo: string | null;
    className: string;
}) {
    return logo ? (
        <img
            src={logo}
            alt=""
            loading="lazy"
            className={`${className} shrink-0 rounded-full bg-page object-cover`}
        />
    ) : (
        <span
            aria-hidden="true"
            className={`${className} flex shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand`}
        >
            {name.charAt(0).toUpperCase()}
        </span>
    );
}

export default function BrokersPage({ filters, brokers }: Props) {
    return (
        <StorefrontPageLayout>
            <Head title="Broker shops — Aire" />
            <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
                <header>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Broker shops
                    </h1>
                    <p className="mt-1 text-sm text-muted-ink">
                        Independent shops that sell suppliers&apos; products at
                        their own price. Each supplier keeps the stock and
                        delivers the order.
                    </p>
                </header>
                <BrokerSearch
                    path="/brokers"
                    initial={filters.search}
                    label="Search shops"
                />
                {brokers.data.length === 0 ? (
                    <EmptyState
                        title={
                            filters.search
                                ? 'No shops match your search'
                                : 'No broker shops yet'
                        }
                    />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {brokers.data.map((broker) => (
                            <li key={broker.id}>
                                <Link
                                    href={`/brokers/${broker.slug}`}
                                    className="flex min-h-20 items-center gap-3 rounded-xl border border-line bg-white p-4 hover:shadow-md"
                                >
                                    <BrokerLogo
                                        name={broker.name}
                                        logo={broker.logo}
                                        className="h-12 w-12 text-lg"
                                    />
                                    <span className="min-w-0">
                                        <span className="block truncate font-semibold">
                                            {broker.name}
                                        </span>
                                        <span className="flex items-center gap-2 text-sm text-muted-ink">
                                            {broker.listingsCount}{' '}
                                            {broker.listingsCount === 1
                                                ? 'product'
                                                : 'products'}
                                            {broker.rating !== null && (
                                                <span className="flex items-center gap-0.5 text-ink">
                                                    <Star
                                                        aria-hidden="true"
                                                        className="h-3 w-3 fill-warning text-warning"
                                                    />
                                                    {broker.rating} (
                                                    {broker.reviewCount})
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
                <Pagination page={brokers} />
            </div>
        </StorefrontPageLayout>
    );
}
