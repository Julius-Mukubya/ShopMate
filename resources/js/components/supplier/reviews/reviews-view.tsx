import { Star } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    DemoNotice,
    EmptyPanel,
    fieldClass,
    Panel,
    previewToast,
    primaryButton,
    SelectField,
    SourceSwitch,
    useDataSource,
} from '@/components/supplier/kit';
import { productById, sampleReviews } from '@/data/supplier/business';

export function Stars({ rating }: { rating: number }) {
    return (
        <span
            className="flex items-center gap-0.5"
            aria-label={`${rating.toFixed(1)} out of 5 stars`}
            role="img"
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    aria-hidden="true"
                    className={`h-4 w-4 ${rating >= star - 0.25 ? 'fill-amber-400 text-amber-400' : 'text-line'}`}
                />
            ))}
        </span>
    );
}

export default function ReviewsView({ live }: { live: ReactNode }) {
    const [source, setSource] = useDataSource();
    const [stars, setStars] = useState('all');
    const [product, setProduct] = useState('all');
    const [replying, setReplying] = useState<string | null>(null);
    const [reply, setReply] = useState('');
    const [replies, setReplies] = useState<Record<string, string>>({});

    const average =
        sampleReviews.reduce((sum, entry) => sum + entry.rating, 0) /
        sampleReviews.length;
    const list = sampleReviews.filter(
        (entry) =>
            (stars === 'all' || entry.rating === Number(stars)) &&
            (product === 'all' || entry.productId === product),
    );
    const products = [
        ...new Set(sampleReviews.map((entry) => entry.productId)),
    ];

    return (
        <div className="space-y-4">
            <SourceSwitch
                value={source}
                onChange={setSource}
                liveLabel="My reviews"
            />
            {source === 'live' ? (
                live
            ) : (
                <>
                    <DemoNotice>
                        These reviews are examples. Replies are not saved.
                    </DemoNotice>
                    <Panel>
                        <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                            <div className="text-center sm:text-left">
                                <p className="text-5xl font-bold">
                                    {average.toFixed(1)}
                                </p>
                                <div className="mt-1 flex justify-center sm:justify-start">
                                    <Stars rating={average} />
                                </div>
                                <p className="mt-1 text-sm text-muted-ink">
                                    {sampleReviews.length} reviews
                                </p>
                            </div>
                            <ul className="space-y-1.5">
                                {[5, 4, 3, 2, 1].map((value) => {
                                    const count = sampleReviews.filter(
                                        (entry) => entry.rating === value,
                                    ).length;

                                    return (
                                        <li
                                            key={value}
                                            className="flex items-center gap-2 text-sm"
                                        >
                                            <span className="w-10 shrink-0">
                                                {value} star
                                            </span>
                                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                                                <span
                                                    className="block h-full rounded-full bg-amber-400"
                                                    style={{
                                                        width: `${(count / sampleReviews.length) * 100}%`,
                                                    }}
                                                />
                                            </span>
                                            <span className="w-6 shrink-0 text-right text-muted-ink">
                                                {count}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </Panel>
                    <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
                        <SelectField
                            label="Rating"
                            value={stars}
                            onChange={setStars}
                            options={[
                                { value: 'all', label: 'All ratings' },
                                ...[5, 4, 3, 2, 1].map((value) => ({
                                    value: String(value),
                                    label: `${value} stars`,
                                })),
                            ]}
                        />
                        <SelectField
                            label="Product"
                            value={product}
                            onChange={setProduct}
                            options={[
                                { value: 'all', label: 'All products' },
                                ...products.map((id) => ({
                                    value: id,
                                    label: productById[id].name,
                                })),
                            ]}
                        />
                    </div>
                    {list.length === 0 ? (
                        <EmptyPanel icon={Star} title="No reviews match" />
                    ) : (
                        <ul className="space-y-3">
                            {list.map((entry) => (
                                <li
                                    key={entry.id}
                                    className="rounded-2xl border border-line bg-white p-4 sm:p-5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Stars rating={entry.rating} />
                                        <span className="text-xs text-muted-ink">
                                            {entry.daysAgo} days ago
                                        </span>
                                    </div>
                                    <p className="mt-1 text-sm font-medium text-muted-ink">
                                        {productById[entry.productId].name}
                                    </p>
                                    <p className="mt-2 text-sm">
                                        {entry.comment}
                                    </p>
                                    <p className="mt-1 text-xs font-medium text-muted-ink">
                                        {entry.author}
                                    </p>
                                    {(entry.reply || replies[entry.id]) && (
                                        <p className="mt-3 rounded-lg bg-brand-light px-3 py-2 text-sm">
                                            <strong>Your reply:</strong>{' '}
                                            {replies[entry.id] ?? entry.reply}
                                        </p>
                                    )}
                                    {!entry.reply &&
                                        !replies[entry.id] &&
                                        (replying === entry.id ? (
                                            <div className="mt-3 space-y-2">
                                                <textarea
                                                    value={reply}
                                                    onChange={(event) =>
                                                        setReply(
                                                            event.target.value,
                                                        )
                                                    }
                                                    rows={2}
                                                    aria-label="Your reply"
                                                    className={`${fieldClass} py-2`}
                                                />
                                                <button
                                                    type="button"
                                                    disabled={!reply.trim()}
                                                    onClick={() => {
                                                        setReplies((value) => ({
                                                            ...value,
                                                            [entry.id]:
                                                                reply.trim(),
                                                        }));
                                                        setReplying(null);
                                                        setReply('');
                                                        previewToast(
                                                            'Replying to reviews',
                                                        );
                                                    }}
                                                    className={`${primaryButton} disabled:opacity-50`}
                                                >
                                                    Post reply
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setReplying(entry.id)
                                                }
                                                className="mt-2 min-h-11 text-sm font-semibold text-brand"
                                            >
                                                Reply
                                            </button>
                                        ))}
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </div>
    );
}
