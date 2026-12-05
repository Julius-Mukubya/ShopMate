import { Link, router } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import Logo from '@/components/brand/logo';

/** The soft blue wave along the bottom of the sign-in and sign-up pages. */
function Wave() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28 lg:h-36"
        >
            <path
                d="M0 70 C240 10 420 20 640 70 C860 120 1100 110 1440 40 L1440 160 L0 160 Z"
                fill="#dff0fd"
            />
            <path
                d="M0 105 C220 60 440 70 680 112 C920 152 1160 130 1440 84 L1440 160 L0 160 Z"
                fill="#b9e0fb"
            />
        </svg>
    );
}

/**
 * The sign-in and sign-up page: a white page with the Aire logo, one centred
 * column and a blue wave at the bottom. The same on phones and desktop; the
 * column just has more air around it on a large screen.
 */
export default function AireAuthShell({
    children,
    wide = false,
}: {
    children: ReactNode;
    /** For longer forms: a roomier column and a smaller logo. */
    wide?: boolean;
}) {
    const back = () => {
        if (window.history.length > 1) {
            window.history.back();
        } else {
            router.visit('/');
        }
    };

    return (
        <div className="relative isolate min-h-svh overflow-hidden bg-white text-ink">
            <button
                type="button"
                onClick={back}
                aria-label="Go back"
                className="absolute top-3 left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink shadow-md ring-1 ring-line active:bg-page sm:top-5 sm:left-5"
            >
                <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <Wave />
            <main
                className={`relative z-[1] mx-auto flex min-h-svh w-full flex-col px-5 pt-6 sm:pt-12 lg:pt-10 ${
                    wide
                        ? 'max-w-[36rem] pb-32 sm:pb-40'
                        : 'max-w-[26rem] pb-28 sm:pb-36 lg:justify-center'
                }`}
            >
                <Link
                    href="/"
                    aria-label="Aire home"
                    className="mx-auto mt-1 flex w-fit items-center"
                >
                    <Logo variant="wordmark" height={84} />
                </Link>
                {children}
            </main>
        </div>
    );
}
