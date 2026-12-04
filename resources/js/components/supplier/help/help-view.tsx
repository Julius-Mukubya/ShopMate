import { Link } from '@inertiajs/react';
import {
    BookOpen,
    ChevronDown,
    LifeBuoy,
    Mail,
    MessageCircle,
} from 'lucide-react';
import { Panel } from '@/components/supplier/kit';

const faqs: [string, string][] = [
    [
        'How do I add a product?',
        'Open Products, choose Add product, and fill in the sections. New products are checked by our team before shoppers can see them.',
    ],
    [
        'When do I get paid?',
        'Your earnings are released two days after a customer receives an order. Payouts then go out every Friday to the account you set up.',
    ],
    [
        'What is the platform charge?',
        'A small percentage of your price for the goods. You always see it on each order, next to what you receive.',
    ],
    [
        'How do brokers work?',
        'Brokers promote your products to their own customers and add their own markup. You are always paid your price, whoever sells it.',
    ],
    [
        'What if an item is out of stock after an order?',
        'Mark the order as needing attention, restock, then continue. If you cannot supply it, cancel and the customer is refunded.',
    ],
    [
        'Why can I not see some figures?',
        'Some pages show sample data while we connect them. Sample data is always labelled.',
    ],
];

export default function HelpView() {
    return (
        <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
                {[
                    [
                        BookOpen,
                        'Seller guide',
                        'Learn the basics step by step',
                        '/help',
                    ],
                    [
                        MessageCircle,
                        'Ask support',
                        'Chat with the ShopMate team',
                        '/help',
                    ],
                    [
                        Mail,
                        'Email us',
                        'support@shopmate.ug',
                        'mailto:support@shopmate.ug',
                    ],
                ].map(([Icon, title, text, href]) => {
                    const I = Icon as typeof LifeBuoy;
                    const className =
                        'flex min-h-20 items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:shadow-md';
                    const body = (
                        <>
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
                                <I aria-hidden="true" className="h-5 w-5" />
                            </span>
                            <span>
                                <span className="block font-semibold">
                                    {title as string}
                                </span>
                                <span className="text-sm text-muted-ink">
                                    {text as string}
                                </span>
                            </span>
                        </>
                    );

                    return (href as string).startsWith('mailto') ? (
                        <a
                            key={title as string}
                            href={href as string}
                            className={className}
                        >
                            {body}
                        </a>
                    ) : (
                        <Link
                            key={title as string}
                            href={href as string}
                            className={className}
                        >
                            {body}
                        </Link>
                    );
                })}
            </div>
            <Panel title="Common questions" flush>
                <ul className="divide-y divide-line">
                    {faqs.map(([question, answer]) => (
                        <li key={question}>
                            <details className="group">
                                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold sm:px-5">
                                    {question}
                                    <ChevronDown
                                        aria-hidden="true"
                                        className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                                    />
                                </summary>
                                <p className="px-4 pb-4 text-sm text-muted-ink sm:px-5">
                                    {answer}
                                </p>
                            </details>
                        </li>
                    ))}
                </ul>
            </Panel>
        </div>
    );
}
