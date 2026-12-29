import { Link } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Clock3, Mail } from 'lucide-react';
import type { ReactNode } from 'react';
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
import { contact } from '@/data/footer-content';

export type AccessRequestState = {
    id: number;
    status: string;
    submittedAt: string | null;
} | null;

/**
 * The page for asking to become a supplier or a broker: an explanation on the
 * left and, on the right, the one thing to do next. Same on both entry pages.
 */
export function AccessRequestPage({
    crumb,
    icon,
    kicker,
    title,
    intro,
    points,
    notice,
    children,
}: {
    crumb: string;
    icon: ReactNode;
    kicker: string;
    title: string;
    intro: string;
    points: string[];
    notice?: ReactNode;
    children: ReactNode;
}) {
    return (
        <StorefrontPageLayout>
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
                            <BreadcrumbPage>{crumb}</BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                {notice}

                <div className="grid items-start gap-8 py-8 sm:py-12 lg:grid-cols-2 lg:gap-x-16">
                    <section aria-labelledby="request-title">
                        <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
                            {icon}
                        </div>
                        <p className="text-sm font-semibold text-primary">
                            {kicker}
                        </p>
                        <h1
                            id="request-title"
                            className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
                        >
                            {title}
                        </h1>
                        <p className="mt-4 max-w-lg text-base leading-relaxed text-gray-600">
                            {intro}
                        </p>
                        <ul className="mt-6 space-y-3 text-sm leading-relaxed text-gray-600">
                            {points.map((point) => (
                                <li key={point} className="flex gap-2.5">
                                    <CheckCircle2
                                        className="mt-0.5 size-4 shrink-0 text-primary"
                                        aria-hidden="true"
                                    />
                                    {point}
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section
                        aria-labelledby="request-heading"
                        className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8"
                    >
                        {children}
                        <div className="mt-6 border-t border-gray-200 pt-5 text-sm text-gray-600">
                            <a
                                href={`mailto:${contact.email}`}
                                className="inline-flex min-h-11 items-center gap-2 text-primary underline-offset-4 hover:underline"
                            >
                                <Mail className="size-4" aria-hidden="true" />
                                Questions? Contact support
                            </a>
                        </div>
                    </section>
                </div>
            </div>
        </StorefrontPageLayout>
    );
}

/** The request is with our team: its reference and date, and nothing to fill in. */
export function RequestSent({
    request,
    waiting,
}: {
    request: NonNullable<AccessRequestState>;
    waiting: string;
}) {
    return (
        <div role="status">
            <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-accent text-primary">
                <Clock3 className="size-6" aria-hidden="true" />
            </div>
            <h2 id="request-heading" className="text-xl font-bold">
                {request.status === 'investigating'
                    ? 'Your request is being reviewed'
                    : 'Your request has been sent'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">
                {waiting} You don’t need to submit another request.
            </p>
            <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                Reference #{request.id}
                {request.submittedAt && (
                    <>
                        {' '}
                        · Submitted{' '}
                        {new Intl.DateTimeFormat('en-GB', {
                            dateStyle: 'medium',
                            timeZone: 'Africa/Kampala',
                        }).format(new Date(request.submittedAt))}
                    </>
                )}
            </p>
            <Button asChild variant="outline" className="mt-6 min-h-11 w-full">
                <Link href="/products">
                    Continue shopping
                    <ArrowRight aria-hidden="true" />
                </Link>
            </Button>
        </div>
    );
}

/** Why an account cannot ask, in a calm box. */
export function RequestBlocked({ reason }: { reason: string }) {
    return (
        <div role="note">
            <h2 id="request-heading" className="text-xl font-bold">
                This request is not available
            </h2>
            <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-600">
                {reason}
            </p>
        </div>
    );
}

/** For a visitor who is not signed in. */
export function SignInFirst({
    href,
    heading,
}: {
    href: string;
    heading: string;
}) {
    return (
        <>
            <h2 id="request-heading" className="text-xl font-bold">
                {heading}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-600">
                Sign in to send your details. New to Aire? Choose Sign up on the
                next screen, then we’ll bring you back here.
            </p>
            <Button asChild className="mt-6 min-h-11 w-full">
                <Link href={href}>
                    Continue with your account
                    <ArrowRight aria-hidden="true" />
                </Link>
            </Button>
            <p className="mt-4 text-sm leading-relaxed text-gray-500">
                Creating an account does not activate this. Our team reviews
                every request first.
            </p>
        </>
    );
}
