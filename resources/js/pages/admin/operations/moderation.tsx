import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

type ProductRow = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    sellerName: string;
    sellerEmail: string;
    createdAt: string | null;
    images: string[];
};

type Props = {
    products: ProductRow[];
};

function ModerationCard({ product }: { product: ProductRow }) {
    const approveForm = useForm({ note: '' });
    const rejectForm = useForm({ note: '' });

    function approve(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        approveForm.post(`/admin/operations/products/${product.id}/approve`, {
            preserveScroll: true,
        });
    }

    function reject(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        rejectForm.post(`/admin/operations/products/${product.id}/reject`, {
            preserveScroll: true,
        });
    }

    return (
        <article className="rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <div className="mb-3 flex flex-wrap gap-2">
                        {product.images.map((image) => (
                            <img
                                key={image}
                                src={image}
                                alt={product.name}
                                className="h-24 w-24 rounded-lg object-cover"
                            />
                        ))}
                    </div>
                    <h2 className="text-lg font-semibold">{product.name}</h2>
                    <p className="mt-1 text-sm text-neutral-500">
                        Submitted by {product.sellerName} ({product.sellerEmail}
                        ){product.createdAt ? ` · ${product.createdAt}` : ''}
                    </p>
                    {product.description && (
                        <p className="mt-4 text-sm whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
                            {product.description}
                        </p>
                    )}
                </div>
                <p className="shrink-0 rounded-md bg-neutral-100 px-3 py-2 text-sm font-medium dark:bg-neutral-800">
                    UGX {Number(product.price).toLocaleString('en-UG')}
                </p>
            </div>

            <div className="mt-6 grid gap-4 border-t border-neutral-200 pt-5 md:grid-cols-2 dark:border-neutral-800">
                <form onSubmit={approve}>
                    <button
                        type="submit"
                        disabled={approveForm.processing}
                        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                        {approveForm.processing
                            ? 'Approving…'
                            : 'Approve product'}
                    </button>
                </form>
                <form className="space-y-3" onSubmit={reject}>
                    <label
                        className="block space-y-2 text-sm font-medium"
                        htmlFor={`rejection-note-${product.id}`}
                    >
                        <span>Reason for rejection</span>
                        <textarea
                            id={`rejection-note-${product.id}`}
                            className="min-h-20 w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 font-normal outline-none focus:border-neutral-600 dark:border-neutral-700 dark:focus:border-neutral-400"
                            maxLength={1000}
                            value={rejectForm.data.note}
                            onChange={(event) =>
                                rejectForm.setData('note', event.target.value)
                            }
                            required
                        />
                    </label>
                    {rejectForm.errors.note && (
                        <p className="text-sm text-red-600">
                            {rejectForm.errors.note}
                        </p>
                    )}
                    <button
                        type="submit"
                        disabled={rejectForm.processing}
                        className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-200"
                    >
                        {rejectForm.processing
                            ? 'Rejecting…'
                            : 'Reject product'}
                    </button>
                </form>
            </div>
        </article>
    );
}

export default function OperationsModeration({ products }: Props) {
    return (
        <>
            <Head title="Product moderation" />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6 text-neutral-900 dark:text-neutral-100">
                <header>
                    <p className="text-sm font-medium tracking-wide text-neutral-500 uppercase">
                        Operations workspace
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold">
                        Product moderation
                    </h1>
                    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                        Review seller submissions before they become visible in
                        the marketplace.
                    </p>
                </header>

                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    {products.length}{' '}
                    {products.length === 1 ? 'submission' : 'submissions'}{' '}
                    awaiting review
                </p>

                {products.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-neutral-300 p-8 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-400">
                        There are no products awaiting review.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {products.map((product) => (
                            <ModerationCard
                                key={product.id}
                                product={product}
                            />
                        ))}
                    </div>
                )}
            </main>
        </>
    );
}
