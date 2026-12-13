import { Link } from '@inertiajs/react';
import {
    CircleHelp,
    Lock,
    Mail,
    Palette,
    UserRound,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { searchable } from '@/components/broker/catalogue';
import { Panel, SearchField } from '@/components/broker/ui';
import RequestsWorkspace from '@/components/marketplace/requests-workspace';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/components/workspace/ui';
import { support } from '@/data/footer-content';
import { EmptyState, label } from '@/lib/shop';
import type { BrokerApplicationItem, BrokerOrderItem } from '@/types/broker';

export type BuyerRequestItem = {
    id: number;
    title: string;
    category: string | null;
    description: string | null;
    quantity: number | null;
    budgetMin: number | null;
    budgetMax: number | null;
    status: string;
    buyerName: string;
    offersCount: number;
    createdAt: string | null;
};

/** Buyer requests for a broker: those that fit what they resell, their offers and request-only products. */
export function BuyerRequests() {
    return (
        <div className="space-y-4">
            <header>
                <h2 className="text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-bold">
                    Buyer requests
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    Customers asking for products they cannot find. Open a
                    request to see the details and send an offer.
                </p>
            </header>
            <RequestsWorkspace supplier={false} base="/broker/requests" />
        </div>
    );
}

export function Notifications({
    orders,
    applications,
    onOrder,
    onSuppliers,
}: {
    orders: BrokerOrderItem[];
    applications: BrokerApplicationItem[];
    onOrder: (id: number) => void;
    onSuppliers: () => void;
}) {
    return (
        <div className="space-y-4">
            <Panel title="Recent activity">
                <p className="mb-3 text-sm text-slate-600">
                    Updates based on your current orders and partnerships. An
                    unread count is not available.
                </p>
                {orders.length || applications.length ? (
                    <ul className="divide-y divide-line">
                        {orders.slice(0, 5).map((order) => (
                            <li
                                key={order.id}
                                className="flex flex-wrap justify-between gap-2 py-3"
                            >
                                <span>
                                    <strong>
                                        {order.orderNumber} ·{' '}
                                        {order.productName}
                                    </strong>
                                    <span className="block text-sm text-slate-600">
                                        {label(order.status)} · Placed{' '}
                                        {formatDate(order.createdAt)}
                                    </span>
                                </span>
                                <Button
                                    variant="outline"
                                    className="min-h-11"
                                    onClick={() => onOrder(order.id)}
                                >
                                    View order
                                </Button>
                            </li>
                        ))}
                        {applications.slice(0, 5).map((item) => (
                            <li
                                key={`supplier-${item.id}`}
                                className="flex flex-wrap justify-between gap-2 py-3"
                            >
                                <span>
                                    <strong>{item.businessName}</strong>
                                    <span className="block text-sm text-slate-600">
                                        {label(item.status)} · Applied{' '}
                                        {formatDate(item.createdAt)}
                                    </span>
                                </span>
                                <Button
                                    variant="outline"
                                    className="min-h-11"
                                    onClick={onSuppliers}
                                >
                                    My suppliers
                                </Button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState title="No order or partnership activity yet" />
                )}
            </Panel>
        </div>
    );
}

export function SettingsOverview() {
    return (
        <div className="space-y-4">
            <Panel title="Account settings">
                <div className="grid gap-3 sm:grid-cols-3">
                    {[
                        {
                            href: '/settings/profile',
                            label: 'Profile and email',
                            icon: UserRound,
                        },
                        {
                            href: '/settings/security',
                            label: 'Password and security',
                            icon: Lock,
                        },
                        {
                            href: '/settings/appearance',
                            label: 'Appearance',
                            icon: Palette,
                        },
                    ].map((item) => (
                        <Button
                            key={item.href}
                            asChild
                            variant="outline"
                            className="min-h-11"
                        >
                            <Link href={item.href}>
                                <item.icon className="size-4" />
                                {item.label}
                            </Link>
                        </Button>
                    ))}
                </div>
            </Panel>
            <div className="grid gap-4 md:grid-cols-2">
                <Panel title="Payment destination">
                    <p className="flex gap-2 text-sm text-slate-600">
                        <Wallet className="size-4 shrink-0" /> Payment
                        destination settings will be available once payouts are
                        supported.
                    </p>
                </Panel>
                <Panel title="Privacy">
                    <p className="text-sm text-slate-600">
                        Brokers see the information needed to help with orders.
                        Precise delivery locations are handled by the
                        responsible supplier.
                    </p>
                </Panel>
            </div>
        </div>
    );
}

const guides = [
    {
        title: 'What does a broker do?',
        steps: [
            'Find a supplier and get their permission to sell.',
            'List their products at a price they allow. You keep the difference before deductions.',
            'The supplier manages stock and delivers their orders.',
        ],
    },
    {
        title: 'How do I find and apply to a supplier?',
        steps: [
            'Open Find Suppliers and choose a business.',
            'Read their terms, explain how you will reach customers, and submit a partnership request.',
            'Wait for approval, then open Find Products to choose eligible items.',
        ],
    },
    {
        title: 'How do I set a price and see earnings?',
        steps: [
            'Choose an approved product and tap Sell this product.',
            'Enter your selling price within the supplier’s limit. Your gross earnings are your selling price minus the supplier’s price.',
            'Review the listing and add it to your shop. Estimates may change and are before deductions.',
        ],
    },
    {
        title: 'How do I share and grow my shop?',
        steps: [
            'Open Share and Promote and choose an active product.',
            'Copy the product link or share it on WhatsApp. You can also save a promotional image.',
            'Use clear photos and accurate prices. Answer questions promptly and make it easy for buyers to return.',
        ],
    },
    {
        title: 'Who fulfils orders?',
        steps: [
            'Open Orders to see who received payment and which supplier is responsible.',
            'The supplier prepares and delivers supplier-sourced orders.',
            'For your own stock, use the Seller workspace if your account has access.',
        ],
    },
    {
        title: 'When can I withdraw my earnings?',
        steps: [
            'Open My Earnings to distinguish unpaid estimates from gross earnings on paid orders.',
            'A delivered order does not guarantee money is available to withdraw.',
            'Withdrawals are paused while the platform sets up balances and payout rules.',
        ],
    },
    {
        title: 'How do I help customers or report a problem?',
        steps: [
            'Check the order status and note its reference number.',
            'Tell the customer who is fulfilling the order and avoid promising a date you cannot verify.',
            'Use Contact support from the order for delays, returns, complaints or refunds.',
        ],
    },
];

export function BrokerHelp() {
    const [query, setQuery] = useState('');
    return (
        <div className="space-y-4">
            <Panel
                title="Learn the basics"
                action={
                    <CircleHelp
                        aria-hidden="true"
                        className="size-5 text-sky-800"
                    />
                }
            >
                <SearchField
                    label="Search broker guides"
                    value={query}
                    onChange={setQuery}
                />
                <div className="mt-4 space-y-2">
                    {guides
                        .filter((guide) =>
                            searchable(query, guide.title, ...guide.steps),
                        )
                        .map((guide) => (
                            <details
                                key={guide.title}
                                className="rounded-xl border border-line p-3"
                            >
                                <summary className="min-h-10 cursor-pointer font-semibold">
                                    {guide.title}
                                </summary>
                                <ol className="list-decimal space-y-2 py-2 pl-5 text-sm text-slate-700">
                                    {guide.steps.map((step) => (
                                        <li key={step}>{step}</li>
                                    ))}
                                </ol>
                            </details>
                        ))}
                </div>
            </Panel>
            <Panel title="Contact support">
                <p className="mb-3 text-sm text-slate-600">
                    Tell us what you’re trying to do. If it’s about a sale,
                    include the order number.
                </p>
                <Button asChild className="min-h-11">
                    <a href={support('Broker Centre help')}>
                        <Mail className="size-4" /> Contact Support
                    </a>
                </Button>
            </Panel>
        </div>
    );
}
