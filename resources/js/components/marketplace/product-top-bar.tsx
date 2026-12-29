import { Link, router } from '@inertiajs/react';
import { ChevronLeft, Share2, ShoppingCart } from 'lucide-react';
import { useAccount } from '@/components/navigation/account-links';

/**
 * The phone's top bar on a product page: back, a small title, share and the
 * cart. About 44px tall. Larger screens keep the full marketplace header.
 */
export default function ProductTopBar({
    fallbackHref,
    cartCount,
    onShare,
}: {
    /** Where "back" goes when there is nothing to go back to. */
    fallbackHref: string;
    cartCount: number;
    onShare: () => void;
}) {
    const { canOrder } = useAccount();

    function back() {
        if (window.history.length > 1) {
            window.history.back();
        } else {
            router.visit(fallbackHref);
        }
    }

    const icon =
        'relative flex size-11 items-center justify-center rounded-full text-ink active:bg-page';

    return (
        <header className="sticky top-0 z-40 border-b border-line bg-white md:hidden">
            <div className="mx-auto flex h-11 max-w-2xl items-center px-1">
                <button
                    type="button"
                    aria-label="Back"
                    onClick={back}
                    className={icon}
                >
                    <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
                <p className="flex-1 text-sm font-semibold text-ink">Product</p>
                <button
                    type="button"
                    aria-label="Share this product"
                    onClick={onShare}
                    className={icon}
                >
                    <Share2 aria-hidden="true" className="size-[18px]" />
                </button>
                {canOrder && (
                    <Link
                        href="/cart"
                        aria-label={
                            cartCount > 0
                                ? `Cart, ${cartCount} items`
                                : 'Cart, empty'
                        }
                        className={icon}
                    >
                        <ShoppingCart aria-hidden="true" className="size-5" />
                        {cartCount > 0 && (
                            <span className="absolute top-1 right-0.5 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-4 font-bold text-white">
                                {cartCount > 99 ? '99+' : cartCount}
                            </span>
                        )}
                    </Link>
                )}
            </div>
        </header>
    );
}
