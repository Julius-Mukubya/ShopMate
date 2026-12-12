import { Head, Link } from '@inertiajs/react';
import { Handshake } from 'lucide-react';
import BrokerSearch from '@/components/marketplace/broker-search';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { EmptyState, Pagination } from '@/lib/shop';
import type { Paginated } from '@/lib/shop';

type Broker = {
    id: number;
    name: string;
    since: string | null;
    listingsCount: number;
};

type Props = {
    filters: { search: string };
    brokers: Paginated<Broker>;
};

export default function BrokersPage({ filters, brokers }: Props) {
    return (
        <StorefrontPageLayout>
            <Head title="Brokers — Aire" />
            <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
                <header>
                    <h1 className="text-2xl font-bold tracking-tight">
                        Brokers
                    </h1>
                    <p className="mt-1 text-sm text-muted-ink">
                        Independent traders who sell suppliers&apos; products at
                        their own price. The supplier still keeps the stock and
                        delivers the order.
                    </p>
                </header>
                <BrokerSearch
                    path="/brokers"
                    initial={filters.search}
                    label="Search brokers"
                />
                {brokers.data.length === 0 ? (
                    <EmptyState
                        title={
                            filters.search
                                ? 'No brokers match your search'
                                : 'No brokers are selling yet'
                        }
                    />
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {brokers.data.map((broker) => (
                            <li key={broker.id}>
                                <Link
                                    href={`/brokers/${broker.id}`}
                                    className="flex min-h-20 items-center gap-3 rounded-xl border border-line bg-white p-4 hover:shadow-md"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-light text-lg font-bold text-brand"
                                    >
                                        {broker.name.charAt(0).toUpperCase()}
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate font-semibold">
                                            {broker.name}
                                        </span>
                                        <span className="flex items-center gap-1 text-sm text-muted-ink">
                                            <Handshake
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />
                                            {broker.listingsCount}{' '}
                                            {broker.listingsCount === 1
                                                ? 'product'
                                                : 'products'}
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
