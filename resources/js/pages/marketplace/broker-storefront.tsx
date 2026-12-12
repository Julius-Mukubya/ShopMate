import { Head, Link } from '@inertiajs/react';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';
import BrokerSearch from '@/components/marketplace/broker-search';
import { ProductGrid } from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { buttonClass, EmptyState, Pagination } from '@/lib/shop';
import type { Paginated, ProductCardData } from '@/lib/shop';

type Props = {
    broker: { id: number; name: string; since: string | null };
    filters: { search: string };
    products: Paginated<ProductCardData>;
};

export default function BrokerStorefrontPage({
    broker,
    filters,
    products,
}: Props) {
    async function share() {
        const url = `${window.location.origin}/brokers/${broker.id}`;

        try {
            if (typeof navigator.share === 'function') {
                await navigator.share({ title: broker.name, url });
            } else {
                await navigator.clipboard.writeText(url);
                toast.success('Shop link copied');
            }
        } catch (error) {
            if (
                !(error instanceof DOMException && error.name === 'AbortError')
            ) {
                toast.error(
                    'Could not share. Copy the address from your browser.',
                );
            }
        }
    }

    return (
        <StorefrontPageLayout>
            <Head title={`${broker.name} — Broker on Aire`} />
            <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
                <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-4 sm:p-6">
                    <span
                        aria-hidden="true"
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-light text-2xl font-bold text-brand"
                    >
                        {broker.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                        <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                            {broker.name}
                        </h1>
                        <p className="text-sm text-muted-ink">
                            Broker on Aire · {products.total}{' '}
                            {products.total === 1 ? 'product' : 'products'}.
                            Each supplier prepares and delivers its own
                            products.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={share}
                        className={buttonClass}
                    >
                        <Share2
                            aria-hidden="true"
                            className="mr-2 inline h-4 w-4"
                        />
                        Share
                    </button>
                </header>
                <BrokerSearch
                    path={`/brokers/${broker.id}`}
                    initial={filters.search}
                    label={`Search ${broker.name}`}
                />
                {products.data.length === 0 ? (
                    <EmptyState title="No products match your search" />
                ) : (
                    <ProductGrid products={products.data} />
                )}
                <Pagination page={products} />
                <p className="text-center text-sm">
                    <Link
                        href="/brokers"
                        className="text-brand hover:underline"
                    >
                        All brokers
                    </Link>
                </p>
            </div>
        </StorefrontPageLayout>
    );
}
