import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import RequestProductButton from '@/components/marketplace/request-product-dialog';
import { useAccount } from '@/components/navigation/account-links';

/** The two cards beside the desktop carousel; side by side on tablets. */
export function QuickActionCards() {
    const { sellHref } = useAccount();
    const cards = [
        {
            title: 'Can’t find a product?',
            message: 'Post what you need and shops send you offers.',
            action: 'Request it',
            href: '/requests',
            image: '/images/illustrations/banners/requests.svg',
            tint: 'bg-brand-light',
        },
        {
            title: 'Sell on ShopMate',
            message: 'Open a shop and reach buyers across Uganda.',
            action: 'Start selling',
            href: sellHref,
            image: '/images/illustrations/shops/tech.svg',
            tint: 'bg-emerald-50',
        },
    ];

    return (
        <div className="hidden grid-cols-2 gap-3 md:grid lg:h-80 lg:grid-cols-1 lg:grid-rows-2">
            {cards.map((card) => {
                const className = `relative flex min-h-37 flex-col overflow-hidden rounded-xl border border-line p-4 text-left hover:border-brand ${card.tint}`;
                const content = (
                    <>
                        <span className="font-bold text-ink">{card.title}</span>
                        <span className="mt-1 text-[13px] leading-snug text-slate-600">
                            {card.message}
                        </span>
                        <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-brand">
                            {card.action}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </span>
                        <img
                            src={card.image}
                            alt=""
                            width={96}
                            height={64}
                            className="absolute right-1 bottom-1 h-14 w-24 object-contain"
                        />
                    </>
                );

                // Requesting opens the quick box; selling goes to its page.
                return card.href === '/requests' ? (
                    <RequestProductButton
                        key={card.title}
                        className={className}
                    >
                        {content}
                    </RequestProductButton>
                ) : (
                    <Link
                        key={card.title}
                        href={card.href}
                        className={className}
                    >
                        {content}
                    </Link>
                );
            })}
        </div>
    );
}
