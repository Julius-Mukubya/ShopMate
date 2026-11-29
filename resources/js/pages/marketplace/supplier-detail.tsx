import { Head, Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { mockSuppliers } from '@/data/mock-suppliers';

type DbSupplier = {
    sellerId: number;
    name: string;
    category: string;
    location: string;
    description: string;
    isAcceptingBrokers: boolean;
    pricingModel: string;
    commissionRate: number;
    maxMarkupPercent: number;
    minOrderValue: string;
    isVerified: boolean;
    applicationStatus: string | null;
};

type Props = {
    supplierId: number;
    dbSupplier?: DbSupplier;
};

function VerifiedMark() {
    return (
        <span
            aria-label="Verified supplier"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-sm font-bold text-green-700"
        >
            ✓
        </span>
    );
}

export default function SupplierDetailPage({
    supplierId,
    dbSupplier,
}: Props) {
    const page = usePage<{ auth?: { user?: { role?: string } | null } }>();
    const userRole = page.props.auth?.user?.role;
    const applyForm = useForm({
        seller_id: dbSupplier?.sellerId ?? 0,
        pitch_note: '',
    });

    if (dbSupplier) {
        const submitApplication = (event: FormEvent) => {
            event.preventDefault();
            applyForm.post('/broker/applications', { preserveScroll: true });
        };

        return (
            <>
                <Head title={`${dbSupplier.name} — ShopMate`} />
                <StorefrontPageLayout>
                    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
                        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <h1 className="text-2xl font-bold text-gray-900">
                                        {dbSupplier.name}
                                    </h1>
                                    <p className="mt-1 text-sm text-gray-500">
                                        {dbSupplier.location} •{' '}
                                        {dbSupplier.category}
                                    </p>
                                </div>
                                <span
                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                        dbSupplier.isAcceptingBrokers
                                            ? 'bg-green-100 text-green-800'
                                            : 'bg-gray-100 text-gray-700'
                                    }`}
                                >
                                    {dbSupplier.isAcceptingBrokers
                                        ? 'Accepting Broker Applications'
                                        : 'Not Accepting Brokers'}
                                </span>
                            </div>
                            <p className="mt-4 text-sm text-gray-700">
                                {dbSupplier.description}
                            </p>
                            <div className="mt-6 grid gap-4 sm:grid-cols-3">
                                <div className="rounded-lg bg-gray-50 p-4">
                                    <p className="text-xs text-gray-500">
                                        Accepted Model
                                    </p>
                                    <p className="mt-1 font-semibold capitalize">
                                        {dbSupplier.pricingModel}
                                    </p>
                                </div>
                                <div className="rounded-lg bg-gray-50 p-4">
                                    <p className="text-xs text-gray-500">
                                        Commission Rate
                                    </p>
                                    <p className="mt-1 font-semibold">
                                        {dbSupplier.commissionRate}%
                                    </p>
                                </div>
                                <div className="rounded-lg bg-gray-50 p-4">
                                    <p className="text-xs text-gray-500">
                                        Max Markup
                                    </p>
                                    <p className="mt-1 font-semibold">
                                        {dbSupplier.maxMarkupPercent}%
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                            <h2 className="text-lg font-bold text-gray-900">
                                Broker Application
                            </h2>
                            {dbSupplier.applicationStatus ? (
                                <p className="mt-2 text-sm text-gray-700">
                                    Your application status:{' '}
                                    <strong className="capitalize">
                                        {dbSupplier.applicationStatus}
                                    </strong>
                                </p>
                            ) : (userRole === 'broker' ||
                                  userRole === 'customer') &&
                              dbSupplier.isAcceptingBrokers ? (
                                <form
                                    onSubmit={submitApplication}
                                    className="mt-4 space-y-4"
                                >
                                    <label className="block text-sm font-medium text-gray-700">
                                        Pitch Note
                                        <textarea
                                            value={applyForm.data.pitch_note}
                                            onChange={(e) =>
                                                applyForm.setData(
                                                    'pitch_note',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Describe your buyer network or sales experience..."
                                            className="mt-1.5 block min-h-24 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                                        />
                                    </label>
                                    <button
                                        disabled={applyForm.processing}
                                        className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                                    >
                                        {applyForm.processing
                                            ? 'Submitting…'
                                            : 'Apply to be a Broker'}
                                    </button>
                                </form>
                            ) : (
                                <p className="mt-2 text-sm text-gray-600">
                                    <Link
                                        href="/login"
                                        className="font-semibold text-primary underline"
                                    >
                                        Sign in with a Broker account
                                    </Link>{' '}
                                    to apply when this supplier is accepting
                                    applications.
                                </p>
                            )}
                        </div>
                    </div>
                </StorefrontPageLayout>
            </>
        );
    }

    const supplier = mockSuppliers.find((item) => item.id === supplierId);

    if (!supplier) {
        return (
            <>
                <Head title="Supplier not found — ShopMate" />
                <StorefrontPageLayout>
                    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
                        <h1 className="text-2xl font-bold text-gray-900">
                            Supplier not found
                        </h1>
                        <Link
                            href="/suppliers"
                            className="mt-4 inline-flex font-semibold text-primary underline"
                        >
                            Back to suppliers
                        </Link>
                    </div>
                </StorefrontPageLayout>
            </>
        );
    }

    return (
        <>
            <Head title={`${supplier.name} — ShopMate`} />
            <StorefrontPageLayout>
                <section className="relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 py-12 sm:h-80">
                    <img
                        src={supplier.logo}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-20"
                    />
                    <div className="relative z-10 px-4 text-center text-gray-900">
                        <div className="mb-3 flex items-center justify-center gap-3 sm:mb-4">
                            <img
                                src={supplier.logo}
                                alt=""
                                className="h-16 w-16 rounded-xl object-cover shadow-lg sm:h-20 sm:w-20"
                            />
                            {supplier.isVerified && <VerifiedMark />}
                        </div>
                        <h1 className="mb-2 text-2xl font-bold sm:text-4xl">
                            {supplier.name}
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm sm:text-lg">
                            {supplier.description}
                        </p>
                    </div>
                </section>

                <div className="mx-auto mt-6 max-w-7xl px-4 sm:mt-8 sm:px-6 lg:px-8">
                    <div className="grid gap-6 sm:gap-8 lg:grid-cols-3">
                        <div className="space-y-6">
                            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                                <h2 className="mb-4 font-bold text-gray-900">
                                    Supplier Overview
                                </h2>
                                <dl className="space-y-3 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Location:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            {supplier.location}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Rating:
                                        </dt>
                                        <dd className="text-right font-medium">
                                            <span className="text-amber-500">
                                                ★
                                            </span>{' '}
                                            {supplier.rating.toFixed(1)} (
                                            {supplier.reviewCount.toLocaleString()}
                                            )
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Products:
                                        </dt>
                                        <dd className="font-medium">
                                            {supplier.totalProducts.toLocaleString()}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Experience:
                                        </dt>
                                        <dd className="font-medium">
                                            {supplier.yearsInBusiness} years
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Response Time:
                                        </dt>
                                        <dd className="font-medium">
                                            {supplier.responseTime}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt className="text-gray-600">
                                            Acceptance Rate:
                                        </dt>
                                        <dd className="font-medium text-green-700">
                                            {supplier.acceptanceRate}%
                                        </dd>
                                    </div>
                                </dl>
                            </section>

                            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                                <h2 className="mb-4 font-bold text-gray-900">
                                    Product Categories
                                </h2>
                                <div className="flex flex-wrap gap-2">
                                    {supplier.productCategories.map(
                                        (category) => (
                                            <span
                                                key={category}
                                                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700"
                                            >
                                                {category}
                                            </span>
                                        ),
                                    )}
                                </div>
                            </section>

                            <Link
                                href="/register"
                                title="Create an account to apply as a broker"
                                className="flex w-full items-center justify-center rounded-xl bg-primary py-3.5 text-center font-semibold text-white transition-colors hover:bg-primary/90 sm:py-4"
                            >
                                Apply to be a Broker
                            </Link>
                        </div>

                        <div className="space-y-6 lg:col-span-2">
                            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                                <h2 className="mb-4 text-xl font-bold text-gray-900 sm:mb-6 sm:text-2xl">
                                    Commission Structure
                                </h2>
                                <div className="mb-6 rounded-xl bg-primary p-6 text-center text-white sm:p-8">
                                    <p className="mb-2 text-sm text-gray-300">
                                        Your Commission Rate
                                    </p>
                                    <p className="mb-2 text-4xl font-bold sm:text-5xl">
                                        {supplier.commissionRate}%
                                    </p>
                                    <p className="text-sm text-gray-300">
                                        on every successful sale
                                    </p>
                                </div>
                                <div className="grid gap-6 sm:grid-cols-2">
                                    <div>
                                        <h3 className="mb-3 font-semibold text-gray-900">
                                            Minimum Requirements
                                        </h3>
                                        <ul className="space-y-2 text-sm text-gray-700">
                                            <li className="flex gap-2">
                                                <span
                                                    aria-hidden="true"
                                                    className="text-green-600"
                                                >
                                                    ✓
                                                </span>
                                                <span>
                                                    Minimum order value: UGX{' '}
                                                    {supplier.minOrderValue}
                                                </span>
                                            </li>
                                            {supplier.requirements.map(
                                                (requirement) => (
                                                    <li
                                                        key={requirement}
                                                        className="flex gap-2"
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-green-600"
                                                        >
                                                            ✓
                                                        </span>
                                                        <span>
                                                            {requirement}
                                                        </span>
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    </div>
                                    <div>
                                        <h3 className="mb-3 font-semibold text-gray-900">
                                            Broker Benefits
                                        </h3>
                                        <ul className="space-y-2 text-sm text-gray-700">
                                            {supplier.benefits.map(
                                                (benefit) => (
                                                    <li
                                                        key={benefit}
                                                        className="flex gap-2"
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-gray-600"
                                                        >
                                                            ◉
                                                        </span>
                                                        <span>{benefit}</span>
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                                <h2 className="mb-6 text-xl font-bold text-gray-900 sm:text-2xl">
                                    How It Works
                                </h2>
                                <div className="grid gap-6 sm:grid-cols-3">
                                    {[
                                        {
                                            title: 'Apply',
                                            description:
                                                'Submit your application and wait for approval (2-3 business days).',
                                        },
                                        {
                                            title: 'Start Selling',
                                            description:
                                                'Access the product catalog and start promoting to your customers.',
                                        },
                                        {
                                            title: 'Earn Commission',
                                            description: `Get paid ${supplier.commissionRate}% on every successful order.`,
                                        },
                                    ].map((step, index) => (
                                        <div
                                            key={step.title}
                                            className="text-center"
                                        >
                                            <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-bold text-white sm:mb-4 sm:h-16 sm:w-16 sm:text-2xl">
                                                {index + 1}
                                            </span>
                                            <h3 className="mb-2 font-semibold text-gray-900">
                                                {step.title}
                                            </h3>
                                            <p className="text-sm text-gray-600">
                                                {step.description}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </div>
                    </div>
                </div>
            </StorefrontPageLayout>
        </>
    );
}
