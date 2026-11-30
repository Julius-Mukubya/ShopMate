import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { ProductGrid } from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    label,
    Pagination,
} from '@/lib/shop';
import type { Paginated, ProductCardData, ShopData } from '@/lib/shop';

type Props = {
    supplierId: number;
    shop: ShopData;
    canApply: boolean;
    applicationStatus: string | null;
    products: Paginated<ProductCardData>;
};

export default function SupplierDetailPage({
    supplierId,
    shop,
    canApply,
    applicationStatus,
    products,
}: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const form = useForm({ seller_id: supplierId, pitch_note: '' });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/broker/applications', { preserveScroll: true });
    };
    const blocked =
        applicationStatus === 'pending' || applicationStatus === 'approved';

    return (
        <StorefrontPageLayout>
            <Head title={`${shop.name} — ShopMate`} />
            <div className="mx-auto max-w-7xl space-y-6 px-4 py-5 sm:px-6 lg:px-8">
                <header className="rounded-xl border border-gray-200 bg-white p-4">
                    <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                        {shop.name}
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        {[shop.category, shop.location]
                            .filter(Boolean)
                            .join(' · ')}
                        {shop.isVerified && (
                            <span className="ml-2 font-semibold text-primary">
                                ✓ Verified
                            </span>
                        )}
                    </p>
                    {shop.description && (
                        <p className="mt-2 text-sm text-gray-700">
                            {shop.description}
                        </p>
                    )}
                </header>

                <section>
                    <h2 className="mb-3 text-lg font-bold text-gray-900">
                        Products ({products.total})
                    </h2>
                    {products.data.length === 0 ? (
                        <EmptyState title="This shop has no products on sale yet" />
                    ) : (
                        <ProductGrid products={products.data} />
                    )}
                    <Pagination page={products} />
                </section>

                {shop.isAcceptingBrokers && (
                    <section className="max-w-xl rounded-xl border border-gray-200 bg-white p-4">
                        <h2 className="text-lg font-bold text-gray-900">
                            Resell these products
                        </h2>
                        <p className="mt-1 text-sm text-gray-600">
                            Add your own markup, up to {shop.maxMarkupPercent}%.
                            The shop keeps the stock and delivers.
                        </p>
                        {applicationStatus && (
                            <p className="mt-3 text-sm font-medium text-gray-800">
                                Your application: {label(applicationStatus)}
                            </p>
                        )}
                        {canApply && !blocked && (
                            <form onSubmit={submit} className="mt-3 space-y-3">
                                <textarea
                                    aria-label="Message to the shop"
                                    placeholder="Tell the shop how you will sell (optional)"
                                    value={form.data.pitch_note}
                                    onChange={(event) =>
                                        form.setData(
                                            'pitch_note',
                                            event.target.value,
                                        )
                                    }
                                    className={`${inputClass} min-h-24`}
                                />
                                <Errors errors={form.errors} />
                                <button
                                    disabled={form.processing}
                                    className={buttonClass}
                                >
                                    Apply to resell
                                </button>
                            </form>
                        )}
                        {!page.props.auth?.user && (
                            <Link
                                href="/login"
                                className="mt-3 inline-block font-semibold text-primary underline"
                            >
                                Sign in to apply
                            </Link>
                        )}
                    </section>
                )}
            </div>
        </StorefrontPageLayout>
    );
}
