import { Head, Link, useForm } from '@inertiajs/react';
import { Share2, Star } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import BrokerSearch from '@/components/marketplace/broker-search';
import { ProductGrid } from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { BrokerLogo } from '@/pages/marketplace/brokers';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    Pagination,
} from '@/lib/shop';
import type { Paginated, ProductCardData } from '@/lib/shop';

type Review = {
    id: number;
    author: string;
    rating: number;
    comment: string | null;
    createdAt: string | null;
};

type Props = {
    shop: {
        id: number;
        name: string;
        slug: string;
        url: string;
        description: string | null;
        logo: string | null;
        cover: string | null;
        since: string | null;
        rating: number | null;
        reviewCount: number;
    };
    filters: { search: string; category: string };
    categories: { id: string; name: string }[];
    products: Paginated<ProductCardData>;
    reviews: Review[];
    reviewableOrderId: number | null;
};

const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center rounded-full border px-3 text-sm ${
        active
            ? 'border-brand bg-brand-light font-semibold text-brand'
            : 'border-line bg-white text-ink hover:bg-page'
    }`;

function Stars({ value }: { value: number }) {
    return (
        <span
            role="img"
            aria-label={`${value} out of 5`}
            className="inline-flex gap-0.5"
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    aria-hidden="true"
                    className={`h-4 w-4 ${star <= Math.round(value) ? 'fill-warning text-warning' : 'text-gray-300'}`}
                />
            ))}
        </span>
    );
}

function ReviewForm({ slug }: { slug: string }) {
    const form = useForm({ rating: 5, comment: '' });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(`/brokers/${slug}/reviews`, {
            preserveScroll: true,
            onSuccess: () => form.reset('comment'),
        });
    };

    return (
        <form
            onSubmit={submit}
            className="space-y-3 rounded-xl border border-line bg-white p-4"
        >
            <h3 className="font-semibold">Rate this shop</h3>
            <label className="block text-sm">
                Rating
                <select
                    value={form.data.rating}
                    onChange={(event) =>
                        form.setData('rating', Number(event.target.value))
                    }
                    className={`${inputClass} mt-1 w-full`}
                >
                    {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                            {n} {n === 1 ? 'star' : 'stars'}
                        </option>
                    ))}
                </select>
            </label>
            <label className="block text-sm">
                Comment (optional)
                <textarea
                    value={form.data.comment}
                    maxLength={1000}
                    rows={3}
                    onChange={(event) =>
                        form.setData('comment', event.target.value)
                    }
                    className={`${inputClass} mt-1 w-full`}
                />
            </label>
            <Errors errors={form.errors} />
            <button
                type="submit"
                disabled={form.processing}
                className={buttonClass}
            >
                {form.processing ? 'Sending…' : 'Send review'}
            </button>
        </form>
    );
}

export default function BrokerStorefrontPage({
    shop,
    filters,
    categories,
    products,
    reviews,
    reviewableOrderId,
}: Props) {
    async function share() {
        const url = `${window.location.origin}${shop.url}`;

        try {
            if (typeof navigator.share === 'function') {
                await navigator.share({ title: shop.name, url });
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

    const search = filters.search
        ? `&search=${encodeURIComponent(filters.search)}`
        : '';

    return (
        <StorefrontPageLayout>
            <Head title={`${shop.name} — Aire`}>
                {shop.description && (
                    <meta
                        head-key="description"
                        name="description"
                        content={shop.description}
                    />
                )}
            </Head>
            <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
                <header className="overflow-hidden rounded-2xl border border-line bg-white">
                    {shop.cover && (
                        <img
                            src={shop.cover}
                            alt=""
                            className="aspect-[3/1] max-h-56 w-full object-cover"
                        />
                    )}
                    <div className="flex flex-wrap items-center gap-4 p-4 sm:p-6">
                        <BrokerLogo
                            name={shop.name}
                            logo={shop.logo}
                            className="h-16 w-16 text-2xl"
                        />
                        <div className="min-w-0 flex-1">
                            <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                                {shop.name}
                            </h1>
                            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-ink">
                                {shop.rating !== null ? (
                                    <>
                                        <Stars value={shop.rating} />
                                        {shop.rating} ({shop.reviewCount})
                                    </>
                                ) : (
                                    <span>No reviews yet</span>
                                )}
                                <span>
                                    · {products.total}{' '}
                                    {products.total === 1
                                        ? 'product'
                                        : 'products'}
                                </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-ink">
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
                    </div>
                    {shop.description && (
                        <p className="border-t border-line px-4 py-3 text-sm text-ink sm:px-6">
                            {shop.description}
                        </p>
                    )}
                </header>

                <BrokerSearch
                    path={shop.url}
                    initial={filters.search}
                    label={`Search ${shop.name}`}
                    keep={{ category: filters.category }}
                />
                {categories.length > 1 && (
                    <nav
                        aria-label="Categories"
                        className="flex flex-wrap gap-2"
                    >
                        <Link
                            href={`${shop.url}${search ? `?${search.slice(1)}` : ''}`}
                            className={chip(filters.category === '')}
                        >
                            All
                        </Link>
                        {categories.map((category) => (
                            <Link
                                key={category.id}
                                href={`${shop.url}?category=${encodeURIComponent(category.id)}${search}`}
                                className={chip(
                                    filters.category === category.id,
                                )}
                            >
                                {category.name}
                            </Link>
                        ))}
                    </nav>
                )}

                {products.data.length === 0 ? (
                    <EmptyState
                        title={
                            filters.search || filters.category
                                ? 'No products match'
                                : 'Nothing is on sale in this shop right now'
                        }
                    >
                        {filters.search || filters.category
                            ? 'Try another word or category.'
                            : 'Check back soon.'}
                    </EmptyState>
                ) : (
                    <ProductGrid products={products.data} />
                )}
                <Pagination page={products} />

                <section aria-label="Reviews" className="space-y-3">
                    <h2 className="text-lg font-bold">Reviews</h2>
                    {reviewableOrderId !== null && (
                        <ReviewForm slug={shop.slug} />
                    )}
                    {reviews.length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            No reviews yet.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {reviews.map((review) => (
                                <li
                                    key={review.id}
                                    className="rounded-xl border border-line bg-white p-4"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold">
                                            {review.author}
                                        </span>
                                        <Stars value={review.rating} />
                                    </div>
                                    {review.comment && (
                                        <p className="mt-1 text-sm">
                                            {review.comment}
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-muted-ink">
                                        Verified purchase · {review.createdAt}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </StorefrontPageLayout>
    );
}
