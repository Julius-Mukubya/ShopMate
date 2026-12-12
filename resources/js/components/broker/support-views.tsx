import { Link } from '@inertiajs/react';
import {
    Bell,
    Building2,
    CircleHelp,
    Languages,
    Lock,
    Mail,
    Palette,
    Settings,
    Star,
    UserRound,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { searchable } from '@/components/broker/catalogue';
import {
    exampleBusinesses,
    exampleRequests,
    exampleShop,
    exampleThreads,
} from '@/components/broker/demo';
import {
    brokerCard,
    DemoNotice,
    fieldClass,
    PageLink,
    Panel,
    SearchField,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, formatDate } from '@/components/workspace/ui';
import { support } from '@/data/footer-content';
import { formatBrokerMoney as money, parseDecimal } from '@/lib/broker';
import { EmptyState, label } from '@/lib/shop';
import type { BrokerApplicationItem, BrokerOrderItem } from '@/types/broker';

export function BuyerRequests() {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [selected, setSelected] = useState<
        (typeof exampleRequests)[number] | null
    >(null);
    const [offer, setOffer] = useState('');
    const price = parseDecimal(offer);
    return (
        <div className="space-y-4">
            <Panel title="Find customers looking for products">
                <p className="mb-3 text-sm text-slate-600">
                    Browse real requests and send an offer through the
                    marketplace. Check that the supplier has approved you and
                    can fulfil the order before offering their product.
                </p>
                <PageLink href="/requests?workspace=broker">
                    Browse live buyer requests
                </PageLink>
            </Panel>
            <DemoNotice>
                Practise reviewing a request and estimating earnings. This
                activity does not send offers to buyers.
            </DemoNotice>
            <Panel title="Practise responding to a request">
                <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_12rem]">
                    <SearchField
                        label="Search sample requests"
                        value={query}
                        onChange={setQuery}
                    />
                    <select
                        aria-label="Request category"
                        className={fieldClass}
                        value={category}
                        onChange={(event) => setCategory(event.target.value)}
                    >
                        <option value="">All categories</option>
                        {[
                            ...new Set(
                                exampleRequests.map(
                                    (request) => request.category,
                                ),
                            ),
                        ].map((value) => (
                            <option key={value}>{value}</option>
                        ))}
                    </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    {exampleRequests
                        .filter(
                            (request) =>
                                (!category || request.category === category) &&
                                searchable(
                                    query,
                                    request.name,
                                    request.location,
                                    request.note,
                                ),
                        )
                        .map((request) => (
                            <article className={brokerCard} key={request.id}>
                                <h3 className="font-bold">{request.name}</h3>
                                <p className="mt-1 text-sm text-slate-600">
                                    {request.location} · {request.posted} ·
                                    Closes {request.expires.toLowerCase()}
                                </p>
                                <p className="mt-2 text-sm">
                                    Quantity {request.quantity} · Budget{' '}
                                    {money(request.budget)} per item
                                </p>
                                <Button
                                    className="mt-3 min-h-11"
                                    variant="outline"
                                    onClick={() => {
                                        setSelected(request);
                                        setOffer(
                                            request.id === 'DEMO-BR-31'
                                                ? String(exampleShop.buyerPrice)
                                                : '',
                                        );
                                    }}
                                >
                                    Review sample request
                                </Button>
                            </article>
                        ))}
                </div>
                {selected && (
                    <div className="mt-4 space-y-3 rounded-xl bg-sky-50 p-4">
                        <h3 className="font-bold">
                            Prepare a sample offer for {selected.name}
                        </h3>
                        <p className="text-sm">{selected.note}</p>
                        {selected.id === 'DEMO-BR-31' ? (
                            <>
                                <p className="text-sm">
                                    Example approved supplier:{' '}
                                    {exampleShop.supplier}. Supplier price{' '}
                                    {money(exampleShop.supplierPrice)}.
                                </p>
                                <label className="block space-y-1 text-sm font-medium">
                                    <span>Sample price per item (UGX)</span>
                                    <Input
                                        type="number"
                                        min={exampleShop.supplierPrice}
                                        inputMode="decimal"
                                        value={offer}
                                        onChange={(event) =>
                                            setOffer(event.target.value)
                                        }
                                        className="min-h-11"
                                    />
                                </label>
                                <p className="text-sm font-semibold">
                                    Estimated gross per item:{' '}
                                    {money(
                                        price !== null &&
                                            price >= exampleShop.supplierPrice
                                            ? price - exampleShop.supplierPrice
                                            : null,
                                    )}
                                </p>
                            </>
                        ) : (
                            <p className="text-sm">
                                No suitable product from an approved supplier is
                                shown in this example. Check availability before
                                preparing an offer.
                            </p>
                        )}
                    </div>
                )}
            </Panel>
            <Panel title="My offers">
                <p className="text-sm text-slate-600">
                    Offer responses are shown on the individual live request. A
                    combined history of your offers is not available here yet.
                </p>
            </Panel>
        </div>
    );
}

