import { ExternalLink, Lock, MapPin, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    Allocation,
    Block,
    CardLine,
    count,
    DataTable,
    day,
    Facts,
    Figure,
    Grid,
    LiveTag,
    money,
    NotYet,
    PageIntro,
    Pill,
    RecordHeader,
    Ref,
    SampleNotice,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import {
    orderTitle,
    ProductThumb,
} from '@/components/admin-centre/modules/shared';
import { OrdersSection } from '@/components/admin/live';
import {
    categoryNames,
    nameOfBroker,
    nameOfShop,
    nameOfSupplier,
    nameOfUser,
    productById,
    SAMPLE_HOLDING_DAYS,
    SAMPLE_PLATFORM_RATE,
} from '@/data/admin/base';
import {
    buyerRequests,
    deliveries,
    deliveryById,
    disputeById,
    disputes,
    nameOfAdmin,
    orderById,
    refunds,
    requestById,
    returns,
    sampleOrders,
    settlements,
    transactions,
} from '@/data/admin/commerce';
import type {
    BuyerRequest,
    Delivery,
    Dispute,
    SampleOrder,
    TimelineEvent,
} from '@/data/admin/commerce';

const hours = (iso: string, plus: number) =>
    new Date(new Date(iso).getTime() + plus * 3_600_000)
        .toISOString()
        .slice(0, 19);

/* ---------------------------------------------------------------- orders */

const orderGroups: {
    id: string;
    label: string;
    test: (row: SampleOrder) => boolean;
}[] = [
    { id: 'new', label: 'New', test: (row) => row.status === 'new' },
    {
        id: 'unpaid',
        label: 'Unpaid',
        test: (row) => row.payment === 'unpaid' && row.status !== 'cancelled',
    },
    { id: 'paid', label: 'Paid', test: (row) => row.payment === 'paid' },
    {
        id: 'processing',
        label: 'Processing',
        test: (row) => row.status === 'processing',
    },
    {
        id: 'awaiting_dispatch',
        label: 'Awaiting dispatch',
        test: (row) => row.status === 'awaiting_dispatch',
    },
    {
        id: 'in_transit',
        label: 'In transit',
        test: (row) => row.status === 'in_transit',
    },
    {
        id: 'delivered',
        label: 'Delivered',
        test: (row) => row.status === 'delivered',
    },
    {
        id: 'cancelled',
        label: 'Cancelled',
        test: (row) => row.status === 'cancelled',
    },
    {
        id: 'returned',
        label: 'Returned',
        test: (row) => row.status === 'returned',
    },
    {
        id: 'disputed',
        label: 'Disputed',
        test: (row) => row.status === 'disputed',
    },
    {
        id: 'attention',
        label: 'Needs attention',
        test: (row) =>
            row.overdue ||
            row.status === 'disputed' ||
            row.payment === 'failed' ||
            row.notes.length > 0,
    },
];

export function Orders({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'live' | 'all'>(record ? 'all' : 'live');
    const order = record ? orderById(record) : undefined;

    if (order) {
        return <OrderDetail order={order} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Orders"
                description="Payment, order, delivery and settlement status are tracked separately."
                tag="mixed"
            />
            <Tabs
                label="Orders"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'live',
                        label: 'Real orders',
                        count: live.recentOrders.length,
                    },
                    { id: 'all', label: 'Order centre (sample)' },
                ]}
            />
            {tab === 'live' ? (
                <div className="space-y-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                        <LiveTag /> The latest real orders. Full order records
                        and interventions are shown in the sample order centre.
                    </p>
                    <OrdersSection orders={live.recentOrders} />
                </div>
            ) : (
                <>
                    <SampleNotice />
                    <Grid className="grid-cols-2 md:grid-cols-4 xl:grid-cols-6">
                        <Figure
                            label="Total orders"
                            value={count(sampleOrders.length)}
                        />
                        {orderGroups.map((group) => {
                            const value = sampleOrders.filter(
                                group.test,
                            ).length;

                            return (
                                <Figure
                                    key={group.id}
                                    label={group.label}
                                    value={count(value)}
                                    tone={
                                        group.id === 'attention' && value > 0
                                            ? 'warn'
                                            : 'default'
                                    }
                                />
                            );
                        })}
                    </Grid>
                    <DataTable
                        rows={sampleOrders}
                        rowKey={(row) => row.id}
                        onOpen={(row) => go('orders', row.id)}
                        search={(row) =>
                            `${row.id} ${nameOfUser(row.customerId)} ${nameOfShop(row.shopId)} ${nameOfSupplier(row.supplierId)} ${orderTitle(row)}`
                        }
                        searchLabel="Order, customer, shop or product"
                        exportName="orders-sample"
                        bulk={[
                            { label: 'Assign to me' },
                            { label: 'Export selected' },
                        ]}
                        filters={[
                            {
                                id: 'group',
                                label: 'Show',
                                options: orderGroups.map((group) => ({
                                    value: group.id,
                                    label: group.label,
                                })),
                                test: (row, value) =>
                                    orderGroups
                                        .find((group) => group.id === value)!
                                        .test(row),
                            },
                            {
                                id: 'channel',
                                label: 'Channel',
                                options: [
                                    {
                                        value: 'direct',
                                        label: 'Direct from supplier',
                                    },
                                    {
                                        value: 'broker',
                                        label: 'Through a broker',
                                    },
                                ],
                                test: (row, value) => row.channel === value,
                            },
                            {
                                id: 'payment',
                                label: 'Payment',
                                options: [
                                    'unpaid',
                                    'paid',
                                    'failed',
                                    'refunded',
                                    'partially_refunded',
                                ].map((value) => ({
                                    value,
                                    label: value.replace('_', ' '),
                                })),
                                test: (row, value) => row.payment === value,
                            },
                            {
                                id: 'delivery',
                                label: 'Delivery',
                                options: [
                                    'not_started',
                                    'awaiting_dispatch',
                                    'assigned',
                                    'in_transit',
                                    'delivered',
                                    'failed',
                                    'returned',
                                ].map((value) => ({
                                    value,
                                    label: value.replaceAll('_', ' '),
                                })),
                                test: (row, value) => row.delivery === value,
                            },
                        ]}
                        columns={[
                            {
                                id: 'id',
                                header: 'Order',
                                cell: (row) => (
                                    <span className="font-medium whitespace-nowrap">
                                        {row.id}
                                    </span>
                                ),
                                sort: (row) => row.id,
                                csv: (row) => row.id,
                            },
                            {
                                id: 'customer',
                                header: 'Customer',
                                cell: (row) => nameOfUser(row.customerId),
                                sort: (row) => nameOfUser(row.customerId),
                                csv: (row) => nameOfUser(row.customerId),
                            },
                            {
                                id: 'shop',
                                header: 'Selling shop',
                                cell: (row) => nameOfShop(row.shopId),
                                csv: (row) => nameOfShop(row.shopId),
                            },
                            {
                                id: 'supplier',
                                header: 'Supplier',
                                cell: (row) => nameOfSupplier(row.supplierId),
                                csv: (row) => nameOfSupplier(row.supplierId),
                                wide: true,
                            },
                            {
                                id: 'channel',
                                header: 'Channel',
                                cell: (row) =>
                                    row.channel === 'broker' ? (
                                        <Pill tone="blue">Broker</Pill>
                                    ) : (
                                        <Pill tone="grey">Direct</Pill>
                                    ),
                                csv: (row) => row.channel,
                                wide: true,
                            },
                            {
                                id: 'total',
                                header: 'Amount',
                                cell: (row) => (
                                    <span className="font-semibold whitespace-nowrap">
                                        {money(row.total)}
                                    </span>
                                ),
                                sort: (row) => row.total,
                                csv: (row) => row.total,
                            },
                            {
                                id: 'payment',
                                header: 'Payment',
                                cell: (row) => <Status value={row.payment} />,
                                csv: (row) => row.payment,
                            },
                            {
                                id: 'status',
                                header: 'Order',
                                cell: (row) => <Status value={row.status} />,
                                csv: (row) => row.status,
                            },
                            {
                                id: 'delivery',
                                header: 'Delivery',
                                cell: (row) => (
                                    <Status
                                        value={
                                            row.overdue
                                                ? 'failed'
                                                : row.delivery
                                        }
                                        label={
                                            row.overdue ? 'Overdue' : undefined
                                        }
                                    />
                                ),
                                csv: (row) => row.delivery,
                                wide: true,
                            },
                            {
                                id: 'settlement',
                                header: 'Settlement',
                                cell: (row) => (
                                    <Status value={row.settlement} />
                                ),
                                csv: (row) => row.settlement,
                                wide: true,
                            },
                            {
                                id: 'date',
                                header: 'Date',
                                cell: (row) => (
                                    <span className="whitespace-nowrap text-muted-ink">
                                        {day(row.placed)}
                                    </span>
                                ),
                                sort: (row) => row.placed,
                                csv: (row) => row.placed,
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                title={`${row.id} · ${nameOfUser(row.customerId)}`}
                                meta={`${orderTitle(row)} · ${nameOfShop(row.shopId)} · ${day(row.placed)}`}
                                right={money(row.total)}
                                badges={
                                    <>
                                        <Status value={row.status} />
                                        <Status value={row.payment} />
                                        {row.overdue && (
                                            <Pill tone="red">Overdue</Pill>
                                        )}
                                    </>
                                }
                            />
                        )}
                        initialSort={{ id: 'date', dir: 'desc' }}
                    />
                </>
            )}
        </div>
    );
}

