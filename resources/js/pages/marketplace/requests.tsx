import { Head, Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import RequestCard from '@/components/marketplace/request-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { mockRequests } from '@/data/mock-requests';

type RequestFilter = 'all' | 'open' | 'offers_received' | 'accepted' | 'closed';

const filters: { id: RequestFilter; label: string }[] = [
    { id: 'all', label: 'All Requests' },
    { id: 'open', label: 'Open' },
    { id: 'offers_received', label: 'Offers Received' },
    { id: 'accepted', label: 'Accepted' },
    { id: 'closed', label: 'Closed' },
];

export default function RequestsPage() {
    const [activeFilter, setActiveFilter] = useState<RequestFilter>('all');

    const visibleRequests = useMemo(() => {
        if (activeFilter === 'all') return mockRequests;

        return mockRequests.filter((request) =>
            activeFilter === 'closed'
                ? request.status === 'closed' || request.status === 'expired'
                : request.status === activeFilter,
        );
    }, [activeFilter]);

    return (
        <>
            <Head title="My Product Requests — ShopMate" />
            <StorefrontPageLayout>
                <section className="flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 py-12 sm:h-64">
                    <div className="px-4 text-center text-black">
                        <h1 className="mb-2 text-2xl font-bold sm:mb-4 sm:text-4xl">
                            My Product Requests
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm sm:text-lg">
                            Track your requests and compare offers from trusted
                            sellers.
                        </p>
                    </div>
                </section>

                <div className="mx-auto mt-6 max-w-7xl px-4 sm:mt-8 sm:px-6 lg:px-8">
                    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                            {activeFilter === 'all'
                                ? 'All Requests'
                                : filters.find(
                                      (filter) => filter.id === activeFilter,
                                  )?.label}{' '}
                            ({visibleRequests.length})
                        </h2>
                        <Link
                            href="/register"
                            title="Create an account to post a product request"
                            className="flex items-center justify-center gap-2 rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-800 sm:px-6 sm:text-base"
                        >
                            <svg
                                className="h-5 w-5 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M12 4v16m8-8H4"
                                />
                            </svg>
                            Post New Request
                        </Link>
                    </div>

                    <div
                        className="mb-6 flex flex-wrap gap-2 sm:gap-3"
                        role="group"
                        aria-label="Filter requests"
                    >
                        {filters.map((filter) => (
                            <button
                                key={filter.id}
                                type="button"
                                onClick={() => setActiveFilter(filter.id)}
                                aria-pressed={activeFilter === filter.id}
                                className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors sm:text-sm ${
                                    activeFilter === filter.id
                                        ? 'bg-black text-white'
                                        : 'border border-gray-300 hover:bg-gray-50'
                                }`}
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>

                    {visibleRequests.length ? (
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {visibleRequests.map((request) => (
                                <RequestCard
                                    key={request.id}
                                    request={request}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-xl border border-gray-200 py-16 text-center">
                            <h3 className="text-xl font-semibold text-gray-900">
                                No requests in this group
                            </h3>
                            <p className="mt-2 text-gray-600">
                                Choose another status to see requests.
                            </p>
                        </div>
                    )}
                </div>
            </StorefrontPageLayout>
        </>
    );
}
