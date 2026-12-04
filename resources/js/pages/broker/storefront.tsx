import { Head, Link } from '@inertiajs/react';
import { Share2, Store } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { displayCategory, searchable } from '@/components/broker/catalogue';
import { fieldClass, SearchField } from '@/components/broker/ui';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Button } from '@/components/ui/button';
import { brokerListingHref, formatBrokerMoney } from '@/lib/broker';
import { EmptyState, Pagination, Photo } from '@/lib/shop';
import type { BrokerStorefrontProps } from '@/types/broker';

export function BrokerStorefrontContent({
    broker,
    listings,
    preview = false,
}: BrokerStorefrontProps & { preview?: boolean }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const active = listings.data.filter(
        (listing) => listing.status === 'active',
    );
    const categories = [
        ...new Set(
            active.flatMap((listing) =>
                listing.category ? [listing.category] : [],
            ),
        ),
    ].sort();
    const visible = active.filter(
        (listing) =>
            searchable(query, listing.productName, listing.category) &&
            (!category || category === listing.category),
    );

    async function shareShop() {
        const url = window.location.origin + window.location.pathname;
        try {
            if (typeof navigator.share === 'function')
                await navigator.share({ title: broker.name, url });
            else {
                await navigator.clipboard.writeText(url);
                toast.success('Shop link copied');
            }
        } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError'))
                toast.error(
                    'Could not share the shop. Copy the address from your browser.',
                );
        }
    }

    return (
        <div className="space-y-5">
            <header className="overflow-hidden rounded-2xl border border-line bg-white">
                {broker.cover ? (
                    <Photo
                        src={broker.cover}
                        alt=""
                        className="aspect-[3/1] max-h-56 w-full"
                    />
                ) : (
                    <div
                        aria-hidden="true"
                        className="h-20 bg-gradient-to-br from-sky-100 via-blue-50 to-sky-200"
                    />
                )}
                <div className="flex flex-wrap items-start gap-3 p-4 sm:p-6">
                    {broker.avatar ? (
                        <Photo
                            src={broker.avatar}
                            alt=""
                            className="size-14 shrink-0 rounded-full"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-light text-brand"
                        >
                            <Store className="size-6" />
                        </span>
                    )}
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-sky-800">
                            {preview ? 'Shop preview' : 'Aire shop'}
                        </p>
                        <h1 className="text-2xl font-bold break-words text-ink sm:text-3xl">
                            {broker.name}
                        </h1>
                        <p className="mt-1 text-sm text-muted-ink">
                            {[broker.category, broker.location]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        {broker.bio && (
                            <p className="mt-2 max-w-xl text-sm whitespace-pre-wrap text-muted-ink">
                                {broker.bio}
                            </p>
                        )}
                        {broker.rating != null && (
                            <p className="mt-2 text-sm font-semibold">
                                {broker.rating.toFixed(1)} / 5 ·{' '}
                                {broker.reviewCount ?? 0} reviews
                            </p>
                        )}
                        {broker.contact && (
                            <p className="mt-2 text-sm break-words text-muted-ink">
                                Shop contact: {broker.contact}
                            </p>
                        )}
                    </div>
                    {!preview && (
                        <Button
                            variant="outline"
                            className="min-h-11"
                            onClick={() => void shareShop()}
                        >
                            <Share2 className="size-4" /> Share shop
                        </Button>
                    )}
                </div>
            </header>
            <section aria-labelledby="broker-listings" className="space-y-4">
                <div>
                    <h2 id="broker-listings" className="text-lg font-bold">
                        Shop products
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Each product shows the supplier responsible for
                        fulfilling it.
                    </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_13rem]">
                    <SearchField
                        label="Search this shop"
                        value={query}
                        onChange={setQuery}
                    />
                    {categories.length > 0 && (
                        <select
                            aria-label="Product category"
                            value={category}
                            className={fieldClass}
                            onChange={(event) =>
                                setCategory(event.target.value)
                            }
                        >
                            <option value="">All categories</option>
                            {categories.map((value) => (
                                <option key={value} value={value}>
                                    {displayCategory(value)}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
                {!visible.length ? (
                    <EmptyState
                        title={
                            active.length
                                ? 'No products match your search'
                                : 'No active offers yet'
                        }
                    />
                ) : (
                    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                        {visible.map((listing) => {
                            const content = (
                                <>
                                    <Photo
                                        src={listing.image}
                                        alt=""
                                        className="aspect-square w-full"
                                    />
                                    <div className="space-y-1 p-3">
                                        <h3 className="font-medium break-words">
                                            {listing.productName}
                                        </h3>
                                        <p className="text-sm text-muted-ink">
                                            Fulfilled by {listing.sellerName}
                                        </p>
                                        <p className="font-semibold text-brand">
                                            {formatBrokerMoney(
                                                listing.listingPrice,
                                            )}
                                        </p>
                                    </div>
                                </>
                            );
                            return (
                                <li
                                    key={listing.id}
                                    className="min-w-0 overflow-hidden rounded-xl border border-line bg-white"
                                >
                                    {preview ? (
                                        <div>{content}</div>
                                    ) : (
                                        <Link
                                            className="block h-full hover:bg-sky-50/30"
                                            href={brokerListingHref(
                                                listing.productId,
                                                listing.id,
                                            )}
                                        >
                                            {content}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
                {!preview && (query || category) && listings.last_page > 1 && (
                    <p className="text-xs text-slate-600">
                        Search and filters apply to products on this page.
                    </p>
                )}
                {!preview && <Pagination page={listings} />}
            </section>
        </div>
    );
}

export default function BrokerStorefront(props: BrokerStorefrontProps) {
    return (
        <StorefrontPageLayout>
            <Head title={props.broker.name} />
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                <BrokerStorefrontContent {...props} />
            </div>
        </StorefrontPageLayout>
    );
}
