import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    CheckCircle2,
    Clock3,
    Mail,
    Package,
    Store,
} from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    signedIn: boolean;
    accessRequired: boolean;
    accessRequest: {
        id: number;
        status: string;
        submittedAt: string | null;
    } | null;
};

const steps = [
    {
        title: 'Use your ShopMate account',
        description:
            'Sign in or create an account. Keep your shopping and selling in one place.',
    },
    {
        title: 'Tell us about your shop',
        description:
            'Share what you sell, where you are based, and how we can reach you.',
    },
    {
        title: 'Get ready to sell',
        description:
            'Our team reviews your request. Once access is enabled, set up your store and list your products.',
    },
];

export default function SellPage({
    signedIn,
    accessRequired,
    accessRequest,
}: Props) {
    const form = useForm({
        shopName: '',
        category: '',
        location: '',
        phone: '',
        details: '',
    });
    const pending =
        accessRequest !== null &&
        ['open', 'investigating'].includes(accessRequest.status);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => ({
            subject: 'Seller access request',
            priority: 'normal',
            message: [
                `Shop name: ${data.shopName.trim()}`,
                `Products: ${data.category.trim()}`,
                `Location: ${data.location.trim()}`,
                `Contact phone: ${data.phone.trim()}`,
                `About the shop: ${data.details.trim()}`,
            ].join('\n'),
        }));
        form.post('/support-cases', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <StorefrontPageLayout>
            <Head title="Sell on ShopMate" />
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                <Breadcrumb>
                    <BreadcrumbList>
                        <BreadcrumbItem>
                            <BreadcrumbLink asChild>
                                <Link href="/">Home</Link>
                            </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                            <BreadcrumbPage>Sell on ShopMate</BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                {accessRequired && (
                    <Alert className="mt-6 border-blue-200 bg-blue-50 text-blue-950">
                        <Store />
                        <AlertDescription>
                            Selling access hasn’t been enabled for this account
                            yet. Get started or check your request status here.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid items-start gap-8 py-8 sm:py-12 lg:grid-cols-2 lg:gap-x-16">
                    <section aria-labelledby="sell-heading">
                        <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
                            <Store className="size-7" aria-hidden="true" />
                        </div>
                        <p className="text-sm font-semibold text-primary">
                            For independent shops across Uganda
                        </p>
                        <h1
                            id="sell-heading"
                            className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
                        >
                            Your shop. More possibilities.
                        </h1>
                        <p className="mt-4 max-w-lg text-base leading-relaxed text-gray-600">
                            Bring your products to ShopMate and manage your
                            store, listings, and orders from one seller
                            dashboard.
                        </p>
                    </section>

                    <section
                        aria-labelledby="request-heading"
                        className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1"
                    >
                        {!signedIn ? (
                            <>
                                <h2
                                    id="request-heading"
                                    className="text-xl font-bold"
                                >
                                    Start with your account
                                </h2>
                                <p className="mt-3 text-sm leading-relaxed text-gray-600">
                                    Sign in to send your shop details. New to
                                    ShopMate? Choose Sign up on the next screen,
                                    then we’ll bring you back here.
                                </p>
                                <Button
                                    asChild
                                    className="mt-6 min-h-11 w-full"
                                >
                                    <Link href="/sell/start">
                                        Continue with your account
                                        <ArrowRight aria-hidden="true" />
                                    </Link>
                                </Button>
                                <p className="mt-4 text-sm leading-relaxed text-gray-500">
                                    Creating an account does not automatically
                                    activate selling. Our team reviews your
                                    request first.
                                </p>
                            </>
                        ) : pending ? (
                            <div role="status">
                                <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-accent text-primary">
                                    <Clock3
                                        className="size-6"
                                        aria-hidden="true"
                                    />
                                </div>
                                <h2
                                    id="request-heading"
                                    className="text-xl font-bold"
                                >
                                    {accessRequest.status === 'investigating'
                                        ? 'Your request is being reviewed'
                                        : 'Your request has been sent'}
                                </h2>
                                <p className="mt-3 text-sm leading-relaxed text-gray-600">
                                    Your shop details are with our support team.
                                    Selling access is still pending; you don’t
                                    need to submit another request.
                                </p>
                                <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                                    Reference #{accessRequest.id}
                                    {accessRequest.submittedAt && (
                                        <>
                                            {' '}
                                            · Submitted{' '}
                                            {new Intl.DateTimeFormat('en-GB', {
                                                dateStyle: 'medium',
                                                timeZone: 'Africa/Kampala',
                                            }).format(
                                                new Date(
                                                    accessRequest.submittedAt,
                                                ),
                                            )}
                                        </>
                                    )}
                                </p>
                                <Button
                                    asChild
                                    variant="outline"
                                    className="mt-6 min-h-11 w-full"
                                >
                                    <Link href="/products">
                                        Continue shopping
                                        <ArrowRight aria-hidden="true" />
                                    </Link>
                                </Button>
                            </div>
                        ) : (
                            <>
                                <h2
                                    id="request-heading"
                                    className="text-xl font-bold"
                                >
                                    Tell us about your shop
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-gray-600">
                                    Send your details to our support team to
                                    request selling access.
                                </p>
                                {accessRequest && (
                                    <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-600">
                                        Request #{accessRequest.id} was marked
                                        resolved. Selling access is not active
                                        yet. Contact support for an update, or
                                        send updated details below.
                                    </p>
                                )}
                                <form
                                    onSubmit={submit}
                                    className="mt-6 space-y-5"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="shop-name">
                                            Shop or business name
                                        </Label>
                                        <Input
                                            id="shop-name"
                                            className="min-h-11"
                                            required
                                            maxLength={120}
                                            autoComplete="organization"
                                            value={form.data.shopName}
                                            onChange={(e) =>
                                                form.setData(
                                                    'shopName',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Your shop name"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="shop-category">
                                            What do you sell?
                                        </Label>
                                        <Input
                                            id="shop-category"
                                            className="min-h-11"
                                            required
                                            maxLength={100}
                                            value={form.data.category}
                                            onChange={(e) =>
                                                form.setData(
                                                    'category',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="e.g. Electronics, fashion, home essentials"
                                        />
                                    </div>
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="shop-location">
                                                Town or district
                                            </Label>
                                            <Input
                                                id="shop-location"
                                                className="min-h-11"
                                                required
                                                maxLength={100}
                                                autoComplete="address-level2"
                                                value={form.data.location}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'location',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Kampala"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="shop-phone">
                                                Contact phone
                                            </Label>
                                            <Input
                                                id="shop-phone"
                                                className="min-h-11"
                                                type="tel"
                                                required
                                                maxLength={50}
                                                autoComplete="tel"
                                                value={form.data.phone}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'phone',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. +256 7XX XXX XXX"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="shop-details">
                                            About your shop{' '}
                                            <span className="font-normal text-gray-500">
                                                (optional)
                                            </span>
                                        </Label>
                                        <textarea
                                            id="shop-details"
                                            rows={3}
                                            maxLength={1000}
                                            value={form.data.details}
                                            onChange={(e) =>
                                                form.setData(
                                                    'details',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Tell us about your products or share your current shop link."
                                            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                        />
                                    </div>
                                    {Object.keys(form.errors).length > 0 && (
                                        <div role="alert">
                                            <InputError
                                                message={Object.values(
                                                    form.errors,
                                                ).join(' ')}
                                            />
                                        </div>
                                    )}
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                        className="min-h-11 w-full"
                                    >
                                        {form.processing ? (
                                            <Spinner />
                                        ) : (
                                            <CheckCircle2 aria-hidden="true" />
                                        )}
                                        {form.processing
                                            ? 'Sending request…'
                                            : 'Request selling access'}
                                    </Button>
                                    <p className="text-xs leading-relaxed text-gray-500">
                                        This sends a support request. You can
                                        start setting up your store once our
                                        team enables selling access.
                                    </p>
                                </form>
                            </>
                        )}
                        <div className="mt-6 border-t border-gray-200 pt-5 text-sm text-gray-600">
                            <a
                                href="mailto:support@shopmate.ug"
                                className="inline-flex min-h-11 items-center gap-2 text-primary underline-offset-4 hover:underline"
                            >
                                <Mail className="size-4" aria-hidden="true" />
                                Questions? Contact support
                            </a>
                        </div>
                    </section>
                    <section
                        aria-label="How to start selling"
                        className="lg:col-start-1 lg:row-start-2"
                    >
                        <ol className="space-y-6">
                            {steps.map((step, index) => (
                                <li key={step.title} className="flex gap-4">
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-sm font-semibold text-primary">
                                        {index === 0 && signedIn ? (
                                            <Check
                                                className="size-4"
                                                aria-label="Complete"
                                            />
                                        ) : (
                                            index + 1
                                        )}
                                    </span>
                                    <div>
                                        <h2 className="font-semibold text-gray-900">
                                            {step.title}
                                        </h2>
                                        <p className="mt-1 max-w-md text-sm leading-relaxed text-gray-600">
                                            {step.description}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <div className="mt-8 flex items-start gap-3 border-t border-gray-200 pt-6 text-sm leading-relaxed text-gray-600">
                            <Package
                                className="mt-0.5 size-5 shrink-0 text-primary"
                                aria-hidden="true"
                            />
                            <p>
                                Already sell here? Sign in with your seller
                                account and this page will take you straight to
                                your dashboard.
                            </p>
                        </div>
                    </section>
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