export function ManagedBusinesses() {
    const [selected, setSelected] =
        useState<(typeof exampleBusinesses)[number]['id']>('home');
    const [guide, setGuide] = useState<'new' | 'existing' | null>(null);
    const business =
        exampleBusinesses.find((item) => item.id === selected) ??
        exampleBusinesses[0];

    return (
        <div className="space-y-4">
            <DemoNotice>
                These businesses show how owner-granted access could work. No
                management permission is connected to your account here.
            </DemoNotice>
            <Panel title="Switch business">
                <label className="block max-w-sm space-y-1 text-sm font-medium">
                    <span>Business in this preview</span>
                    <select
                        value={selected}
                        className={fieldClass}
                        onChange={(event) =>
                            setSelected(event.target.value as typeof selected)
                        }
                    >
                        {exampleBusinesses.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </label>
                <div className="mt-4 flex items-start gap-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-900">
                        <Building2 aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                        <p className="font-bold">{business.name}</p>
                        <p className="text-sm text-slate-600">
                            {business.category} · {business.location}
                        </p>
                        <p className="text-sm">Owner: {business.owner}</p>
                        <Badge
                            tone={
                                business.permissions.length ? 'blue' : 'amber'
                            }
                        >
                            {business.status}
                        </Badge>
                    </div>
                </div>
                <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
                    {business.permissions.length ? (
                        business.permissions.map((permission) => (
                            <li key={permission}>{permission}</li>
                        ))
                    ) : (
                        <li>No activities granted in this example.</li>
                    )}
                </ul>
                <p className="mt-3 text-sm text-slate-600">
                    Owners keep control of their business, private settings and
                    payouts. An owner-approved account connection is required
                    before opening management tools.
                </p>
            </Panel>
            <Panel title="Help a business owner">
                <div className="flex flex-wrap gap-2">
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setGuide('new')}
                    >
                        Help open a shop
                    </Button>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setGuide('existing')}
                    >
                        Request management access
                    </Button>
                </div>
                {guide && (
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                        <li>
                            {guide === 'new'
                                ? 'The owner opens a shop using their own account.'
                                : 'Ask the shop owner what they need you to help with.'}
                        </li>
                        <li>
                            Agree which activities the owner wants you to
                            manage.
                        </li>
                        <li>
                            The owner confirms access. Until then, you cannot
                            change their shop, orders or stock.
                        </li>
                    </ol>
                )}
            </Panel>
        </div>
    );
}

