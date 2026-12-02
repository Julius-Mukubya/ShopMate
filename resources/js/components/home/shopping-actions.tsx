import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ClipboardList,
    Heart,
    LayoutGrid,
    Sparkles,
    Store,
} from 'lucide-react';
import RequestProductButton from '@/components/marketplace/request-product-dialog';
import { useAccount } from '@/components/navigation/account-links';

const chip =
    'flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-medium text-ink active:bg-brand-light';

/** Phones and tablets; desktop has these in its navigation row. */
export function ShoppingShortcuts({ hasArrivals }: { hasArrivals: boolean }) {
    const { user } = useAccount();
    const shortcuts = [
        ...(hasArrivals
            ? [{ label: 'New arrivals', href: '#new-arrivals', icon: Sparkles }]
            : []),
        { label: 'Discover shops', href: '/suppliers', icon: Store },
        { label: 'Product requests', href: '/requests', icon: ClipboardList },
        {
            label: 'Saved items',
            href: user ? '/wishlist' : '/login',
            icon: Heart,
        },
        { label: 'All products', href: '/products', icon: LayoutGrid },
    ];

    return (
        <nav
            aria-label="Shopping shortcuts"
            className="-mx-3.5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-3.5 lg:hidden [&::-webkit-scrollbar]:hidden"
        >
            {shortcuts.map(({ label, href, icon: Icon }) => {
                const content = (
                    <>
                        <Icon
                            aria-hidden="true"
                            className="h-4 w-4 text-brand"
                        />
                        {label}
                    </>
                );

                return href.startsWith('#') ? (
                    <a key={label} href={href} className={chip}>
                        {content}
                    </a>
                ) : (
                    <Link key={label} href={href} className={chip}>
                        {content}
                    </Link>
                );
            })}
        </nav>
    );
}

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
