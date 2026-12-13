import { Link } from '@inertiajs/react';
import { Compass, MessageSquarePlus, Store } from 'lucide-react';
import RequestProductButton from '@/components/marketplace/request-product-dialog';
import { useAccount } from '@/components/navigation/account-links';

/** Three ways into the marketplace, as slim chips under the hero. */
export function MarketplaceShortcuts() {
    const { sellHref } = useAccount();
    const shortcuts = [
        {
            icon: Compass,
            title: 'Discover shops',
            href: '/suppliers',
        },
        {
            icon: MessageSquarePlus,
            title: 'Request a product',
            href: '/requests',
        },
        {
            icon: Store,
            title: 'Sell on Aire',
            href: sellHref,
        },
    ];

    return (
        // One slim row of chips: icon first, then the words. It scrolls sideways when it does not fit.
        <ul className="flex [scrollbar-width:none] gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden">
            {shortcuts.map(({ icon: Icon, ...card }) => {
                const className =
                    'flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white pr-3 pl-1.5 whitespace-nowrap hover:border-brand';
                const content = (
                    <>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-light text-brand">
                            <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-[13px] font-semibold text-ink">
                            {card.title}
                        </span>
                    </>
                );

                // Requesting opens the quick box; the others go to their page.
                return (
                    <li key={card.title} className="shrink-0">
                        {card.href === '/requests' ? (
                            <RequestProductButton className={className}>
                                {content}
                            </RequestProductButton>
                        ) : (
                            <Link href={card.href} className={className}>
                                {content}
                            </Link>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