export function Messages() {
    const groups = [
        'All Messages',
        'Customers',
        'Suppliers',
        'Business owners',
        'Aire Support',
    ] as const;
    const [group, setGroup] = useState<(typeof groups)[number]>('All Messages');
    const [selected, setSelected] = useState<
        (typeof exampleThreads)[number]['id'] | null
    >(null);
    const [drafts, setDrafts] = useState<
        Partial<Record<(typeof exampleThreads)[number]['id'], string>>
    >({});
    const thread = exampleThreads.find((item) => item.id === selected);
    return (
        <div className="space-y-4">
            <DemoNotice>
                This inbox contains example conversations. Draft replies stay on
                this screen and are never sent.
            </DemoNotice>
            <div className="flex flex-wrap gap-2">
                {groups.map((item) => (
                    <Button
                        className="min-h-11"
                        aria-pressed={group === item}
                        key={item}
                        variant={group === item ? 'default' : 'outline'}
                        onClick={() => {
                            setGroup(item);
                            setSelected(null);
                        }}
                    >
                        {item}
                    </Button>
                ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Conversations">
                    <ul className="divide-y divide-line">
                        {exampleThreads
                            .filter(
                                (item) =>
                                    group === 'All Messages' ||
                                    group === item.group,
                            )
                            .map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        aria-pressed={item.id === selected}
                                        className="flex min-h-16 w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-sky-50 aria-pressed:bg-sky-50"
                                        onClick={() => setSelected(item.id)}
                                    >
                                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-100 text-sm font-bold text-sky-900">
                                            {item.name.charAt(0)}
                                        </span>
                                        <span className="min-w-0">
                                            <strong className="block">
                                                {item.name}
                                            </strong>
                                            <span className="block truncate text-sm text-slate-600">
                                                {item.message}
                                            </span>
                                            <span className="text-xs text-slate-500">
                                                {item.time}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                    </ul>
                </Panel>
                <Panel title={thread?.name ?? 'Open a conversation'}>
                    {thread ? (
                        <div className="space-y-3">
                            <div className="w-fit max-w-full rounded-2xl bg-sky-50 p-3 text-sm">
                                {thread.message}
                                <p className="mt-1 text-xs text-slate-600">
                                    {thread.time}
                                </p>
                            </div>
                            <label className="space-y-1 text-sm font-medium">
                                <span>Practice reply</span>
                                <textarea
                                    maxLength={500}
                                    className={`${fieldClass} min-h-24 py-2`}
                                    value={drafts[thread.id] ?? ''}
                                    onChange={(event) =>
                                        setDrafts({
                                            ...drafts,
                                            [thread.id]: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            <Button className="min-h-11" disabled>
                                Send unavailable in preview
                            </Button>
                        </div>
                    ) : (
                        <p className="text-sm text-slate-600">
                            Choose a conversation to preview messages.
                        </p>
                    )}
                </Panel>
            </div>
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
            <DemoNotice>
                These examples show the kinds of alerts a connected inbox could
                deliver.
            </DemoNotice>
            <Panel title="Sample alerts">
                <ul className="divide-y divide-line text-sm">
                    <li className="flex gap-2 py-2">
                        <Bell className="mt-0.5 size-4 shrink-0 text-sky-800" />
                        <span>
                            <strong>
                                {exampleShop.supplier} is preparing order{' '}
                                {exampleShop.order}.
                            </strong>
                            <span className="block text-slate-600">
                                Example · 10:20 AM
                            </span>
                        </span>
                    </li>
                    <li className="flex gap-2 py-2">
                        <Bell className="mt-0.5 size-4 shrink-0 text-sky-800" />
                        <span>
                            <strong>
                                A supplier added a product you may want to sell.
                            </strong>
                            <span className="block text-slate-600">
                                Example · Yesterday
                            </span>
                        </span>
                    </li>
                </ul>
            </Panel>
        </div>
    );
}

export function Reviews() {
    const [response, setResponse] = useState('');
    return (
        <div className="space-y-4">
            <DemoNotice>
                These are example reviews for {exampleShop.name}. Live broker
                shop ratings and review replies are not connected.
            </DemoNotice>
            <div className="grid gap-4 md:grid-cols-2">
                <Panel
                    title="Shop feedback"
                    action={<Badge tone="blue">Example</Badge>}
                >
                    <p className="flex gap-2 font-bold">
                        <Star className="size-5 text-amber-600" /> 5 / 5
                    </p>
                    <p className="my-2 text-sm">
                        “Aire made it clear who would deliver, and the shop
                        answered my questions.”
                    </p>
                    <p className="text-xs text-slate-600">
                        Amina N. · {exampleShop.order} · Example review
                    </p>
                    <label className="mt-4 block space-y-1 text-sm">
                        <span>Practise a helpful response</span>
                        <textarea
                            className={`${fieldClass} min-h-24 py-2`}
                            value={response}
                            onChange={(event) =>
                                setResponse(event.target.value)
                            }
                            maxLength={500}
                        />
                    </label>
                </Panel>
                <Panel
                    title="Product and delivery feedback"
                    action={<Badge tone="blue">Example</Badge>}
                >
                    <p className="font-semibold">{exampleShop.product}</p>
                    <p className="mt-2 text-sm">
                        “The pots matched the photos. The supplier called before
                        delivery.”
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                        About the product and supplier fulfilment · Example
                        review
                    </p>
                    <Button asChild className="mt-4 min-h-11" variant="outline">
                        <a href={support('Help with a customer review')}>
                            Ask support about a review
                        </a>
                    </Button>
                </Panel>
            </div>
        </div>
    );
}

export function SettingsOverview({ onShop }: { onShop: () => void }) {
    const [alerts, setAlerts] = useState(true);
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
                <Panel title="Business information">
                    <p className="mb-3 text-sm text-slate-600">
                        Shop branding and public contact details belong with
                        your shop.
                    </p>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={onShop}
                    >
                        <Settings className="size-4" /> My Shop
                    </Button>
                </Panel>
                <Panel title="Payment destination">
                    <p className="flex gap-2 text-sm text-slate-600">
                        <Wallet className="size-4 shrink-0" /> Payment
                        destination settings will be available once payouts are
                        supported.
                    </p>
                </Panel>
                <Panel title="Notifications and language">
                    <p className="mb-2 text-sm text-slate-600">
                        Notification preferences are a preview and do not change
                        what you receive.
                    </p>
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={alerts}
                            onChange={(event) =>
                                setAlerts(event.target.checked)
                            }
                        />{' '}
                        Notify me about new orders
                    </label>
                    <p className="mt-2 flex gap-2 text-sm">
                        <Languages className="size-4 shrink-0" /> English ·
                        Luganda planned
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
