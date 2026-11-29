import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import RequestCard from '@/components/marketplace/request-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { mockRequests } from '@/data/mock-requests';

type DbRequest = {
    id: number;
    title: string;
    category: string;
    description: string | null;
    quantity: number;
    budgetMin: string;
    budgetMax: string;
    status: string;
    buyerName: string;
    offersCount: number;
    createdAt: string | null;
};

type Props = {
    dbRequests?: DbRequest[];
};

type RequestFilter = 'all' | 'open' | 'offers_received' | 'accepted' | 'closed';

const filters: { id: RequestFilter; label: string }[] = [
    { id: 'all', label: 'All Requests' },
    { id: 'open', label: 'Open' },
    { id: 'offers_received', label: 'Offers Received' },
    { id: 'accepted', label: 'Accepted' },
    { id: 'closed', label: 'Closed' },
];

export default function RequestsPage({ dbRequests = [] }: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const isAuthenticated = Boolean(page.props.auth?.user);
    const [activeFilter, setActiveFilter] = useState<RequestFilter>('all');
    const [showCreate, setShowCreate] = useState(false);
    const createForm = useForm({
        title: '',
        category: 'skincare',
        description: '',
        quantity: 1,
        budget_min: '',
        budget_max: '',
    });

    const submitRequest = (event: FormEvent) => {
        event.preventDefault();
        createForm.post('/requests', {
            onSuccess: () => {
                setShowCreate(false);
                createForm.reset();
            },
        });
    };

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
                    <div className="px-4 text-center text-gray-900">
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
                        {isAuthenticated ? (
                            <button
                                type="button"
                                onClick={() => setShowCreate((open) => !open)}
                                className="flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 sm:px-6 sm:text-base"
                            >
                                {showCreate ? 'Close Form' : '+ Post a Request'}
                            </button>
                        ) : (
                            <Link
                                href="/register"
                                title="Create an account to post a product request"
                                className="flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 sm:px-6 sm:text-base"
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
                        )}
                    </div>

                    {showCreate && (
                        <form
                            onSubmit={submitRequest}
                            className="mb-8 space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
                        >
                            <h3 className="text-lg font-bold text-gray-900">
                                Post a Sourcing Request
                            </h3>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="block text-sm font-medium text-gray-700">
                                    Title
                                    <input
                                        required
                                        value={createForm.data.title}
                                        onChange={(e) =>
                                            createForm.setData(
                                                'title',
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                    />
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    Category
                                    <select
                                        value={createForm.data.category}
                                        onChange={(e) =>
                                            createForm.setData(
                                                'category',
                                                e.target.value,
                                            )
                                        }
                                        className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                    >
                                        <option value="skincare">
                                            Skincare & Beauty
                                        </option>
                                        <option value="gadget">
                                            Gadgets & Electronics
                                        </option>
                                        <option value="home-living">
                                            Home & Living
                                        </option>
                                        <option value="groceries">
                                            Groceries
                                        </option>
                                        <option value="fashion">Fashion</option>
                                    </select>
                                </label>
                                <label className="block text-sm font-medium text-gray-700">
                                    Quantity
                                    <input
                                        required
                                        type="number"
                                        min={1}
                                        value={createForm.data.quantity}
                                        onChange={(e) =>
                                            createForm.setData(
                                                'quantity',
                                                Number(e.target.value) || 1,
                                            )
                                        }
                                        className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                    />
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <label className="block text-sm font-medium text-gray-700">
                                        Min Budget (UGX)
                                        <input
                                            required
                                            type="number"
                                            min={0}
                                            value={createForm.data.budget_min}
                                            onChange={(e) =>
                                                createForm.setData(
                                                    'budget_min',
                                                    e.target.value,
                                                )
                                            }
                                            className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <label className="block text-sm font-medium text-gray-700">
                                        Max Budget (UGX)
                                        <input
                                            required
                                            type="number"
                                            min={0}
                                            value={createForm.data.budget_max}
                                            onChange={(e) =>
                                                createForm.setData(
                                                    'budget_max',
                                                    e.target.value,
                                                )
                                            }
                                            className="mt-1 block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                </div>
                            </div>
                            <label className="block text-sm font-medium text-gray-700">
                                Description
                                <textarea
                                    value={createForm.data.description}
                                    onChange={(e) =>
                                        createForm.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                    className="mt-1 block min-h-20 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                />
                            </label>
                            <button
                                disabled={createForm.processing}
                                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                            >
                                {createForm.processing
                                    ? 'Posting…'
                                    : 'Submit Request'}
                            </button>
                        </form>
                    )}

                    {dbRequests.length > 0 && (
                        <section className="mb-8 space-y-3">
                            <h3 className="text-lg font-bold text-gray-900">
                                Live Sourcing Requests ({dbRequests.length})
                            </h3>
                            <div className="grid gap-4 md:grid-cols-2">
                                {dbRequests.map((req) => (
                                    <Link
                                        key={req.id}
                                        href={`/requests/${req.id}`}
                                        className="rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <h4 className="font-bold text-gray-900">
                                                {req.title}
                                            </h4>
                                            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize">
                                                {req.status.replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">
                                            By {req.buyerName} • Qty:{' '}
                                            {req.quantity} • Offers:{' '}
                                            {req.offersCount}
                                        </p>
                                        <p className="mt-2 text-sm font-semibold text-gray-900">
                                            Budget: UGX {req.budgetMin} –{' '}
                                            {req.budgetMax}
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}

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
                                        ? 'bg-primary text-white'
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
