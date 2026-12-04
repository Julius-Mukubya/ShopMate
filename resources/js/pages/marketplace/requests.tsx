import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import { displayCategory, searchable } from '@/components/broker/catalogue';
import { fieldClass, SearchField } from '@/components/broker/ui';
import RequestCard from '@/components/marketplace/request-card';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    label,
    Pagination,
    secondaryButtonClass,
} from '@/lib/shop';
import type { Category, Paginated, RequestData } from '@/lib/shop';

type Props = {
    requests: Paginated<RequestData>;
    status: string;
    categories: Category[];
    draft: { open: boolean; title: string };
};

const statuses = ['', 'open', 'offers_received', 'accepted', 'closed'];

export default function RequestsPage({
    requests,
    status,
    categories,
    draft,
}: Props) {
    const { url } = usePage();
    const { user, canBroker } = useAccount();
    const signedIn = Boolean(user);
    const brokerMode =
        canBroker &&
        new URL(url, 'https://shopmate.local').searchParams.get('workspace') ===
            'broker';
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [creating, setCreating] = useState(draft.open && signedIn);
    const form = useForm({
        title: draft.title,
        category: categories[0]?.id ?? 'general',
        description: '',
        quantity: 1,
        budget_min: '',
        budget_max: '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/requests');
    };

    const fields = [
        ['title', 'What do you need?', 'text'],
        ['quantity', 'How many?', 'number'],
        ['budget_min', 'Lowest price per item (UGX)', 'number'],
        ['budget_max', 'Highest price per item (UGX)', 'number'],
    ] as const;

    if (brokerMode) {
        const visible = requests.data.filter(
            (request) =>
                searchable(
                    query,
                    request.title,
                    request.description,
                    request.category,
                ) &&
                (!category || request.categoryId === category),
        );
        return (
            <BrokerCentreLayout section="requests">
                <Head title="Live buyer requests" />
                <div className="space-y-4">
                    <p className="text-sm text-slate-600">
                        Find requests you can fulfil through a supplier who has
                        approved you. Search and category filters apply to the
                        requests on this page.
                    </p>
                    <div className="grid gap-3 md:grid-cols-3">
                        <SearchField
                            label="Search buyer requests"
                            value={query}
                            onChange={setQuery}
                        />
                        <select
                            aria-label="Request category"
                            className={fieldClass}
                            value={category}
                            onChange={(event) =>
                                setCategory(event.target.value)
                            }
                        >
                            <option value="">All categories</option>
                            {categories.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {displayCategory(item.name)}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Request status"
                            className={fieldClass}
                            value={status}
                            onChange={(event) =>
                                router.get(
                                    '/requests',
                                    {
                                        workspace: 'broker',
                                        status: event.target.value || undefined,
                                    },
                                    { preserveState: true },
                                )
                            }
                        >
                            {statuses.map((value) => (
                                <option key={value} value={value}>
                                    {value ? label(value) : 'All requests'}
                                </option>
                            ))}
                        </select>
                    </div>
                    {visible.length ? (
                        <div className="grid gap-3 md:grid-cols-2">
                            {visible.map((request) => (
                                <RequestCard
                                    key={request.id}
                                    request={request}
                                    href={`/requests/${request.id}?workspace=broker`}
                                />
                            ))}
                        </div>
                    ) : (
                        <EmptyState title="No requests match these filters" />
                    )}
                    <Pagination page={requests} />
                </div>
            </BrokerCentreLayout>
        );
    }

    return (
        <StorefrontPageLayout>
            <Head title="Product requests — ShopMate" />
            <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                    Product requests
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                    Cannot find something? Ask, and sellers send you offers.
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

                {creating && (
                    <form
                        onSubmit={submit}
                        className="mt-4 grid max-w-2xl gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
                    >
                        {fields.map(([field, text, type]) => (
                            <label key={field} className="text-sm">
                                {text}
                                <input
                                    required
                                    type={type}
                                    min={type === 'number' ? 0 : undefined}
                                    value={form.data[field]}
                                    onChange={(event) =>
                                        form.setData(field, event.target.value)
                                    }
                                    className={inputClass}
                                />
                            </label>
                        ))}
                        <label className="text-sm">
                            Category
                            <select
                                value={form.data.category}
                                onChange={(event) =>
                                    form.setData('category', event.target.value)
                                }
                                className={inputClass}
                            >
                                {categories.map((category) => (
                                    <option
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm sm:col-span-2">
                            More details (optional)
                            <textarea
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                                className={`${inputClass} min-h-24`}
                            />
                        </label>
                        <div className="space-y-2 sm:col-span-2">
                            <Errors errors={form.errors} />
                            <div className="flex gap-2">
                                <button
                                    disabled={form.processing}
                                    className={buttonClass}
                                >
                                    Send request
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCreating(false)}
                                    className={secondaryButtonClass}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </form>
                )}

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
