import { Head, Link } from '@inertiajs/react';
import {
    HelpCircle,
    Mail,
    Package,
    Search,
    ShieldCheck,
    Store,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAccount } from '@/components/navigation/account-links';
import StorefrontPageLayout from '@/components/storefront-page-layout';

const faqs = [
    {
        category: 'Buying & Delivery',
        question: 'How long does delivery take across Uganda?',
        answer: 'Orders within Kampala, Entebbe, and Wakiso typically arrive same-day or within 1–2 business days. Upcountry deliveries take 2–4 business days depending on the supplier and courier.',
    },
    {
        category: 'Payments',
        question: 'What payment methods does ShopMate support?',
        answer: 'You can pay securely using MTN Mobile Money, Airtel Money, or Visa/Mastercard via Flutterwave checkout.',
    },
    {
        category: 'Sourcing Requests',
        question: 'How do Product Requests work?',
        answer: 'If you cannot find a specific item or want competitive bulk quotes, post a sourcing request with your target budget and delivery location. Verified suppliers and brokers will submit offers you can compare and accept.',
    },
    {
        category: 'Brokers',
        question: 'How do I become a broker on ShopMate?',
        answer: 'Visit the Become a Broker page, pick verified suppliers whose products you want to promote, and apply. Once approved, you add your own markup within the supplier limit and earn it on each sale.',
    },
    {
        category: 'Sellers',
        question: 'How do I start selling on ShopMate?',
        answer: 'Open Sell on ShopMate, sign in or create an account, and send your shop details for review. Creating an account does not activate selling. Once selling access is enabled, the same link opens your Seller Dashboard to manage your store and products.',
    },
    {
        category: 'Orders & Support',
        question: 'How can I track an order or report an issue?',
        answer: 'Open My Orders from your account menu to view live fulfillment and payment status, or reach our support team directly at support@shopmate.ug.',
    },
];

const quickLinks = [
    {
        title: 'Track My Orders',
        description: 'View order status, delivery progress, and receipts.',
        href: '/orders',
        icon: Package,
    },
    {
        title: 'Product Requests',
        description: 'Post a custom request or compare seller offers.',
        href: '/requests',
        icon: HelpCircle,
    },
    {
        title: 'Become a Broker',
        description:
            'Partner with verified suppliers and earn from your markup.',
        href: '/suppliers',
        icon: Users,
    },
    {
        title: 'Sell on ShopMate',
        description: 'Open your shop or return to My Workspace.',
        href: '/sell',
        icon: Store,
    },
];

export default function HelpCenterPage() {
    const { brokerLink, canBroker } = useAccount();
    const [query, setQuery] = useState('');

    const filteredFaqs = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return faqs;

        return faqs.filter(
            (item) =>
                item.question.toLowerCase().includes(q) ||
                item.answer.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q),
        );
    }, [query]);

    return (
        <StorefrontPageLayout>
            <Head title="Help Center — ShopMate" />

            <section className="relative overflow-hidden border-b border-gray-200 bg-gray-800 py-12 sm:py-16">
                <img
                    src="/images/photos/pages/help.jpg"
                    alt=""
                    width={1280}
                    height={480}
                    className="absolute inset-0 h-full w-full object-cover"
                />
                {/* Darkens the photo so the white text stays readable. */}
                <div className="absolute inset-0 bg-gray-900/65" />
                <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
                    <h1 className="text-2xl font-bold text-white sm:text-4xl">
                        ShopMate Help Center
                    </h1>
                    <p className="mt-2 text-sm text-white/90 sm:text-base">
                        Find answers about orders, Mobile Money payments,
                        sourcing requests, and brokering.
                    </p>
                    <div className="relative mx-auto mt-6 max-w-xl">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search help topics (e.g. MoMo, delivery, broker)..."
                            aria-label="Search help topics"
                            className="w-full rounded-lg border border-gray-300 bg-white py-3 pr-4 pl-10 text-sm shadow-lg focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                        />
                    </div>
                </div>
            </section>

            <section className="py-10 sm:py-12">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {quickLinks.map((item) => {
                            const Icon = item.icon;
                            const brokerShortcut = item.href === '/suppliers';
                            return (
                                <Link
                                    key={item.href}
                                    href={
                                        brokerShortcut
                                            ? brokerLink.href
                                            : item.href
                                    }
                                    className="rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md"
                                >
                                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <h2 className="text-sm font-bold text-gray-900">
                                        {brokerShortcut
                                            ? brokerLink.label
                                            : item.title}
                                    </h2>
                                    <p className="mt-1 text-xs leading-relaxed text-gray-600">
                                        {brokerShortcut && canBroker
                                            ? 'Manage your listings, orders, and earnings.'
                                            : item.description}
                                    </p>
                                </Link>
                            );
                        })}
                    </div>

                    <div className="mx-auto max-w-4xl">
                        <h2 className="mb-6 text-xl font-bold text-gray-900 sm:text-2xl">
                            Frequently Asked Questions
                        </h2>
                        {filteredFaqs.length > 0 ? (
                            <div className="space-y-4">
                                {filteredFaqs.map((faq) => (
                                    <div
                                        key={faq.question}
                                        className="rounded-xl border border-gray-200 bg-white p-5"
                                    >
                                        <span className="text-xs font-semibold text-primary">
                                            {faq.category}
                                        </span>
                                        <h3 className="mt-1 text-base font-semibold text-gray-900">
                                            {faq.question}
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed text-gray-600">
                                            {faq.answer}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                                <p className="text-sm text-gray-600">
                                    No help articles matched &ldquo;{query}
                                    &rdquo;.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
                                >
                                    Show all topics
                                </button>
                            </div>
                        )}

                        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50 p-6 sm:flex-row sm:items-center">
                            <div className="flex items-start gap-3">
                                <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
                                <div>
                                    <h3 className="font-bold text-gray-900">
                                        Still need help?
                                    </h3>
                                    <p className="text-sm text-gray-600">
                                        Our support team in Kampala responds
                                        within 24 hours.
                                    </p>
                                </div>
                            </div>
                            <a
                                href="mailto:support@shopmate.ug"
                                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                            >
                                <Mail className="h-4 w-4" />
                                support@shopmate.ug
                            </a>
                        </div>
                    </div>
                </div>
            </section>
        </StorefrontPageLayout>
    );
}
