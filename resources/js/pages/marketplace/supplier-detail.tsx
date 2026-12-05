import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { BadgeCheck, MapPin, Package } from 'lucide-react';
import type { FormEvent } from 'react';
import { ProductGrid } from '@/components/marketplace/product-card';
import { ShopBadge } from '@/components/marketplace/supplier-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { categoryPhoto } from '@/lib/category-photos';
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
    applyBlocked: string | null;
    canBecomeBroker: boolean;
    applicationStatus: string | null;
    products: Paginated<ProductCardData>;
};

export default function SupplierDetailPage({
    supplierId,
    shop,
    canApply,
    applyBlocked,
    canBecomeBroker,
    applicationStatus,
    products,
}: Props) {
    const page = usePage<{ auth?: { user?: { id: number } | null } }>();
    const form = useForm({ seller_id: supplierId, pitch_note: '' });
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/broker/applications', { preserveScroll: true });
    };
    const cover = categoryPhoto(shop.categoryId, 'wide');
    const blocked =
        applicationStatus === 'pending' || applicationStatus === 'approved';

    return (
        <StorefrontPageLayout>
            <Head title={`${shop.name} — Aire`} />
            <div className="mx-auto max-w-7xl space-y-6 px-4 py-5 sm:px-6 lg:px-8">
                <header className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    {/* Shops cannot upload a cover yet; their category's photo stands in. */}
                    <div className="h-28 bg-gradient-to-br from-blue-100 to-sky-50 sm:h-40 lg:h-48">
                        {cover && (
                            <img
                                src={cover}
                                alt=""
                                width={960}
                                height={360}
                                className="h-full w-full object-cover"
                            />
                        )}
                    </div>
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:gap-4 sm:px-6">
                        <ShopBadge
                            name={shop.name}
                            className="-mt-12 h-20 w-20 border-4 text-3xl sm:-mt-14 sm:h-24 sm:w-24"
                        />
                        <div className="min-w-0 flex-1">
                            <h1 className="flex items-center gap-1.5 text-xl font-bold text-gray-900 sm:text-2xl">
                                <span className="truncate">{shop.name}</span>
                                {shop.isVerified && (
                                    <BadgeCheck
                                        role="img"
                                        aria-label="Verified shop"
                                        className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6"
                                    />
                                )}
                            </h1>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
                                {shop.location && (
                                    <span className="flex items-center gap-1">
                                        <MapPin
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        {shop.location}
                                    </span>
                                )}
                                {shop.category && (
                                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800">
                                        {shop.category}
                                    </span>
                                )}
                                <span className="flex items-center gap-1">
                                    <Package
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    {shop.productCount}{' '}
                                    {shop.productCount === 1
                                        ? 'product'
                                        : 'products'}
                                </span>
                                {shop.isAcceptingBrokers && (
                                    <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
                                        Open to brokers
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    {shop.description && (
                        <p className="border-t border-gray-100 px-4 py-3 text-sm text-gray-700 sm:px-6">
                            {shop.description}
                        </p>
                    )}
                </header>

                <div
                    className={
                        shop.isAcceptingBrokers
                            ? 'grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start'
                            : ''
                    }
                >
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
                        <section className="max-w-xl rounded-xl border border-gray-200 bg-white p-4 lg:sticky lg:top-24">
                            <h2 className="text-lg font-bold text-gray-900">
                                Resell these products
                            </h2>
                            <p className="mt-1 text-sm text-gray-600">
                                Add your own markup, up to{' '}
                                {shop.maxMarkupPercent}%. The shop keeps the
                                stock and delivers.
                            </p>
                            {applicationStatus && (
                                <p className="mt-3 text-sm font-medium text-gray-800">
                                    Your application: {label(applicationStatus)}
                                </p>
                            )}
                            {canApply && !blocked && (
                                <form
                                    onSubmit={submit}
                                    className="mt-3 space-y-3"
                                >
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
                            {applyBlocked && (
                                <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                                    {applyBlocked}
                                </p>
                            )}
                            {canBecomeBroker && (
                                <Link
                                    href="/become-broker"
                                    className="mt-3 inline-block font-semibold text-primary underline"
                                >
                                    Become a broker
                                </Link>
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
            </div>
        </StorefrontPageLayout>
    );
}
