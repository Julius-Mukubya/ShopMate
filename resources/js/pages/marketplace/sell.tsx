import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, Check, Store } from 'lucide-react';
import { useRef, useState } from 'react';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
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
    const authStarting = useRef(false);
    const [authDestination, setAuthDestination] = useState<string | null>(null);
    const [authError, setAuthError] = useState('');

    async function startAuthentication(destination: 'register' | 'login') {
        if (authStarting.current) return;
        authStarting.current = true;
        setAuthDestination(destination);
        setAuthError('');
        const finish = () => {
            authStarting.current = false;
            setAuthDestination(null);
        };
        try {
            if (destination === 'register') {
                // The existing protected entry stores Laravel's intended URL.
                // Follow its guest redirect before choosing the register screen.
                const response = await fetch('/sell/start', {
                    credentials: 'same-origin',
                    headers: { Accept: 'text/html' },
                });
                if (!response.ok) throw new Error('Sell entry unavailable');
                const isGuest = new URL(response.url).pathname === '/login';
                router.visit(isGuest ? '/register' : '/sell', {
                    onFinish: finish,
                });
            } else {
                router.visit('/sell/start', { onFinish: finish });
            }
        } catch {
            setAuthError(
                'We couldn’t open the account page. Please try again.',
            );
            finish();
        }
    }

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
                            Open your shop. Reach more customers.
                        </h1>
                        <p className="mt-4 text-base leading-relaxed text-gray-600">
                            Open a shop for free, list your products, manage
                            orders and reach customers across Uganda.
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
                                    : 'Create an account or sign in. We’ll bring you back to open your shop.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {signedIn ? (
                                <ShopDetailsForm categories={categories} />
                            ) : (
                                <>
                                    {authError && (
                                        <Alert
                                            variant="destructive"
                                            className="mb-4"
                                        >
                                            <AlertDescription>
                                                {authError}
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                    <div
                                        className="flex flex-col gap-3"
                                        aria-busy={authDestination !== null}
                                    >
                                        <Button
                                            type="button"
                                            className="min-h-12 w-full"
                                            disabled={authDestination !== null}
                                            onClick={() =>
                                                void startAuthentication(
                                                    'register',
                                                )
                                            }
                                        >
                                            {authDestination === 'register' ? (
                                                <Spinner />
                                            ) : (
                                                <ArrowRight aria-hidden="true" />
                                            )}
                                            Create account
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="min-h-12 w-full"
                                            disabled={authDestination !== null}
                                            onClick={() =>
                                                void startAuthentication(
                                                    'login',
                                                )
                                            }
                                        >
                                            {authDestination === 'login' && (
                                                <Spinner />
                                            )}
                                            Sign in
                                        </Button>
                                    </div>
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
                            'One account for shopping and selling.',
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
