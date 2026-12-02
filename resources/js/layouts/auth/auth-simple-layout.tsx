import { Link } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck, Smartphone, Store, Truck } from 'lucide-react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

const promises = [
    {
        icon: Store,
        title: 'Independent local shops',
        text: 'Every listing shows who sells it.',
    },
    {
        icon: Truck,
        title: 'Delivered by the shop',
        text: 'The seller packs and delivers to you.',
    },
    {
        icon: Smartphone,
        title: 'Pay your way',
        text: 'MTN MoMo, Airtel Money or card.',
    },
];

/**
 * Sign in, create an account and the other account pages. Always light, like
 * the rest of the shop, whatever the device's dark mode setting.
 * Phones: logo, then the form. Desktop: a ShopMate panel beside the form.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="theme-light min-h-svh bg-page text-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <aside className="relative hidden overflow-hidden bg-brand lg:block">
                <img
                    src="/images/hero-market.jpg"
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity"
                />
                <div className="relative flex h-full flex-col justify-between p-12 text-white xl:p-16">
                    <Link href={home()} className="flex items-center gap-2.5">
                        <img
                            src="/images/logo.svg"
                            alt=""
                            width={40}
                            height={40}
                            className="rounded-lg bg-white"
                        />
                        <span className="text-2xl font-bold tracking-tight">
                            ShopMate
                        </span>
                    </Link>
                    <div className="max-w-md">
                        <p className="text-4xl leading-tight font-bold tracking-tight">
                            Shop from trusted local stores across Uganda.
                        </p>
                        <ul className="mt-10 space-y-5">
                            {promises.map(({ icon: Icon, title, text }) => (
                                <li key={title} className="flex gap-4">
                                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15">
                                        <Icon
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                        />
                                    </span>
                                    <span>
                                        <span className="block font-semibold">
                                            {title}
                                        </span>
                                        <span className="text-sm text-white/80">
                                            {text}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <p className="flex items-center gap-2 text-sm text-white/80">
                        <ShieldCheck aria-hidden="true" className="h-4 w-4" />
                        Secure payment through Flutterwave.
                    </p>
                </div>
            </aside>

            <main className="flex min-h-svh flex-col px-4 pt-3 pb-8 sm:px-6 lg:min-h-0 lg:justify-center lg:px-12 lg:py-12">
                <div className="flex items-center justify-between lg:hidden">
                    <Link
                        href={home()}
                        className="flex min-h-11 items-center gap-2"
                    >
                        <img
                            src="/images/logo.svg"
                            alt=""
                            width={30}
                            height={30}
                        />
                        <span className="text-lg font-bold tracking-tight">
                            ShopMate
                        </span>
                    </Link>
                    <Link
                        href={home()}
                        className="flex min-h-11 items-center gap-1 text-sm font-medium text-muted-ink"
                    >
                        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                        Back to shop
                    </Link>
                </div>

                <div className="mx-auto mt-6 w-full max-w-md lg:mt-0">
                    <Link
                        href={home()}
                        className="mb-8 hidden items-center gap-1.5 text-sm font-medium text-muted-ink hover:text-ink lg:inline-flex"
                    >
                        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                        Back to shop
                    </Link>
                    <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">
                        {title}
                    </h1>
                    {description && (
                        <p className="mt-1.5 text-[15px] text-muted-ink">
                            {description}
                        </p>
                    )}
                    <div className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-7">
                        {children}
                    </div>
                </div>
            </main>
        </div>
    );
}