export function orderTimeline(order: SampleOrder): TimelineEvent[] {
    const customer = nameOfUser(order.customerId);
    const supplier = nameOfSupplier(order.supplierId);
    const events: TimelineEvent[] = [
        { at: order.placed, text: 'Order placed', by: customer, to: 'New' },
    ];

    if (order.payment === 'failed') {
        events.push({
            at: hours(order.placed, 0.1),
            text: 'Payment failed',
            by: order.method,
            from: 'Unpaid',
            to: 'Failed',
            note: 'Insufficient balance',
        });
    } else if (order.payment !== 'unpaid') {
        events.push({
            at: hours(order.placed, 0.1),
            text: 'Payment received',
            by: order.method,
            from: 'Unpaid',
            to: 'Paid',
        });
        events.push({
            at: hours(order.placed, 1),
            text: 'Order accepted',
            by: supplier,
            from: 'New',
            to: 'Processing',
        });
    }
    if (
        [
            'awaiting_dispatch',
            'in_transit',
            'delivered',
            'disputed',
            'returned',
        ].includes(order.status)
    ) {
        events.push({
            at: hours(order.placed, 8),
            text: 'Packed and ready to send',
            by: supplier,
            to: 'Awaiting dispatch',
        });
    }
    if (
        ['in_transit', 'delivered', 'disputed', 'returned'].includes(
            order.status,
        )
    ) {
        events.push({
            at: hours(order.placed, 20),
            text: 'Handed to the courier',
            by: supplier,
            to: 'In transit',
        });
    }
    if (order.deliveredAt) {
        events.push({
            at: order.deliveredAt,
            text: 'Delivered; customer gave the delivery code',
            by: customer,
            to: 'Delivered',
        });
    }
    if (order.overdue) {
        events.push({
            at: hours(order.placed, 120),
            text: 'Expected delivery date passed',
            by: 'System',
            note: 'Supplier reminded automatically.',
        });
    }
    if (order.status === 'disputed') {
        events.push({
            at: hours(order.placed, 96),
            text: 'Customer opened a dispute',
            by: customer,
            to: 'Disputed',
        });
    }
    if (order.status === 'cancelled') {
        events.push({
            at: hours(order.placed, 26),
            text:
                order.payment === 'unpaid'
                    ? 'Cancelled: payment not received in time'
                    : 'Cancelled by the supplier',
            by: order.payment === 'unpaid' ? 'System' : supplier,
            to: 'Cancelled',
        });
    }
    if (order.refunded > 0) {
        events.push({
            at: hours(order.deliveredAt ?? order.placed, 72),
            text: `Refunded ${money(order.refunded)}`,
            by: 'Hellen Achieng',
            to: order.payment === 'refunded' ? 'Refunded' : 'Part refunded',
        });
    }
    if (order.settlement === 'available' || order.settlement === 'paid_out') {
        events.push({
            at: hours(
                order.deliveredAt ?? order.placed,
                SAMPLE_HOLDING_DAYS * 24,
            ),
            text: 'Seller money became available',
            by: 'System',
            to: order.settlement === 'paid_out' ? 'Paid out' : 'Available',
        });
    }

    return events.sort((a, b) => a.at.localeCompare(b.at));
}

