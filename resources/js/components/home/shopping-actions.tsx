import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ClipboardList,
    Heart,
    LayoutGrid,
    Sparkles,
    Store,
} from 'lucide-react';
import { useAccount } from '@/components/navigation/account-links';
import type { RequestData } from '@/lib/shop';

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

export function ProductRequestBanner() {
    return (
        <Link
            href="/requests"
            className="flex items-center gap-3 rounded-xl border border-brand-soft bg-brand-light p-3 active:bg-brand-soft lg:hidden"
        >
            <img
                src="/images/illustrations/banners/requests.svg"
                alt=""
                width={72}
                height={56}
                className="h-14 w-18 shrink-0 object-contain"
            />
            <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink">
                    Can’t find a product?
                </span>
                <span className="block text-[13px] text-slate-600">
                    Tell sellers what you’re looking for.
                </span>
            </span>
            <ArrowRight aria-hidden="true" className="h-5 w-5 text-brand" />
        </Link>
    );
}

/** The two cards beside the desktop carousel; side by side on tablets. */
export function QuickActionCards() {
    const { sellHref } = useAccount();
    const cards = [
        {
            title: 'Can’t find a product?',
            message: 'Request what you need and receive offers from sellers.',
            action: 'Request it',
            href: '/requests',
            image: '/images/illustrations/banners/requests.svg',
            tint: 'bg-brand-light',
        },
        {
            title: 'Grow your business',
            message: 'Discover how to open a shop on ShopMate.',
            action: 'Learn how',
            href: sellHref,
            image: '/images/illustrations/shops/tech.svg',
            tint: 'bg-emerald-50',
        },
    ];

    return (
        <div className="hidden grid-cols-2 gap-3 md:grid lg:h-80 lg:grid-cols-1 lg:grid-rows-2">
            {cards.map((card) => (
                <Link
                    key={card.title}
                    href={card.href}
                    className={`relative flex min-h-37 flex-col overflow-hidden rounded-xl border border-line p-4 hover:border-brand ${card.tint}`}
                >
                    <span className="font-bold text-ink">{card.title}</span>
                    <span className="mt-1 text-[13px] leading-snug text-slate-600">
                        {card.message}
                    </span>
                    <span className="mt-auto flex items-center gap-1 text-sm font-semibold text-brand">
                        {card.action}
                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <img
                        src={card.image}
                        alt=""
                        width={96}
                        height={64}
                        className="absolute right-1 bottom-1 h-14 w-24 object-contain"
                    />
                </Link>
            ))}
        </div>
    );
}

/** Real open requests, so shoppers and sellers can see the feature working. */
export function OpenRequests({ requests }: { requests: RequestData[] }) {
    if (requests.length === 0) {
        return null;
    }

    return (
        <div className="flex [scrollbar-width:none] items-center gap-2 overflow-x-auto text-[13px] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 text-slate-600">Buyers want:</span>
            {requests.map((request) => (
                <Link
                    key={request.id}
                    href={`/requests/${request.id}`}
                    className="flex h-9 max-w-60 shrink-0 items-center rounded-full border border-line bg-white px-3 text-ink hover:border-brand"
                >
                    <span className="truncate">{request.title}</span>
                </Link>
            ))}
        </div>
    );
}
