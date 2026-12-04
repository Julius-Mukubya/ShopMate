import { Link } from '@inertiajs/react';
import { ArrowRight, Compass, MessageSquarePlus, Store } from 'lucide-react';
import RequestProductButton from '@/components/marketplace/request-product-dialog';
import { useAccount } from '@/components/navigation/account-links';

/** Three ways into the marketplace, in one compact row under the hero. */
export function MarketplaceShortcuts() {
    const { sellHref } = useAccount();
    const shortcuts = [
        {
            icon: Compass,
            title: 'Discover shops',
            message: 'Browse independent businesses',
            action: 'Browse',
            href: '/suppliers',
        },
        {
            icon: MessageSquarePlus,
            title: 'Request a product',
            message: 'Tell shops what you need',
            action: 'Request',
            href: '/requests',
        },
        {
            icon: Store,
            title: 'Start selling',
            message: 'Open a shop on Aire',
            action: 'Sell',
            href: sellHref,
        },
    ];

    return (
        <ul className="grid grid-cols-3 gap-2 md:gap-3">
            {shortcuts.map(({ icon: Icon, ...card }) => {
                const className =
                    'flex h-full min-h-16 w-full flex-col items-center justify-center gap-1 rounded-xl border border-line bg-white px-1.5 py-2 text-center hover:border-brand md:h-18 md:flex-row md:justify-start md:gap-3 md:px-4 md:text-left';
                const content = (
                    <>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand md:h-10 md:w-10">
                            <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                        </span>
                        <span className="min-w-0 md:flex-1">
                            <span className="block text-[12px] leading-tight font-semibold text-ink md:text-sm">
                                {card.title}
                            </span>
                            <span className="hidden truncate text-[13px] text-muted-ink md:block">
                                {card.message}
                            </span>
                        </span>
                        <span className="hidden items-center gap-1 text-sm font-semibold text-brand lg:flex">
                            {card.action}
                            <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </span>
                    </>
                );

                // Requesting opens the quick box; the others go to their page.
                return (
                    <li key={card.title}>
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
