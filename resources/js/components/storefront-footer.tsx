import { Link, usePage } from '@inertiajs/react';
import {
    ArrowUp,
    Facebook,
    Instagram,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    ShieldCheck,
    Store,
    Truck,
    Twitter,
    Youtube,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAccount } from '@/components/navigation/account-links';
import MobileBottomNavigation from '@/components/navigation/mobile-bottom-navigation';
import {
    contact,
    paymentMethods,
    socials,
    support,
} from '@/data/footer-content';

type FooterLink = { label: string; href: string };

const socialIcons: Record<(typeof socials)[number]['name'], LucideIcon> = {
    Facebook,
    Instagram,
    X: Twitter,
    YouTube: Youtube,
};

/** Only promises the marketplace keeps today. */
const promises = [
    {
        icon: Store,
        title: 'Independent local shops',
        text: 'Every listing shows who sells it.',
    },
    {
        icon: Truck,
        title: 'Delivered by the shop',
        text: 'The seller packs and delivers.',
    },
    {
        icon: ShieldCheck,
        title: 'Secure payment',
        text: 'Mobile Money and card via Flutterwave.',
    },
];

function FooterAnchor({ link }: { link: FooterLink }) {
    const className =
        'inline-flex min-h-9 items-center text-slate-300 hover:text-white hover:underline';

    return link.href.startsWith('mailto:') ? (
        <a href={link.href} className={className}>
            {link.label}
        </a>
    ) : (
        <Link href={link.href} className={className}>
            {link.label}
        </Link>
    );
}

/** A link once the contact details are real; plain text until then. */
function ContactItem({
    icon: Icon,
    href,
    children,
}: {
    icon: LucideIcon;
    href: string | null;
    children: ReactNode;
}) {
    const content = (
        <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10">
                <Icon aria-hidden="true" className="h-4 w-4 text-white" />
            </span>
            <span className="min-w-0">{children}</span>
        </>
    );
    const className = 'flex min-h-11 items-center gap-3 text-left';

    return href ? (
        <a href={href} className={`${className} hover:text-white`}>
            {content}
        </a>
    ) : (
        <span className={className}>{content}</span>
    );
}

/**
 * The site footer, and the bottom navigation on phones. Pages with their own
 * bar fixed above the bottom menu (the product page) pass hasMobileActions so
 * the footer is not hidden behind it.
 */
