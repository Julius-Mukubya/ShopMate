import { Link } from '@inertiajs/react';
import { LifeBuoy, PackageCheck, Store } from 'lucide-react';

/** Only statements that are true today. */
const facts = [
    {
        icon: Store,
        title: 'Independent shops',
        text: 'Each listing shows who is selling it.',
    },
    {
        icon: PackageCheck,
        title: 'Delivery by the seller',
        text: 'The seller packs and delivers your order.',
    },
    {
        icon: LifeBuoy,
        title: 'Help when you need it',
        text: 'Answers and contacts in the help centre.',
        href: '/help',
    },
];

export function CompactTrustIndicators() {
    return (
        <ul className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            {facts.map(({ icon: Icon, title, text, href }) => {
                const content = (
                    <>
                        <Icon
                            aria-hidden="true"
                            className="h-5 w-5 shrink-0 text-brand"
                        />
                        <span>
                            <span className="block text-sm font-semibold text-ink">
                                {title}
                            </span>
                            <span className="block text-xs text-muted-ink">
                                {text}
                            </span>
                        </span>
                    </>
                );

                return (
                    <li key={title} className="bg-white">
                        {href ? (
                            <Link
                                href={href}
                                className="flex items-center gap-3 p-3 hover:bg-brand-light"
                            >
                                {content}
                            </Link>
                        ) : (
                            <span className="flex items-center gap-3 p-3">
                                {content}
                            </span>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

export function MarketplaceEmptyState() {
    return (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white p-4 text-center sm:flex-row sm:text-left">
            <img
                src="/images/illustrations/banners/shops.svg"
                alt=""
                width={96}
                height={72}
                className="h-18 w-24 object-contain"
            />
            <div className="flex-1">
                <p className="font-semibold text-ink">No products yet.</p>
                <p className="text-sm text-muted-ink">
                    Can’t find what you need? Request a product.
                </p>
            </div>
            <Link
                href="/requests"
                className="flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
                Request a product
            </Link>
        </div>
    );
}
