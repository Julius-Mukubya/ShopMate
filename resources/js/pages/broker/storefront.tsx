import { Head, Link } from '@inertiajs/react';
import { Store } from 'lucide-react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { brokerListingHref, formatBrokerMoney } from '@/lib/broker';
import { EmptyState, Pagination, Photo } from '@/lib/shop';
import type { BrokerStorefrontProps } from '@/types/broker';

export default function BrokerStorefront({
    broker,
    listings,
}: BrokerStorefrontProps) {
    return (
        <StorefrontPageLayout>
            <Head title={`${broker.name} · Broker storefront`} />
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <header className="mb-8 flex items-start gap-4 border-b border-line pb-6">
                    {broker.avatar ? (
                        <Photo
                            src={broker.avatar}
                            alt=""
                            className="size-16 shrink-0 rounded-full"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-light text-brand"
                        >
                            <Store className="size-7" />
                        </span>
                    )}
                    <div className="min-w-0">
                        <p className="text-sm text-muted-ink">
                            ShopMate broker
                        </p>
                        <h1 className="text-2xl font-bold break-words text-ink sm:text-3xl">
                            {broker.name}
                        </h1>
                        {broker.bio && (
                            <p className="mt-2 max-w-2xl text-sm text-muted-ink">
                                {broker.bio}
                            </p>
                        )}
                    </div>
                </header>

                <section aria-labelledby="broker-listings">
                    <h2
                        id="broker-listings"
                        className="mb-4 text-lg font-semibold"
                    >
                        Available offers
                    </h2>
                    {listings.data.length === 0 ? (
                        <EmptyState title="No active offers" />
                    ) : (
                        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                            {listings.data.map((listing) => (
                                <li key={listing.id} className="min-w-0">
                                    <Link
                                        href={brokerListingHref(
                                            listing.productId,
                                            listing.id,
                                        )}
                                        className="block h-full overflow-hidden rounded-xl border border-line bg-white hover:shadow-sm focus-visible:ring-2 focus-visible:ring-brand"
                                    >
                                        <Photo
                                            src={listing.image}
                                            alt=""
                                            className="aspect-square w-full"
                                        />
                                        <div className="space-y-1 p-3">
                                            <h3 className="font-medium break-words text-ink">
                                                {listing.productName}
                                            </h3>
                                            <p className="text-sm text-muted-ink">
                                                Fulfilled by{' '}
                                                {listing.sellerName}
                                            </p>
                                            <p className="font-semibold text-brand">
                                                {formatBrokerMoney(
                                                    listing.listingPrice,
                                                )}
                                            </p>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                    <Pagination page={listings} />
                </section>
            </main>
        </StorefrontPageLayout>
    );
}
