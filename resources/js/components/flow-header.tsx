import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import Logo from '@/components/brand/logo';

/**
 * The top bar of a buying step (Cart, Checkout): a way back, a small title
 * and the logo. Nothing else, so the page stays about the purchase.
 */
export default function FlowHeader({
    title,
    backHref,
}: {
    title: string;
    backHref: string;
}) {
    return (
        <header className="sticky top-0 z-40 border-b border-line bg-white">
            <div className="mx-auto flex h-12 max-w-2xl items-center gap-1 px-1.5">
                <Link
                    href={backHref}
                    aria-label="Back"
                    className="flex size-11 items-center justify-center rounded-full text-ink active:bg-page"
                >
                    <ChevronLeft aria-hidden="true" className="size-5" />
                </Link>
                <h1 className="flex-1 text-base font-semibold text-ink">
                    {title}
                </h1>
                <Link href="/" aria-label="Aire home" className="pr-2.5">
                    <Logo variant="wordmark" height={24} />
                </Link>
            </div>
        </header>
    );
}
