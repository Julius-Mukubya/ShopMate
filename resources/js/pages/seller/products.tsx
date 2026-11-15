import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';

type ProductStatus = 'pending_review' | 'approved' | 'rejected';

type ProductRow = {
    id: number;
    name: string;
    description: string | null;
    price: string;
    status: ProductStatus;
    moderationNote: string | null;
    createdAt: string | null;
};

type Props = {
    products: ProductRow[];
};

const statusLabels: Record<ProductStatus, string> = {
    pending_review: 'Pending review',
    approved: 'Approved',
    rejected: 'Rejected',
};

const statusStyles: Record<ProductStatus, string> = {
    pending_review: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
    approved: 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900',
    rejected: 'border border-neutral-300 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300',
};

export default function SellerProducts({ products }: Props) {
    const form = useForm({
        name: '',
        description: '',
        price: '',
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post('/seller/products', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <>
            <Head title="Seller products" />
            <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 text-neutral-900 dark:text-neutral-100">
                <header>
                    <p className="text-sm font-medium uppercase tracking-wide text-neutral-500">Seller workspace</p>
                    <h1 className="mt-2 text-3xl font-semibold">Products</h1>
                    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                        New products are sent to Operations for review before they can be listed.
                    </p>
                </header>

                <section className="rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
                    <h2 className="text-lg font-semibold">Submit a product</h2>
                    <form className="mt-5 grid gap-5 md:grid-cols-2" onSubmit={submit}>
                        <div className="space-y-2">
                            <label className="text-sm font-medium" htmlFor="product-name">Product name</label>
                            <input
                                id="product-name"
                                className="w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-600 dark:border-neutral-700 dark:focus:border-neutral-400"
                                maxLength={255}
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                required
                            />
                            {form.errors.name && <p className="text-sm text-red-600">{form.errors.name}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium" htmlFor="product-price">Price (UGX)</label>
                            <input
                                id="product-price"
                                className="w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-600 dark:border-neutral-700 dark:focus:border-neutral-400"
                                type="number"
                                min="0.01"
                                max="9999999999.99"
                                step="0.01"
                                value={form.data.price}
                                onChange={(event) => form.setData('price', event.target.value)}
                                required
                            />
                            {form.errors.price && <p className="text-sm text-red-600">{form.errors.price}</p>}
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-medium" htmlFor="product-description">Description</label>
                            <textarea
                                id="product-description"
                                className="min-h-28 w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-neutral-600 dark:border-neutral-700 dark:focus:border-neutral-400"
                                maxLength={5000}
                                value={form.data.description}
                                onChange={(event) => form.setData('description', event.target.value)}
                            />
                            {form.errors.description && <p className="text-sm text-red-600">{form.errors.description}</p>}
                        </div>
                        <div className="md:col-span-2">
                            <button
                                className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
                                type="submit"
                                disabled={form.processing}
                            >
                                {form.processing ? 'Submitting…' : 'Submit for review'}
                            </button>
                        </div>
                    </form>
                </section>

                <section className="space-y-4">
                    <div>
                        <h2 className="text-lg font-semibold">Your submissions</h2>
                        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                            {products.length} {products.length === 1 ? 'product' : 'products'}
                        </p>
                    </div>
                    {products.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-neutral-300 p-8 text-sm text-neutral-600 dark:border-neutral-700 dark:text-neutral-400">
                            You have not submitted any products yet.
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
                            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                                {products.map((product) => (
                                    <li key={product.id} className="flex flex-col gap-3 bg-white p-5 dark:bg-neutral-950 sm:flex-row sm:items-start sm:justify-between">
                                        <div>
                                            <h3 className="font-medium">{product.name}</h3>
                                            {product.description && (
                                                <p className="mt-1 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">{product.description}</p>
                                            )}
                                            <p className="mt-2 text-sm text-neutral-500">
                                                UGX {Number(product.price).toLocaleString('en-UG')} · Submitted {product.createdAt ?? 'recently'}
                                            </p>
                                            {product.moderationNote && (
                                                <p className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">
                                                    Review note: {product.moderationNote}
                                                </p>
                                            )}
                                        </div>
                                        <span className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${statusStyles[product.status]}`}>
                                            {statusLabels[product.status]}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            </main>
        </>
    );
}
