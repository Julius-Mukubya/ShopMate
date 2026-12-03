import { Link, usePage } from '@inertiajs/react';
import { useAccount } from '@/components/navigation/account-links';
import MobileBottomNavigation from '@/components/navigation/mobile-bottom-navigation';

type FooterLink = { label: string; href: string; mail?: boolean };

const mail = (label: string, subject: string): FooterLink => ({
    label,
    href: `mailto:support@shopmate.ug?subject=${encodeURIComponent(subject)}`,
    mail: true,
});

function FooterAnchor({ link }: { link: FooterLink }) {
    const className =
        'inline-flex min-h-9 items-center text-muted-ink hover:text-brand';

    return link.mail ? (
        <a href={link.href} className={className}>
            {link.label}
        </a>
    ) : (
        <Link href={link.href} className={className}>
            {link.label}
        </Link>
    );
}

/** A compact footer, and the bottom navigation on phones. */
export default function StorefrontFooter({
    hasMobileActions = false,
}: {
    hasMobileActions?: boolean;
}) {
    const { user, sellHref } = useAccount();
    const isSellPage = usePage().component === 'marketplace/sell';
    const columns: { title: string; links: FooterLink[] }[] = [
        {
            title: 'Shop',
            links: [
                { label: 'All products', href: '/products' },
                { label: 'Categories', href: '/categories' },
                { label: 'Shops', href: '/suppliers' },
                { label: 'Request a product', href: '/requests' },
            ],
        },
        {
            title: 'Help',
            links: [
                { label: 'Help centre', href: '/help' },
                { label: 'Track an order', href: user ? '/orders' : '/login' },
                mail('Returns and refunds', 'Returns and refunds'),
                mail('Contact support', 'Support'),
            ],
        },
        {
            title: 'Sell',
            links: [
                { label: 'Sell on ShopMate', href: sellHref },
                ...(!isSellPage
                    ? [{ label: 'Become a broker', href: '/suppliers' }]
                    : []),
                mail('Seller agreements', 'Seller agreements'),
            ],
        },
        {
            title: 'Legal',
            links: [
                mail('Terms of service', 'Terms of Service'),
                mail('Privacy policy', 'Privacy Policy'),
                mail('How ranking works', 'Ranking'),
                mail('Sponsored policy', 'Sponsored policy'),
            ],
        },
    ];

    return (
        <>
            <footer
                id="footer"
                className={`border-t border-line bg-white text-sm md:pb-0 ${hasMobileActions ? 'pb-[calc(9.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]'}`}
            >
                <div className="mx-auto max-w-[1440px] px-3.5 py-5 md:px-6 md:py-8 lg:px-8">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-5 md:gap-6">
                        <div className="col-span-2 md:col-span-1">
                            <div className="flex items-center gap-2">
                                <img
                                    src="/images/logo.svg"
                                    alt=""
                                    width={28}
                                    height={28}
                                    loading="lazy"
                                />
                                <span className="font-bold text-ink">
                                    ShopMate
                                </span>
                            </div>
                            <p className="mt-1 max-w-56 text-muted-ink">
                                {isSellPage
                                    ? 'A marketplace for shops and shoppers across Uganda.'
                                    : 'A marketplace for shops, brokers and shoppers in Uganda.'}
                            </p>
                        </div>
                        {columns.map((column) => (
                            <div key={column.title}>
                                <h2 className="font-semibold text-ink">
                                    {column.title}
                                </h2>
                                <ul className="mt-1">
                                    {column.links.map((link) => (
                                        <li key={link.label}>
                                            <FooterAnchor link={link} />
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <p className="mt-4 border-t border-line pt-4 text-xs text-muted-ink">
                        &copy; {new Date().getFullYear()} ShopMate
                    </p>
                </div>
            </footer>
            <MobileBottomNavigation />
        </>
    );
}
