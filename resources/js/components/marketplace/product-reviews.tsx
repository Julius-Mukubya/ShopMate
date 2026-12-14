import { router, useForm, usePage } from '@inertiajs/react';
import { Star } from 'lucide-react';
import { useState } from 'react';
import ReportButton from '@/components/report-button';
import { Button } from '@/components/ui/button';

export type ProductReviewData = {
    reviews: {
        id: number;
        author: string;
        rating: number;
        comment: string | null;
        verified: boolean;
        createdAt: string | null;
    }[];
    reviewSummary: {
        count: number;
        average: number | null;
        distribution: Record<string, number>;
    };
    reviewPaging: {
        page: number;
        hasMore: boolean;
        sort: string;
        stars: number | null;
    };
    myReview: { rating: number; comment: string | null; status: string } | null;
    canReview: boolean;
};

const SORTS: [string, string][] = [
    ['newest', 'Newest first'],
    ['highest', 'Highest rated'],
    ['lowest', 'Lowest rated'],
];

function Row({ rating }: { rating: number }) {
    return (
        <span
            className="inline-flex items-center"
            role="img"
            aria-label={`${rating} out of 5 stars`}
        >
            {[1, 2, 3, 4, 5].map((n) => (
                <Star
                    key={n}
                    aria-hidden="true"
                    className={`size-3.5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                />
            ))}
        </span>
    );
}

/**
 * The reviews of one product: the real numbers, filters, pages, and (for someone with a delivered order)
 * a form to rate it. Everything shown comes from stored reviews.
 */
export default function ProductReviews({
    productId,
    data,
}: {
    productId: number;
    data: ProductReviewData;
}) {
    const { auth } = usePage<{ auth?: { user?: unknown } }>().props;
    const [editing, setEditing] = useState(false);
    const form = useForm({
        rating: data.myReview?.rating ?? 0,
        comment: data.myReview?.comment ?? '',
    });
    const { reviewSummary: summary, reviewPaging: paging } = data;

    const go = (changes: Record<string, string | number | null>) =>
        router.get(
            window.location.pathname,
            {
                ...Object.fromEntries(
                    new URLSearchParams(window.location.search),
                ),
                reviews_sort: paging.sort,
                reviews_stars: paging.stars,
                ...changes,
            },
            { preserveState: true, preserveScroll: true, only: ['product'] },
        );

    return (
        <div className="mt-2 space-y-3 text-[13px]">
            {summary.count > 0 ? (
                <div className="flex flex-wrap items-center gap-4">
                    <div>
                        <p className="text-2xl font-bold">
                            {summary.average?.toFixed(1)}
                        </p>
                        <Row rating={Math.round(summary.average ?? 0)} />
                        <p className="text-xs text-muted-ink">
                            {summary.count}{' '}
                            {summary.count === 1 ? 'review' : 'reviews'}
                        </p>
                    </div>
                    <ul className="min-w-40 flex-1 space-y-1">
                        {[5, 4, 3, 2, 1].map((stars) => {
                            const n = summary.distribution[String(stars)] ?? 0;

                            return (
                                <li key={stars}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            go({
                                                reviews_stars:
                                                    paging.stars === stars
                                                        ? null
                                                        : stars,
                                                reviews_page: 1,
                                            })
                                        }
                                        className={`flex w-full items-center gap-2 text-xs ${paging.stars === stars ? 'font-bold' : ''}`}
                                        aria-pressed={paging.stars === stars}
                                    >
                                        <span className="w-8 text-left">
                                            {stars}★
                                        </span>
                                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200">
                                            <span
                                                className="block h-full bg-amber-400"
                                                style={{
                                                    width: `${(n / summary.count) * 100}%`,
                                                }}
                                            />
                                        </span>
                                        <span className="w-6 text-right">
                                            {n}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ) : (
                <p className="text-muted-ink">No reviews yet.</p>
            )}

            {data.canReview && (
                <div className="rounded-xl border border-line p-3">
                    {data.myReview && !editing ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p>
                                Your review:{' '}
                                <Row rating={data.myReview.rating} />
                                {data.myReview.status === 'hidden' &&
                                    ' (hidden by our team)'}
                            </p>
                            {data.myReview.status !== 'hidden' && (
                                <button
                                    type="button"
                                    onClick={() => setEditing(true)}
                                    className="font-semibold text-brand underline"
                                >
                                    Edit your review
                                </button>
                            )}
                        </div>
                    ) : (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(`/products/${productId}/reviews`, {
                                    preserveScroll: true,
                                    onSuccess: () => setEditing(false),
                                });
                            }}
                            className="space-y-2"
                        >
                            <p className="font-semibold">
                                {data.myReview
                                    ? 'Edit your review'
                                    : 'Rate this product'}
                            </p>
                            <div
                                role="radiogroup"
                                aria-label="Your rating"
                                className="flex gap-1"
                            >
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <button
                                        key={n}
                                        type="button"
                                        role="radio"
                                        aria-checked={form.data.rating === n}
                                        aria-label={`${n} star${n > 1 ? 's' : ''}`}
                                        onClick={() =>
                                            form.setData('rating', n)
                                        }
                                        className="flex size-10 items-center justify-center"
                                    >
                                        <Star
                                            aria-hidden="true"
                                            className={`size-6 ${n <= form.data.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                                        />
                                    </button>
                                ))}
                            </div>
                            <textarea
                                value={form.data.comment}
                                maxLength={2000}
                                rows={3}
                                placeholder="Tell others about it (optional)"
                                onChange={(e) =>
                                    form.setData('comment', e.target.value)
                                }
                                className="block w-full rounded-xl border border-gray-300 px-3 py-2"
                            />
                            {form.errors.rating && (
                                <p role="alert" className="text-red-700">
                                    {form.errors.rating}
                                </p>
                            )}
                            <Button
                                type="submit"
                                disabled={
                                    form.processing || form.data.rating === 0
                                }
                            >
                                {form.processing ? 'Saving…' : 'Submit review'}
                            </Button>
                        </form>
                    )}
                </div>
            )}
            {!data.canReview && auth?.user && (
                <p className="text-xs text-muted-ink">
                    You can review this product after an order of it is
                    delivered to you.
                </p>
            )}

            {summary.count > 0 && (
                <label className="flex items-center gap-2 text-xs">
                    Sort by
                    <select
                        value={paging.sort}
                        onChange={(e) =>
                            go({
                                reviews_sort: e.target.value,
                                reviews_page: 1,
                            })
                        }
                        className="min-h-9 rounded-lg border border-gray-300 px-2"
                    >
                        {SORTS.map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                    {paging.stars !== null && (
                        <button
                            type="button"
                            onClick={() =>
                                go({ reviews_stars: null, reviews_page: 1 })
                            }
                            className="font-semibold text-brand underline"
                        >
                            Showing {paging.stars}★ only · show all
                        </button>
                    )}
                </label>
            )}

            {data.reviews.length > 0 && (
                <ul className="divide-y divide-line">
                    {data.reviews.map((review) => (
                        <li key={review.id} className="py-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-ink">
                                    {review.author}
                                    {review.verified && (
                                        <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">
                                            Verified purchase
                                        </span>
                                    )}
                                </span>
                                <Row rating={review.rating} />
                            </div>
                            {review.comment && (
                                <p className="mt-1 leading-5 text-ink/80">
                                    {review.comment}
                                </p>
                            )}
                            <div className="mt-1 flex items-center justify-between text-xs text-muted-ink">
                                <span>{review.createdAt}</span>
                                {auth?.user && (
                                    <ReportButton
                                        type="review"
                                        id={review.id}
                                        label="Report"
                                    />
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {(paging.page > 1 || paging.hasMore) && (
                <nav
                    aria-label="Review pages"
                    className="flex items-center justify-between font-semibold text-brand"
                >
                    {paging.page > 1 ? (
                        <button
                            type="button"
                            className="underline"
                            onClick={() =>
                                go({ reviews_page: paging.page - 1 })
                            }
                        >
                            Previous reviews
                        </button>
                    ) : (
                        <span />
                    )}
                    {paging.hasMore && (
                        <button
                            type="button"
                            className="underline"
                            onClick={() =>
                                go({ reviews_page: paging.page + 1 })
                            }
                        >
                            More reviews
                        </button>
                    )}
                </nav>
            )}
        </div>
    );
}
