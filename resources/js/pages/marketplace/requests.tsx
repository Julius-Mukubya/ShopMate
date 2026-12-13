import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import RequestCard from '@/components/marketplace/request-card';
import RequestForm from '@/components/marketplace/request-form';
import type { RequestLimits } from '@/components/marketplace/request-form';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    buttonClass,
    EmptyState,
    inputClass,
    label,
    Pagination,
} from '@/lib/shop';
import type { Category, Paginated, RequestData } from '@/lib/shop';

type Props = {
    requests: Paginated<RequestData>;
    status: string;
    categories: Category[];
    limits: RequestLimits;
    draft: { open: boolean; title: string };
};

const statuses = ['', 'open', 'offers_received'];

export default function RequestsPage({
    requests,
    status,
    categories,
    limits,
    draft,
}: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const signedIn = Boolean(page.props.auth?.user);
    const [creating, setCreating] = useState(draft.open && signedIn);

    // Asking for a product is its own compact screen: a back arrow, the title and the form.
    if (creating) {
        return (
            <StorefrontPageLayout>
                <Head title="Request a Product — Aire" />
                <div className="mx-auto max-w-xl px-4 pt-3 pb-8">
                    <div className="mb-4 flex items-center gap-2">
                        <button
                            type="button"
                            aria-label="Back"
                            onClick={() => setCreating(false)}
                            className="-ml-2 flex size-10 items-center justify-center rounded-full text-gray-800"
                        >
                            <ArrowLeft className="size-5" />
                        </button>
                        <h1 className="text-lg font-semibold text-gray-900">
                            Request a Product
                        </h1>
                    </div>
                    <RequestForm
                        categories={categories}
                        limits={limits}
                        initial={{
                            title: draft.title,
                            category: categories[0]?.id ?? '',
                            subcategory: '',
                            description: '',
                            quantity: 1,
                            budgetMin: '',
                            budgetMax: '',
                        }}
                    />
                </div>
            </StorefrontPageLayout>
        );
    }

    return (
        <StorefrontPageLayout>
            <Head title="Product requests — Aire" />
            <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                    Product requests
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                    Cannot find something? Add a photo and ask. Traders send you
                    offers.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                    {signedIn ? (
                        <button
                            type="button"
                            onClick={() => setCreating(!creating)}
                            className={buttonClass}
                        >
                            Request a product
                        </button>
                    ) : (
                        <Link href="/login" className={buttonClass}>
                            Sign in to request a product
                        </Link>
                    )}
                    <select
                        aria-label="Show requests"
                        value={status}
                        onChange={(event) =>
                            router.get(
                                '/requests',
                                event.target.value
                                    ? { status: event.target.value }
                                    : {},
                            )
                        }
                        className={`${inputClass} max-w-52`}
                    >
                        {statuses.map((value) => (
                            <option key={value} value={value}>
                                {value ? label(value) : 'All requests'}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {requests.data.map((request) => (
                        <RequestCard key={request.id} request={request} />
                    ))}
                </div>
                {requests.data.length === 0 && (
                    <EmptyState title="No requests to show" />
                )}
                <Pagination page={requests} />
            </div>
        </StorefrontPageLayout>
    );
}