type OrderTab =
    | 'summary'
    | 'money'
    | 'delivery'
    | 'timeline'
    | 'cases'
    | 'notes';

function OrderDetail({ order }: { order: SampleOrder }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<OrderTab>('summary');
    const delivery = deliveries.find((row) => row.orderId === order.id);
    const orderTxns = transactions.filter((row) => row.orderId === order.id);
    const orderSettlements = settlements.filter(
        (row) => row.orderId === order.id,
    );
    const orderRefunds = refunds.filter((row) => row.orderId === order.id);
    const orderDisputes = disputes.filter((row) => row.orderId === order.id);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('orders', null)}
                backLabel="All orders"
                title={orderTitle(order)}
                reference={order.id}
                subtitle={`Placed ${when(order.placed)}`}
                statuses={
                    <>
                        <Pill tone="grey">
                            Order: {order.status.replaceAll('_', ' ')}
                        </Pill>
                        <Status
                            value={order.payment}
                            label={`Payment: ${order.payment.replaceAll('_', ' ')}`}
                        />
                        <Status
                            value={order.overdue ? 'failed' : order.delivery}
                            label={`Delivery: ${order.overdue ? 'overdue' : order.delivery.replaceAll('_', ' ')}`}
                        />
                        <Status
                            value={order.settlement}
                            label={`Settlement: ${order.settlement.replaceAll('_', ' ')}`}
                        />
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label="Contact parties"
                            description="Sends a message to the customer, the selling shop and the supplier."
                        />
                        <ActionButton
                            label="Put on hold"
                            description="Stops delivery and settlement until the hold is lifted."
                        />
                        {!['cancelled', 'returned'].includes(order.status) &&
                            order.payment !== 'refunded' && (
                                <ActionButton
                                    label="Cancel and refund"
                                    variant="danger"
                                    danger
                                    description="Cancels the order and starts a refund for what the customer paid. A payment can only be marked received by the provider, and delivery only by the customer’s code."
                                />
                            )}
                        <ActionButton
                            label="Escalate"
                            description="Moves the order to a senior operations officer."
                        />
                    </>
                }
            />
            {order.notes.map((note) => (
                <p
                    key={note}
                    className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    {note}
                </p>
            ))}
            <Tabs
                label="Order record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'summary', label: 'Summary' },
                    { id: 'money', label: 'Payment and money' },
                    { id: 'delivery', label: 'Delivery' },
                    { id: 'timeline', label: 'Timeline' },
                    {
                        id: 'cases',
                        label: 'Disputes and refunds',
                        count: orderDisputes.length + orderRefunds.length,
                    },
                    { id: 'notes', label: 'Notes and documents' },
                ]}
            />
            {tab === 'summary' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Who is involved">
                        <Facts
                            columns="sm:grid-cols-2"
                            items={[
                                [
                                    'Customer',
                                    <Ref
                                        key="c"
                                        to="users"
                                        id={order.customerId}
                                    >
                                        {nameOfUser(order.customerId)}
                                    </Ref>,
                                ],
                                [
                                    'Sold by (shop)',
                                    <Ref key="s" to="shops" id={order.shopId}>
                                        {nameOfShop(order.shopId)}
                                    </Ref>,
                                ],
                                [
                                    'Inventory owner',
                                    <Ref
                                        key="o"
                                        to="suppliers"
                                        id={order.supplierId}
                                    >
                                        {nameOfSupplier(order.supplierId)}
                                    </Ref>,
                                ],
                                [
                                    'Broker',
                                    order.brokerId ? (
                                        <Ref
                                            key="b"
                                            to="brokers"
                                            id={order.brokerId}
                                        >
                                            {nameOfBroker(order.brokerId)}
                                        </Ref>
                                    ) : (
                                        'None: direct sale'
                                    ),
                                ],
                                [
                                    'Fulfilled by',
                                    `${nameOfSupplier(order.supplierId)} (arranges delivery)`,
                                ],
                                ['Delivery to', order.town],
                            ]}
                        />
                    </Block>
                    <Block title="Items">
                        <ul className="divide-y divide-line">
                            {order.items.map((item) => {
                                const product = productById(item.productId)!;

                                return (
                                    <li
                                        key={item.productId}
                                        className="flex gap-3 py-2"
                                    >
                                        <ProductThumb
                                            product={product}
                                            size="h-14 w-14"
                                        />
                                        <div className="min-w-0 flex-1 text-sm">
                                            <Ref to="products" id={product.id}>
                                                {product.name}
                                            </Ref>
                                            <p className="text-xs text-muted-ink">
                                                {item.variant
                                                    ? `${item.variant} · `
                                                    : ''}
                                                Qty {item.qty} ·{' '}
                                                {
                                                    categoryNames[
                                                        product.category
                                                    ]
                                                }
                                            </p>
                                        </div>
                                        <p className="text-right text-sm">
                                            <span className="block font-semibold">
                                                {money(
                                                    (item.unitPrice +
                                                        item.unitMarkup) *
                                                        item.qty,
                                                )}
                                            </span>
                                            <span className="text-xs text-muted-ink">
                                                {money(
                                                    item.unitPrice +
                                                        item.unitMarkup,
                                                )}{' '}
                                                each
                                            </span>
                                        </p>
                                    </li>
                                );
                            })}
                        </ul>
                    </Block>
                </div>
            )}
            {tab === 'money' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="What the customer paid">
                        <Allocation
                            rows={[
                                {
                                    label: 'Goods at the supplier’s price',
                                    amount: order.goods,
                                },
                                ...(order.markup
                                    ? [
                                          {
                                              label: 'Broker markup',
                                              amount: order.markup,
                                          },
                                      ]
                                    : []),
                                ...(order.discount
                                    ? [
                                          {
                                              label: `Discount${order.promoCode ? ` (${order.promoCode})` : ''}`,
                                              note: `Funded by the ${order.discountFundedBy}`,
                                              amount: -order.discount,
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Delivery fee',
                                    amount: order.deliveryFee,
                                },
                                {
                                    label: 'Customer paid',
                                    amount: order.total,
                                    strong: true,
                                },
                            ]}
                        />
                        <p className="mt-2 text-xs text-muted-ink">
                            Paid by {order.method}.
                        </p>
                    </Block>
                    <Block title="Who the money belongs to">
                        <Allocation
                            rows={[
                                {
                                    label: 'Supplier entitlement',
                                    note: `Goods + delivery − platform charge${order.discountFundedBy === 'supplier' ? ' − discount' : ''}`,
                                    amount: order.supplierShare,
                                },
                                ...(order.brokerId
                                    ? [
                                          {
                                              label: 'Broker markup',
                                              note: 'Belongs to the broker, not the supplier',
                                              amount: order.brokerShare,
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Platform charge',
                                    note: `Sample rate ${Math.round(SAMPLE_PLATFORM_RATE * 100)}%, not an approved rate${order.discountFundedBy === 'platform' ? ', less the platform-funded discount' : ''}`,
                                    amount: order.platformShare,
                                },
                                ...(order.refunded
                                    ? [
                                          {
                                              label: 'Refunded to the customer',
                                              amount: -order.refunded,
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Total',
                                    amount: order.total - order.refunded,
                                    strong: true,
                                },
                            ]}
                        />
                    </Block>
                    <Block title="Transactions">
                        {orderTxns.length === 0 ? (
                            <p className="text-sm text-muted-ink">
                                No payment attempt yet.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line text-sm">
                                {orderTxns.map((row) => (
                                    <li
                                        key={row.id}
                                        className="flex flex-wrap items-center gap-2 py-2"
                                    >
                                        <Ref to="transactions" id={row.id} />
                                        <span className="font-mono text-xs">
                                            {row.providerRef}
                                        </span>
                                        <Status value={row.status} />
                                        {row.flag && (
                                            <Pill tone="red">
                                                {row.flag.replace('_', ' ')}
                                            </Pill>
                                        )}
                                        <span className="ml-auto font-semibold">
                                            {money(row.gross)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Block>
                    <Block title="Settlement">
                        {orderSettlements.length === 0 ? (
                            <p className="text-sm text-muted-ink">
                                Nothing to settle until the order is paid.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line text-sm">
                                {orderSettlements.map((row) => (
                                    <li
                                        key={row.id}
                                        className="flex flex-wrap items-center gap-2 py-2"
                                    >
                                        <Ref to="settlements" id={row.id} />
                                        <span>
                                            {row.beneficiary.kind === 'supplier'
                                                ? nameOfSupplier(
                                                      row.beneficiary.id,
                                                  )
                                                : nameOfBroker(
                                                      row.beneficiary.id,
                                                  )}
                                        </span>
                                        <Status value={row.status} />
                                        <span className="ml-auto font-semibold">
                                            {money(row.amount)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Block>
                </div>
            )}
            {tab === 'delivery' &&
                (delivery ? (
                    <DeliveryFacts delivery={delivery} />
                ) : (
                    <NotYet>
                        No delivery yet. It starts once the order is paid and
                        packed.
                    </NotYet>
                ))}
            {tab === 'timeline' && (
                <Block title="From order to settlement">
                    <Timeline events={orderTimeline(order)} />
                </Block>
            )}
            {tab === 'cases' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Disputes">
                        {orderDisputes.length === 0 ? (
                            <p className="text-sm text-muted-ink">None.</p>
                        ) : (
                            orderDisputes.map((row) => (
                                <p
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 text-sm"
                                >
                                    <Ref to="disputes" id={row.id} />{' '}
                                    {row.category} <Status value={row.status} />
                                </p>
                            ))
                        )}
                    </Block>
                    <Block title="Refunds">
                        {orderRefunds.length === 0 ? (
                            <p className="text-sm text-muted-ink">None.</p>
                        ) : (
                            orderRefunds.map((row) => (
                                <p
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 text-sm"
                                >
                                    <Ref to="refunds" id={row.id} />{' '}
                                    {money(row.amount)}{' '}
                                    <Status value={row.status} />
                                </p>
                            ))
                        )}
                    </Block>
                </div>
            )}
            {tab === 'notes' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Communication">
                        <ul className="space-y-2 text-sm">
                            <li className="flex gap-2">
                                <MessageSquare
                                    aria-hidden="true"
                                    className="mt-0.5 h-4 w-4 text-brand"
                                />
                                Order confirmation sent to{' '}
                                {nameOfUser(order.customerId)}
                            </li>
                            <li className="flex gap-2">
                                <MessageSquare
                                    aria-hidden="true"
                                    className="mt-0.5 h-4 w-4 text-brand"
                                />
                                New-order alert sent to{' '}
                                {nameOfSupplier(order.supplierId)}
                            </li>
                        </ul>
                        <p className="mt-3 text-xs text-muted-ink">
                            Sample: no messages are sent from here yet.
                        </p>
                    </Block>
                    <Block title="Documents and internal notes">
                        <ul className="space-y-1 text-sm">
                            <li>Receipt {order.id}.pdf</li>
                            {order.deliveredAt && (
                                <li>Delivery confirmation</li>
                            )}
                        </ul>
                        <div className="mt-3">
                            <ActionButton
                                label="Add internal note"
                                needsReason={false}
                                description="Only administrators see internal notes."
                            />
                        </div>
                    </Block>
                </div>
            )}
        </div>
    );
}

/* ------------------------------------------------------------ deliveries */

function DeliveryFacts({ delivery }: { delivery: Delivery }) {
    const order = orderById(delivery.orderId)!;

    return (
        <div className="grid gap-5 lg:grid-cols-2">
            <Block title="Delivery">
                <Facts
                    columns="sm:grid-cols-2"
                    items={[
                        [
                            'Delivery',
                            <Ref key="d" to="deliveries" id={delivery.id} />,
                        ],
                        [
                            'Order',
                            <Ref key="o" to="orders" id={delivery.orderId} />,
                        ],
                        [
                            'Responsible supplier',
                            <Ref
                                key="s"
                                to="suppliers"
                                id={delivery.supplierId}
                            >
                                {nameOfSupplier(delivery.supplierId)}
                            </Ref>,
                        ],
                        ['Courier', delivery.courier],
                        ['Destination', delivery.destination],
                        ['Instructions', delivery.instructions ?? 'None'],
                        ['Dispatched', when(delivery.dispatched)],
                        ['Expected', when(delivery.expected)],
                        [
                            'Status',
                            <Status
                                key="st"
                                value={
                                    order.overdue ? 'failed' : delivery.status
                                }
                                label={order.overdue ? 'Overdue' : undefined}
                            />,
                        ],
                        ['Proof of delivery', delivery.proof ?? 'Not yet'],
                    ]}
                />
            </Block>
            <Block title="Location">
                <LocationPreview delivery={delivery} />
            </Block>
            <Block title="Delivery history">
                <Timeline events={delivery.history} />
            </Block>
        </div>
    );
}

function LocationPreview({ delivery }: { delivery: Delivery }) {
    const [shown, setShown] = useState(false);

    if (!delivery.pin) {
        return (
            <p className="text-sm text-muted-ink">
                The customer did not share a location pin. Delivery uses the
                written address.
            </p>
        );
    }

    return (
        <div className="space-y-3 text-sm">
            <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-xl bg-[repeating-linear-gradient(45deg,#e0f2fe,#e0f2fe_12px,#f0f9ff_12px,#f0f9ff_24px)]">
                <MapPin aria-hidden="true" className="h-10 w-10 text-brand" />
                <span className="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-0.5 text-xs">
                    Map preview: approximate area only
                </span>
            </div>
            {shown ? (
                <p>
                    Pin near {delivery.pin.lat.toFixed(2)},{' '}
                    {delivery.pin.lng.toFixed(2)}.{' '}
                    <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${delivery.pin.lat},${delivery.pin.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                    >
                        Directions{' '}
                        <ExternalLink
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                        />
                    </a>
                </p>
            ) : (
                <ActionButton
                    label="Show exact pin"
                    title="Show the customer’s pin"
                    description="Only for fulfilment problems or a dispute. Your reason is logged."
                    live={() => setShown(true)}
                />
            )}
            <p className="flex items-center gap-1 text-xs text-muted-ink">
                <Lock aria-hidden="true" className="h-3.5 w-3.5" /> There is no
                live GPS tracking. Positions are where the customer dropped the
                pin.
            </p>
        </div>
    );
}

export function Deliveries({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'list' | 'network'>('list');
    const delivery = record ? deliveryById(record) : undefined;

    if (delivery) {
        return (
            <div className="space-y-5">
                <SampleNotice />
                <RecordHeader
                    back={() => go('deliveries')}
                    backLabel="All deliveries"
                    title={`Delivery to ${delivery.destination}`}
                    reference={delivery.id}
                    subtitle={`For ${delivery.orderId}`}
                    statuses={<Status value={delivery.status} />}
                    actions={
                        <>
                            <ActionButton
                                label="Remind the supplier"
                                needsReason={false}
                            />
                            <ActionButton label="Open a delivery dispute" />
                        </>
                    }
                />
                <DeliveryFacts delivery={delivery} />
            </div>
        );
    }

    const overdue = deliveries.filter((row) => orderById(row.orderId)?.overdue);
    const by = (status: string) =>
        deliveries.filter((row) => row.status === status).length;

    return (
        <div className="space-y-5">
            <PageIntro
                title="Deliveries"
                description="Suppliers arrange their own delivery. The platform watches progress and steps in on problems."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
                <Figure
                    label="Awaiting dispatch"
                    value={
                        sampleOrders.filter(
                            (row) =>
                                row.status === 'awaiting_dispatch' ||
                                row.status === 'processing',
                        ).length
                    }
                />
                <Figure label="Assigned" value={by('assigned')} />
                <Figure label="In transit" value={by('in_transit')} />
                <Figure label="Delivered" value={by('delivered')} tone="good" />
                <Figure
                    label="Overdue"
                    value={overdue.length}
                    tone={overdue.length ? 'bad' : 'default'}
                />
                <Figure
                    label="Failed"
                    value={by('failed')}
                    tone={by('failed') ? 'warn' : 'default'}
                />
                <Figure
                    label="Delivery disputes"
                    value={
                        disputes.filter(
                            (row) => row.category === 'Item not received',
                        ).length
                    }
                />
            </Grid>
            <Tabs
                label="Deliveries"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'list', label: 'Deliveries' },
                    { id: 'network', label: 'Delivery partners (future)' },
                ]}
            />
            {tab === 'list' ? (
                <DataTable
                    rows={deliveries}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('deliveries', row.id)}
                    search={(row) =>
                        `${row.id} ${row.orderId} ${row.destination} ${nameOfSupplier(row.supplierId)}`
                    }
                    searchLabel="Delivery, order or town"
                    exportName="deliveries-sample"
                    filters={[
                        {
                            id: 'status',
                            label: 'Status',
                            options: [
                                { value: 'overdue', label: 'Overdue' },
                                ...[
                                    'assigned',
                                    'in_transit',
                                    'delivered',
                                    'failed',
                                    'returned',
                                ].map((value) => ({
                                    value,
                                    label: value.replace('_', ' '),
                                })),
                            ],
                            test: (row, value) =>
                                value === 'overdue'
                                    ? !!orderById(row.orderId)?.overdue
                                    : row.status === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'id',
                            header: 'Delivery',
                            cell: (row) => (
                                <span className="font-medium">{row.id}</span>
                            ),
                            csv: (row) => row.id,
                        },
                        {
                            id: 'order',
                            header: 'Order',
                            cell: (row) => <Ref to="orders" id={row.orderId} />,
                            csv: (row) => row.orderId,
                        },
                        {
                            id: 'supplier',
                            header: 'Supplier',
                            cell: (row) => nameOfSupplier(row.supplierId),
                            csv: (row) => nameOfSupplier(row.supplierId),
                        },
                        {
                            id: 'courier',
                            header: 'Courier',
                            cell: (row) => row.courier,
                            wide: true,
                        },
                        {
                            id: 'to',
                            header: 'Destination',
                            cell: (row) => row.destination,
                            csv: (row) => row.destination,
                        },
                        {
                            id: 'expected',
                            header: 'Expected',
                            cell: (row) => day(row.expected),
                            sort: (row) => row.expected,
                            csv: (row) => row.expected,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => (
                                <Status
                                    value={
                                        orderById(row.orderId)?.overdue
                                            ? 'failed'
                                            : row.status
                                    }
                                    label={
                                        orderById(row.orderId)?.overdue
                                            ? 'Overdue'
                                            : undefined
                                    }
                                />
                            ),
                            csv: (row) => row.status,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.destination}
                            meta={`${row.id} · ${nameOfSupplier(row.supplierId)} · expected ${day(row.expected)}`}
                            badges={
                                <Status
                                    value={
                                        orderById(row.orderId)?.overdue
                                            ? 'failed'
                                            : row.status
                                    }
                                    label={
                                        orderById(row.orderId)?.overdue
                                            ? 'Overdue'
                                            : undefined
                                    }
                                />
                            }
                        />
                    )}
                    initialSort={{ id: 'expected', dir: 'desc' }}
                />
            ) : (
                <Block title="Courier and delivery partner integrations">
                    <p className="text-sm">
                        Not active. Today every supplier arranges delivery
                        themselves. This is where approved courier services
                        would be connected later.
                    </p>
                    <ul className="mt-3 divide-y divide-line text-sm">
                        {[
                            'Courier service API',
                            'Bus parcel booking',
                            'Pick-up points',
                        ].map((name) => (
                            <li
                                key={name}
                                className="flex items-center justify-between py-2"
                            >
                                {name}
                                <Status
                                    value="unconfigured"
                                    label="Not set up"
                                />
                            </li>
                        ))}
                    </ul>
                </Block>
            )}
        </div>
    );
}

/* -------------------------------------------------------- buyer requests */

export function Requests({ record }: ModuleProps) {
    const { go } = useCentre();
    const request = record ? requestById(record) : undefined;

    if (request) {
        return <RequestDetail request={request} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Buyer requests"
                description="Buyers post what they want; suppliers and brokers send offers."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-5">
                {(
                    [
                        'open',
                        'accepted',
                        'expired',
                        'closed',
                        'reported',
                    ] as const
                ).map((status) => (
                    <Figure
                        key={status}
                        label={status.charAt(0).toUpperCase() + status.slice(1)}
                        value={
                            buyerRequests.filter((row) => row.status === status)
                                .length
                        }
                        tone={status === 'reported' ? 'bad' : 'default'}
                    />
                ))}
            </Grid>
            <DataTable
                rows={buyerRequests}
                rowKey={(row) => row.id}
                onOpen={(row) => go('requests', row.id)}
                search={(row) =>
                    `${row.id} ${row.title} ${nameOfUser(row.customerId)}`
                }
                searchLabel="Request, buyer or REQ-…"
                exportName="buyer-requests-sample"
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'open',
                            'accepted',
                            'expired',
                            'closed',
                            'reported',
                        ].map((value) => ({ value, label: value })),
                        test: (row, value) => row.status === value,
                    },
                    {
                        id: 'category',
                        label: 'Category',
                        options: [
                            ...new Set(
                                buyerRequests.map((row) => row.category),
                            ),
                        ].map((value) => ({
                            value,
                            label: categoryNames[value],
                        })),
                        test: (row, value) => row.category === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Request',
                        cell: (row) => (
                            <span className="font-medium">{row.id}</span>
                        ),
                        csv: (row) => row.id,
                    },
                    {
                        id: 'title',
                        header: 'Wanted',
                        cell: (row) => (
                            <span className="line-clamp-1">{row.title}</span>
                        ),
                        csv: (row) => row.title,
                    },
                    {
                        id: 'customer',
                        header: 'Buyer',
                        cell: (row) => nameOfUser(row.customerId),
                        wide: true,
                    },
                    {
                        id: 'qty',
                        header: 'Qty',
                        cell: (row) => row.qty,
                        wide: true,
                    },
                    {
                        id: 'budget',
                        header: 'Budget',
                        cell: (row) => money(row.budget),
                        sort: (row) => row.budget,
                        csv: (row) => row.budget,
                    },
                    {
                        id: 'town',
                        header: 'Location',
                        cell: (row) => row.town,
                        wide: true,
                    },
                    {
                        id: 'offers',
                        header: 'Offers',
                        cell: (row) => row.offers.length,
                        sort: (row) => row.offers.length,
                    },
                    {
                        id: 'expires',
                        header: 'Expires',
                        cell: (row) => day(row.expires),
                        sort: (row) => row.expires,
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => <Status value={row.status} />,
                        csv: (row) => row.status,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={row.title}
                        meta={`${row.id} · ${row.town} · ${row.offers.length} offers`}
                        right={money(row.budget)}
                        badges={<Status value={row.status} />}
                    />
                )}
            />
        </div>
    );
}

function RequestDetail({ request }: { request: BuyerRequest }) {
    const { go } = useCentre();
    const accepted = request.offers.find((row) => row.status === 'accepted');

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('requests')}
                backLabel="All requests"
                title={request.title}
                reference={request.id}
                subtitle={`${nameOfUser(request.customerId)} · ${request.town}`}
                statuses={<Status value={request.status} />}
                actions={
                    <>
                        {request.status === 'reported' && (
                            <ActionButton
                                label="Remove request"
                                variant="danger"
                                danger
                            />
                        )}
                        {request.status === 'reported' && (
                            <ActionButton label="Dismiss report" />
                        )}
                        {request.status === 'open' && (
                            <ActionButton label="Close request" />
                        )}
                    </>
                }
            />
            {request.reportReason && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    Reported: {request.reportReason}
                </p>
            )}
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Requirements">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Buyer',
                                <Ref key="b" to="users" id={request.customerId}>
                                    {nameOfUser(request.customerId)}
                                </Ref>,
                            ],
                            ['Category', categoryNames[request.category]],
                            ['Quantity', request.qty],
                            ['Budget', money(request.budget)],
                            ['Location', request.town],
                            ['Posted', day(request.created)],
                            ['Expires', day(request.expires)],
                            [
                                'Order from this request',
                                request.orderId ? (
                                    <Ref
                                        key="o"
                                        to="orders"
                                        id={request.orderId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                        ]}
                    />
                    <p className="mt-3 text-sm">{request.details}</p>
                </Block>
                <Block title={`Offers (${request.offers.length})`}>
                    <ul className="divide-y divide-line text-sm">
                        {request.offers.map((offer) => (
                            <li key={offer.id} className="py-2.5">
                                <p className="flex flex-wrap items-center gap-2">
                                    <Ref
                                        to={
                                            offer.from.kind === 'supplier'
                                                ? 'suppliers'
                                                : 'brokers'
                                        }
                                        id={offer.from.id}
                                    >
                                        {offer.from.kind === 'supplier'
                                            ? nameOfSupplier(offer.from.id)
                                            : nameOfBroker(offer.from.id)}
                                    </Ref>
                                    <Pill tone="grey">
                                        {offer.from.kind === 'supplier'
                                            ? 'Supplier'
                                            : 'Broker'}
                                    </Pill>
                                    <Status value={offer.status} />
                                    <span className="ml-auto font-semibold">
                                        {money(offer.price)}
                                    </span>
                                </p>
                                <p className="mt-1 text-muted-ink">
                                    {offer.note}
                                </p>
                            </li>
                        ))}
                    </ul>
                    {accepted && (
                        <p className="mt-3 text-sm font-medium text-green-700">
                            Selected offer: {accepted.id}
                        </p>
                    )}
                </Block>
            </div>
        </div>
    );
}

/* -------------------------------------------------------------- disputes */

export function Disputes({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'cases' | 'returns'>(
        record?.startsWith('RTN-') ? 'returns' : 'cases',
    );
    const dispute = record?.startsWith('DSP-')
        ? disputeById(record)
        : undefined;

    if (dispute) {
        return <DisputeDetail dispute={dispute} />;
    }

    const open = disputes.filter((row) => row.status !== 'resolved');
    const by = (status: Dispute['status']) =>
        disputes.filter((row) => row.status === status).length;
    const overdue = open.filter(
        (row) => new Date(row.dueBy).getTime() < Date.now(),
    );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Returns and disputes"
                description="Cases between buyers and sellers, and product returns. A return and a refund are tracked separately."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure
                    label="Open cases"
                    value={open.length}
                    tone={open.length ? 'warn' : 'default'}
                />
                <Figure label="Awaiting review" value={by('awaiting_review')} />
                <Figure
                    label="Awaiting customer"
                    value={by('awaiting_customer')}
                />
                <Figure label="Awaiting seller" value={by('awaiting_seller')} />
                <Figure
                    label="Escalated"
                    value={by('escalated')}
                    tone={by('escalated') ? 'bad' : 'default'}
                />
                <Figure label="Resolved" value={by('resolved')} tone="good" />
                <Figure
                    label="With a refund"
                    value={disputes.filter((row) => row.refundId).length}
                />
                <Figure
                    label="Overdue"
                    value={overdue.length}
                    tone={overdue.length ? 'bad' : 'default'}
                />
            </Grid>
            <Tabs
                label="Disputes"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'cases', label: 'Cases', count: disputes.length },
                    { id: 'returns', label: 'Returns', count: returns.length },
                ]}
            />
            {tab === 'cases' ? (
                <DataTable
                    rows={disputes}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('disputes', row.id)}
                    search={(row) => {
                        const order = orderById(row.orderId);

                        return `${row.id} ${row.orderId} ${row.category} ${nameOfUser(order?.customerId)}`;
                    }}
                    searchLabel="Case, order or customer"
                    exportName="disputes-sample"
                    bulk={[{ label: 'Assign to me' }]}
                    filters={[
                        {
                            id: 'status',
                            label: 'Status',
                            options: [
                                'awaiting_review',
                                'awaiting_customer',
                                'awaiting_seller',
                                'escalated',
                                'resolved',
                            ].map((value) => ({
                                value,
                                label: value.replace('_', ' '),
                            })),
                            test: (row, value) => row.status === value,
                        },
                        {
                            id: 'priority',
                            label: 'Priority',
                            options: ['urgent', 'high', 'normal', 'low'].map(
                                (value) => ({ value, label: value }),
                            ),
                            test: (row, value) => row.priority === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'id',
                            header: 'Case',
                            cell: (row) => (
                                <span className="font-medium">{row.id}</span>
                            ),
                            csv: (row) => row.id,
                        },
                        {
                            id: 'order',
                            header: 'Order',
                            cell: (row) => <Ref to="orders" id={row.orderId} />,
                            csv: (row) => row.orderId,
                        },
                        {
                            id: 'customer',
                            header: 'Customer',
                            cell: (row) =>
                                nameOfUser(orderById(row.orderId)?.customerId),
                            wide: true,
                        },
                        {
                            id: 'shop',
                            header: 'Shop',
                            cell: (row) =>
                                nameOfShop(orderById(row.orderId)?.shopId),
                            wide: true,
                        },
                        {
                            id: 'category',
                            header: 'Category',
                            cell: (row) => row.category,
                            csv: (row) => row.category,
                        },
                        {
                            id: 'priority',
                            header: 'Priority',
                            cell: (row) => (
                                <Pill
                                    tone={
                                        row.priority === 'urgent' ||
                                        row.priority === 'high'
                                            ? 'red'
                                            : 'grey'
                                    }
                                >
                                    {row.priority}
                                </Pill>
                            ),
                            sort: (row) =>
                                ['low', 'normal', 'high', 'urgent'].indexOf(
                                    row.priority,
                                ),
                            csv: (row) => row.priority,
                        },
                        {
                            id: 'assignee',
                            header: 'Assigned',
                            cell: (row) => nameOfAdmin(row.assignee),
                            wide: true,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                            csv: (row) => row.status,
                        },
                        {
                            id: 'opened',
                            header: 'Opened',
                            cell: (row) => day(row.opened),
                            sort: (row) => row.opened,
                            csv: (row) => row.opened,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={`${row.id} · ${row.category}`}
                            meta={`${row.orderId} · ${nameOfAdmin(row.assignee)} · ${day(row.opened)}`}
                            badges={
                                <>
                                    <Status value={row.status} />
                                    <Pill
                                        tone={
                                            row.priority === 'urgent' ||
                                            row.priority === 'high'
                                                ? 'red'
                                                : 'grey'
                                        }
                                    >
                                        {row.priority}
                                    </Pill>
                                </>
                            }
                        />
                    )}
                    initialSort={{ id: 'opened', dir: 'desc' }}
                />
            ) : (
                <DataTable
                    rows={returns}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('orders', row.orderId)}
                    columns={[
                        {
                            id: 'id',
                            header: 'Return',
                            cell: (row) => (
                                <span className="font-medium">{row.id}</span>
                            ),
                        },
                        {
                            id: 'order',
                            header: 'Order',
                            cell: (row) => <Ref to="orders" id={row.orderId} />,
                        },
                        {
                            id: 'product',
                            header: 'Product',
                            cell: (row) => orderTitle(orderById(row.orderId)!),
                            wide: true,
                        },
                        {
                            id: 'reason',
                            header: 'Reason',
                            cell: (row) => row.reason,
                        },
                        {
                            id: 'collection',
                            header: 'Collection',
                            cell: (row) => row.collection,
                            wide: true,
                        },
                        {
                            id: 'inspection',
                            header: 'Inspection',
                            cell: (row) => <Status value={row.inspection} />,
                        },
                        {
                            id: 'resolution',
                            header: 'Resolution',
                            cell: (row) => <Status value={row.resolution} />,
                        },
                        {
                            id: 'opened',
                            header: 'Opened',
                            cell: (row) => day(row.opened),
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={`${row.id} · ${row.reason}`}
                            meta={`${row.orderId} · ${row.collection}`}
                            badges={
                                <>
                                    <Status value={row.inspection} />
                                    <Status value={row.resolution} />
                                </>
                            }
                        />
                    )}
                />
            )}
        </div>
    );
}

function DisputeDetail({ dispute }: { dispute: Dispute }) {
    const { go } = useCentre();
    const order = orderById(dispute.orderId)!;
    const delivery = deliveries.find((row) => row.orderId === order.id);
    const payment = transactions.find(
        (row) => row.orderId === order.id && row.kind === 'payment',
    );

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('disputes')}
                backLabel="All cases"
                title={dispute.category}
                reference={dispute.id}
                subtitle={`On ${order.id} · opened ${day(dispute.opened)}`}
                statuses={
                    <>
                        <Status value={dispute.status} />
                        <Pill
                            tone={
                                dispute.priority === 'urgent' ||
                                dispute.priority === 'high'
                                    ? 'red'
                                    : 'grey'
                            }
                        >
                            {dispute.priority} priority
                        </Pill>
                        <Pill tone="grey">
                            Assigned: {nameOfAdmin(dispute.assignee)}
                        </Pill>
                    </>
                }
                actions={
                    dispute.status === 'resolved' ? undefined : (
                        <>
                            <ActionButton label="Assign" needsReason={false} />
                            <ActionButton
                                label="Ask for evidence"
                                description="The party you choose sees your request in the case thread."
                            />
                            <ActionButton label="Escalate" />
                            <ActionButton label="Propose resolution" />
                            <ActionButton
                                label="Refund customer"
                                danger
                                title="Refund the customer"
                                description="Starts a refund for this order. The dispute stays open until you close it separately."
                                confirm="Yes, start the refund"
                            />
                            <ActionButton
                                label="Close dispute"
                                variant="primary"
                                description="Records your decision and closes the case. No money moves; refund the customer first if they are owed one."
                            />
                        </>
                    )
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Complaint">
                    <p className="text-sm">{dispute.description}</p>
                    <p className="mt-3 text-xs font-medium text-muted-ink">
                        Evidence
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-2 text-sm">
                        {dispute.evidence.map((item) => (
                            <li key={item}>
                                <Pill tone="grey">{item}</Pill>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block title="Parties">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Customer',
                                <Ref key="c" to="users" id={order.customerId}>
                                    {nameOfUser(order.customerId)}
                                </Ref>,
                            ],
                            [
                                'Selling shop',
                                <Ref key="s" to="shops" id={order.shopId}>
                                    {nameOfShop(order.shopId)}
                                </Ref>,
                            ],
                            [
                                'Supplier',
                                <Ref
                                    key="p"
                                    to="suppliers"
                                    id={order.supplierId}
                                >
                                    {nameOfSupplier(order.supplierId)}
                                </Ref>,
                            ],
                            [
                                'Broker',
                                order.brokerId ? (
                                    <Ref
                                        key="b"
                                        to="brokers"
                                        id={order.brokerId}
                                    >
                                        {nameOfBroker(order.brokerId)}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            ['Order total', money(order.total)],
                            [
                                'Payment',
                                payment ? (
                                    <Ref
                                        key="t"
                                        to="transactions"
                                        id={payment.id}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Delivery',
                                delivery ? (
                                    <Ref
                                        key="d"
                                        to="deliveries"
                                        id={delivery.id}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Refund',
                                dispute.refundId ? (
                                    <Ref
                                        key="r"
                                        to="refunds"
                                        id={dispute.refundId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                        ]}
                    />
                </Block>
                <Block title="Case thread (seen by the parties)">
                    <Timeline events={dispute.publicThread} />
                </Block>
                <Block title="Internal notes (admins only)">
                    <Timeline events={dispute.internalNotes} />
                    <div className="mt-3">
                        <ActionButton
                            label="Add internal note"
                            needsReason={false}
                        />
                    </div>
                </Block>
                <Block title="Resolution">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            ['Proposed', dispute.proposed ?? 'Nothing yet'],
                            ['Final', dispute.resolution ?? 'Not decided'],
                            ['Respond by', when(dispute.dueBy)],
                        ]}
                    />
                </Block>
            </div>
        </div>
    );
}

export { count };
