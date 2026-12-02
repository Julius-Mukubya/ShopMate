import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Check, Store } from 'lucide-react';
import ShopDetailsForm from '@/components/shop-details-form';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { Category } from '@/lib/shop';

export default function OpenShopPage({
    signedIn,
    categories,
}: {
    signedIn: boolean;
    categories: Category[];
}) {
    return (
        <StorefrontPageLayout>
            <Head title="Open your shop" />
            <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 lg:px-8">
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
                <div className="flex flex-col gap-8 py-8 sm:py-10">
                    <section>
                        <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
                            <Store className="size-7" aria-hidden="true" />
                        </div>
                        <p className="text-sm font-semibold text-primary">
                            Sell on ShopMate
                        </p>
                        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                            Your next chapter starts with your shop.
                        </h1>
                        <p className="mt-4 text-base leading-relaxed text-gray-600">
                            Give your business a home on ShopMate. Open your
                            shop using the account you already have, then manage
                            your products in one workspace.
                        </p>
                    </section>
                    <Card
                        aria-labelledby="opening-heading"
                        className="w-full min-w-0 rounded-2xl"
                    >
                        <CardHeader>
                            <CardTitle>
                                <h2
                                    id="opening-heading"
                                    className="text-xl font-bold"
                                >
                                    {signedIn
                                        ? 'Tell us about your shop'
                                        : 'Start with your ShopMate account'}
                                </h2>
                            </CardTitle>
                            <CardDescription className="leading-relaxed">
                                {signedIn
                                    ? 'Choose a shop name to get started. You can add more details now or later.'
                                    : 'Sign in to open your shop. New here? Choose Sign up on the next screen and we’ll bring you back.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {signedIn ? (
                                <ShopDetailsForm categories={categories} />
                            ) : (
                                <>
                                    <Button asChild className="min-h-11 w-full">
                                        <Link href="/sell/start">
                                            Continue with your account
                                            <ArrowRight aria-hidden="true" />
                                        </Link>
                                    </Button>
                                    <p className="mt-4 text-sm leading-relaxed text-gray-500">
                                        Already have a shop? Sign in to open
                                        your workspace.
                                    </p>
                                </>
                            )}
                        </CardContent>
                    </Card>
                    <section
                        aria-label="One account for shopping and selling"
                        className="space-y-5"
                    >
                        {[
                            'One account for shopping, selling, and existing broker access.',
                            'Your shop and stock belong to you.',
                            'Manage your shop details and products from My Workspace.',
                        ].map((text) => (
                            <div key={text} className="flex gap-3">
                                <Check
                                    className="mt-0.5 size-5 shrink-0 text-primary"
                                    aria-hidden="true"
                                />
                                <p className="text-sm leading-relaxed text-gray-600">
                                    {text}
                                </p>
                            </div>
                        ))}
                        <p className="border-t border-gray-200 pt-5 text-sm leading-relaxed text-gray-500">
                            Your account details stay with you. Opening a shop
                            does not ask you to verify them again.
                        </p>
                    </section>
                </div>
            </div>
        </StorefrontPageLayout>
    );
}
