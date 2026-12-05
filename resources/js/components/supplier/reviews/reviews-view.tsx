import { AlertTriangle, Star } from 'lucide-react';
import { useCentre } from '@/components/supplier/centre-api';
import { EmptyPanel, Panel, Pill } from '@/components/supplier/kit';

type Data = {
    count: number;
    average: number | null;
    items: {
        id: number;
        productName: string;
        author: string;
        rating: number;
        comment: string | null;
        verified: boolean;
        at: string | null;
    }[];
};

function Stars({ rating }: { rating: number }) {
    return (
        <span
            className="inline-flex"
            role="img"
            aria-label={`${rating} out of 5`}
        >
            {[1, 2, 3, 4, 5].map((n) => (
                <Star
                    key={n}
                    aria-hidden="true"
                    className={`h-4 w-4 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
                />
            ))}
        </span>
    );
}

/** Published reviews of your products. Reviews hidden by a moderator are not shown or counted. */
export default function ReviewsView() {
    const { data, error } = useCentre<Data>('/seller/centre/reviews');

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Reviews could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading reviews…</p>;
    }

    if (data.count === 0) {
        return (
            <EmptyPanel icon={Star} title="No reviews yet">
                Shoppers can review a product after it has been delivered to
                them.
            </EmptyPanel>
        );
    }

    return (
        <div className="space-y-4">
            <Panel>
                <div className="flex items-center gap-4">
                    <p className="text-4xl font-bold">
                        {data.average?.toFixed(1)}
                    </p>
                    <div>
                        <Stars rating={Math.round(data.average ?? 0)} />
                        <p className="mt-1 text-sm text-muted-ink">
                            From {data.count}{' '}
                            {data.count === 1 ? 'review' : 'reviews'}
                        </p>
                    </div>
                </div>
            </Panel>
            <ul className="space-y-3">
                {data.items.map((review) => (
                    <li
                        key={review.id}
                        className="rounded-2xl border border-line bg-white p-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Stars rating={review.rating} />
                            <span className="text-xs text-muted-ink">
                                {review.productName}
                            </span>
                        </div>
                        {review.comment && (
                            <p className="mt-2 text-sm">{review.comment}</p>
                        )}
                        <p className="mt-1 flex items-center gap-2 text-xs font-medium text-muted-ink">
                            {review.author}
                            {review.verified && (
                                <Pill tone="green">Verified purchase</Pill>
                            )}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}
