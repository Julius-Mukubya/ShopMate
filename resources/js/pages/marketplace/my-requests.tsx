import { Head, Link, router } from '@inertiajs/react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { buttonClass, money, secondaryButtonClass } from '@/lib/shop';

type Mine = {
    items: {
        id: number;
        title: string;
        quantity: number;
        budgetMin: number;
        budgetMax: number;
        statusLabel: string;
        offersCount: number;
        image: string | null;
        canReopen: boolean;
        expiresAt: string | null;
    }[];
    page: number;
    hasMore: boolean;
    counts: Record<string, number>;
    group: string;
};

const groups: [string, string][] = [
    ['active', 'Open'],
    ['selected', 'Offer chosen'],
    ['ordered', 'Ordered'],
    ['completed', 'Completed'],
    ['closed', 'Cancelled or expired'],
];

/** The customer's requests, by where each one stands, with what can be done next. */
export default function MyRequests({ mine }: { mine: Mine }) {
    const go = (group: string, page = 1) =>
        router.get(
            '/my/requests',
            { group, page },
            { preserveScroll: true, preserveState: true },
        );

    return (
        <StorefrontPageLayout>
            <Head title="My requests — Aire" />
            <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
                <div className="flex items-center justify-between gap-3">
                    <h1 className="text-xl font-bold">My requests</h1>
                    <Link href="/requests?new=1" className={buttonClass}>
                        New request
                    </Link>
                </div>
                <div className="flex gap-1 overflow-x-auto">
                    {groups.map(([id, name]) => (
                        <button
                            key={id}
                            onClick={() => go(id)}
                            className={`shrink-0 rounded-full border px-3 py-2 text-sm font-medium ${mine.group === id ? 'border-primary bg-primary/10 text-primary' : 'border-gray-300 text-gray-700'}`}
                        >
                            {name} ({mine.counts[id] ?? 0})
                        </button>
                    ))}
                </div>
                {mine.items.length === 0 && (
                    <p className="py-8 text-center text-sm text-gray-600">
                        No requests here.
                    </p>
                )}
                <ul className="space-y-2">
                    {mine.items.map((item) => (
                        <li
                            key={item.id}
                            className="flex gap-3 rounded-xl border border-gray-200 bg-white p-3 text-sm"
                        >
                            {item.image && (
                                <img
                                    src={item.image}
                                    alt=""
                                    width={64}
                                    height={64}
                                    className="size-16 shrink-0 rounded-lg object-cover"
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">
                                    {item.title}
                                </p>
                                <p className="text-gray-600">
                                    {item.quantity} wanted · budget{' '}
                                    {money(item.budgetMin)} –{' '}
                                    {money(item.budgetMax)}
                                </p>
                                <p className="text-gray-600">
                                    {item.statusLabel} · {item.offersCount}{' '}
                                    {item.offersCount === 1
                                        ? 'offer'
                                        : 'offers'}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    <Link
                                        href={`/requests/${item.id}`}
                                        className={secondaryButtonClass}
                                    >
                                        {mine.group === 'selected'
                                            ? 'Go to your choice'
                                            : 'Open'}
                                    </Link>
                                    {mine.group === 'selected' && (
                                        <Link
                                            href="/cart"
                                            className={buttonClass}
                                        >
                                            Go to cart
                                        </Link>
                                    )}
                                    {item.canReopen && (
                                        <button
                                            type="button"
                                            className={buttonClass}
                                            onClick={() =>
                                                router.post(
                                                    `/requests/${item.id}/reopen`,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            Reopen request
                                        </button>
                                    )}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
                <div className="flex justify-between text-sm">
                    {mine.page > 1 ? (
                        <button
                            className={secondaryButtonClass}
                            onClick={() => go(mine.group, mine.page - 1)}
                        >
                            Newer
                        </button>
                    ) : (
                        <span />
                    )}
                    {mine.hasMore && (
                        <button
                            className={secondaryButtonClass}
                            onClick={() => go(mine.group, mine.page + 1)}
                        >
                            Older
                        </button>
                    )}
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