export default function StorefrontFooter({
    hasMobileActions = false,
}: {
    hasMobileActions?: boolean;
}) {
    const { user, sellHref } = useAccount();
    const isSellPage = usePage().component === 'marketplace/sell';
    const live = !contact.placeholder;
    const digits = (value: string) => value.replace(/\D/g, '');

    const columns: { title: string; links: FooterLink[] }[] = [
        {
            title: 'Shop',
            links: [
                { label: 'All products', href: '/products' },
                { label: 'Categories', href: '/categories' },
                { label: 'Local shops', href: '/suppliers' },
                { label: 'Request a product', href: '/requests' },
            ],
        },
        {
            title: 'Help',
            links: [
                { label: 'Help centre', href: '/help' },
                { label: 'Track an order', href: user ? '/orders' : '/login' },
                { label: 'Returns and refunds', href: support('Returns') },
                { label: 'Report a problem', href: support('Problem') },
            ],
        },
        {
            title: 'Sell',
            links: [
                { label: 'Sell on ShopMate', href: sellHref },
                ...(!isSellPage
                    ? [{ label: 'Become a broker', href: '/suppliers' }]
                    : []),
                {
                    label: 'Seller agreement',
                    href: support('Seller agreement'),
                },
            ],
        },
        {
            title: 'ShopMate',
            links: [
                { label: 'Terms of service', href: support('Terms') },
                { label: 'Privacy policy', href: support('Privacy') },
                { label: 'How ranking works', href: support('Ranking') },
            ],
        },
    ];

    return (
        <>
            <footer
                id="footer"
                className={`mt-6 bg-ink text-sm text-slate-300 md:pb-0 ${hasMobileActions ? 'pb-[calc(9.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))]'}`}
            >
                {/* Promises: a light band that closes the page above. */}
                <div className="border-b border-white/10 bg-brand">
                    <ul className="mx-auto grid max-w-[1440px] gap-3 px-3.5 py-4 text-white sm:grid-cols-3 md:px-6 lg:px-8">
                        {promises.map(({ icon: Icon, title, text }) => (
                            <li key={title} className="flex items-center gap-3">
                                <Icon
                                    aria-hidden="true"
                                    className="h-6 w-6 shrink-0"
                                />
                                <span>
                                    <span className="block font-semibold">
                                        {title}
                                    </span>
                                    <span className="block text-xs text-white/80">
                                        {text}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="mx-auto max-w-[1440px] px-3.5 py-8 md:px-6 lg:px-8">
                    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)]">
                        {/* Brand and contact */}
                        <div>
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2"
                            >
                                <img
                                    src="/images/logo.svg"
                                    alt=""
                                    width={32}
                                    height={32}
                                    loading="lazy"
                                    className="rounded-md bg-white p-0.5"
                                />
                                <span className="text-lg font-bold text-white">
                                    ShopMate
                                </span>
                            </Link>
                            <p className="mt-2 max-w-sm">
                                Shop from trusted local stores across Uganda,
                                compare prices, and request what you can’t find.
                            </p>

                            <div className="mt-4 grid gap-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                <ContactItem
                                    icon={MessageCircle}
                                    href={
                                        live
                                            ? `https://wa.me/${digits(contact.whatsapp)}`
                                            : null
                                    }
                                >
                                    <span className="block text-xs text-slate-400">
                                        WhatsApp
                                    </span>
                                    {contact.whatsapp}
                                </ContactItem>
                                <ContactItem
                                    icon={Phone}
                                    href={
                                        live
                                            ? `tel:+${digits(contact.phone)}`
                                            : null
                                    }
                                >
                                    <span className="block text-xs text-slate-400">
                                        Call · {contact.hours}
                                    </span>
                                    {contact.phone}
                                </ContactItem>
                                <ContactItem
                                    icon={Mail}
                                    href={`mailto:${contact.email}`}
                                >
                                    <span className="block text-xs text-slate-400">
                                        Email
                                    </span>
                                    {contact.email}
                                </ContactItem>
                                <ContactItem icon={MapPin} href={null}>
                                    <span className="block text-xs text-slate-400">
                                        Based in
                                    </span>
                                    {contact.address}
                                </ContactItem>
                            </div>
                        </div>

                        {/* Links */}
                        <nav
                            aria-label="Footer"
                            className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4"
                        >
                            {columns.map((column) => (
                                <div key={column.title}>
                                    <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
                                        {column.title}
                                    </h2>
                                    <ul className="mt-2">
                                        {column.links.map((link) => (
                                            <li key={link.label}>
                                                <FooterAnchor link={link} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </nav>
                    </div>

                    {/* Payment and social */}
                    <div className="mt-8 flex flex-col gap-5 border-t border-white/10 pt-6 md:flex-row md:items-center md:justify-between">
                        <div>
                            <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
                                Pay with
                            </h2>
                            <ul className="mt-2 flex flex-wrap gap-2">
                                {paymentMethods.map((method) => (
                                    <li
                                        key={method.name}
                                        className={`flex h-8 items-center rounded-md px-2.5 text-xs font-bold ${method.className}`}
                                    >
                                        {method.name === 'Mastercard' && (
                                            <span
                                                aria-hidden="true"
                                                className="mr-1.5 flex"
                                            >
                                                <span className="h-3.5 w-3.5 rounded-full bg-[#eb001b]" />
                                                <span className="-ml-1.5 h-3.5 w-3.5 rounded-full bg-[#f79e1b] mix-blend-multiply" />
                                            </span>
                                        )}
                                        {method.name}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <h2 className="text-xs font-semibold tracking-wider text-white uppercase">
                                Follow us
                            </h2>
                            <ul className="mt-1 flex gap-1">
                                {socials.map(({ name, url }) => {
                                    const Icon = socialIcons[name];
                                    const icon = (
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4.5 w-4.5"
                                        />
                                    );
                                    const className =
                                        'flex h-11 w-11 items-center justify-center rounded-full text-slate-300';

                                    return (
                                        <li key={name}>
                                            {live ? (
                                                <a
                                                    href={url}
                                                    aria-label={`ShopMate on ${name}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className={`${className} hover:bg-white/10 hover:text-white`}
                                                >
                                                    {icon}
                                                </a>
                                            ) : (
                                                <span
                                                    role="img"
                                                    aria-label={`${name}, coming soon`}
                                                    title="Coming soon"
                                                    className={className}
                                                >
                                                    {icon}
                                                </span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                </div>

                <div className="border-t border-white/10">
                    <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3.5 py-4 text-xs text-slate-400 md:px-6 lg:px-8">
                        <p>
                            &copy; {new Date().getFullYear()} ShopMate. Prices
                            in Ugandan shillings (UGX).
                        </p>
                        <a
                            href="#top"
                            onClick={(event) => {
                                event.preventDefault();
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="inline-flex min-h-9 items-center gap-1 hover:text-white"
                        >
                            <ArrowUp
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                            />
                            Back to top
                        </a>
                    </div>
                </div>
            </footer>
            <MobileBottomNavigation />
        </>
    );
}
