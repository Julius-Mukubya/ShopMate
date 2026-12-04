import { router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    Allocation,
    axisMoney,
    Block,
    CardLine,
    ChartTable,
    count,
    DataTable,
    day,
    Disclosure,
    Facts,
    fieldClass,
    Figure,
    Grid,
    LiveTag,
    money,
    NotYet,
    PageIntro,
    Panel,
    Pill,
    RangePicker,
    RecordHeader,
    Ref,
    SampleNotice,
    short,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import { beneficiaryName } from '@/components/admin-centre/modules/shared';
import { AreaChart, StackedBars } from '@/components/supplier/charts';
import {
    nameOfBroker,
    nameOfShop,
    nameOfSupplier,
    nameOfUser,
    SAMPLE_HOLDING_DAYS,
    SAMPLE_PLATFORM_RATE,
} from '@/data/admin/base';
import {
    financeTotals,
    orderById,
    payoutById,
    payouts,
    reconciliation,
    refunds,
    sampleOrders,
    settlementById,
    settlements,
    transactionById,
    transactions,
} from '@/data/admin/commerce';
import type {
    Payout,
    Refund,
    Settlement,
    Transaction,
} from '@/data/admin/commerce';
import { feePolicies } from '@/data/admin/platform';
import { ranges, series } from '@/data/admin/stats';
import type { Range } from '@/data/admin/stats';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const label = (value: string) => value.replaceAll('_', ' ');

/* --------------------------------------------------------------- overview */

export function FinanceOverview({ live }: ModuleProps) {
    const { go } = useCentre();
    const [range, setRange] = useState<Range>('30d');
    const [chart, setChart] = useState<'sales' | 'channels' | 'split'>('sales');
    const points = useMemo(() => series(range), [range]);
    const t = financeTotals;
    const by = (status: string) =>
        payouts.filter((row) => row.status === status);
    const awaiting = by('awaiting_review');
    const failedPayouts = by('failed');
    const livePending = live.dbPayouts.filter(
        (row) => row.status === 'Pending',
    );
    const salesRows = points.map((point) => ({
        label: point.label,
        value: point.gmv,
    }));
    const periodWord =
        ranges.find((option) => option.id === range)?.label ?? range;

    return (
        <div className="space-y-4">
            <PageIntro
                title="Financial overview"
                description="Money received from customers, money owed to sellers and brokers, and ShopMate’s earnings."
                tag="mixed"
            />

            <Panel title="Real money so far" action={<LiveTag />}>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
                    <MoneyItem
                        label="Customer payments"
                        value={short(live.liveStats.paidOrderVolume)}
                        note="Paid orders, all time"
                    />
                    <MoneyItem
                        label="Orders"
                        value={count(live.liveStats.totalOrders)}
                        note="All time"
                        onClick={() => go('orders')}
                    />
                    <MoneyItem
                        label="Payout requests waiting"
                        value={count(livePending.length)}
                        note={`${money(sum(livePending.map((row) => row.amount)))} asked for`}
                        onClick={() => go('payouts')}
                    />
                    <MoneyItem
                        label="Seller charge"
                        value={
                            live.dbPlatformSettings.commission
                                ? `${live.dbPlatformSettings.commission}%`
                                : 'Not set'
                        }
                        note="Taken from each paid order at checkout"
                        onClick={() => go('fees')}
                    />
                </dl>
            </Panel>

            <SampleNotice>
                The figures below come from sample orders and reconcile with
                each other. They use a sample charge of{' '}
                {Math.round(SAMPLE_PLATFORM_RATE * 100)}% and a{' '}
                {SAMPLE_HOLDING_DAYS}-day holding period; neither is an approved
                policy.
            </SampleNotice>

            <Panel title="Money summary" sample>
                <p className="-mt-1 mb-3 text-xs text-muted-ink">
                    Totals for every sample order, about the last 90 days.
                </p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
                    <MoneyItem
                        label="Customer payments"
                        value={short(t.customerPayments)}
                        note="Paid in, with delivery fees"
                        onClick={() => go('transactions')}
                    />
                    <MoneyItem
                        label="Seller payments due"
                        value={short(t.pendingSettlements + t.available)}
                        note="Owed, not yet paid out"
                        onClick={() => go('settlements')}
                    />
                    <MoneyItem
                        label="Platform earnings"
                        value={short(t.platformRevenue)}
                        note="ShopMate’s charges only"
                    />
                    <MoneyItem
                        label="Refunds"
                        value={short(t.refunds)}
                        note="Given back to customers"
                        onClick={() => go('refunds')}
                    />
                </dl>
                <div className="mt-2 border-t border-line pt-1">
                    <Disclosure label="More financial details">
                        <h3 className="mt-1 text-sm font-semibold">
                            Seller and broker money by stage
                        </h3>
                        <ul className="mt-1 divide-y divide-line text-sm">
                            {(
                                [
                                    [
                                        'Available',
                                        'Can be paid out now',
                                        money(t.available),
                                        'settlements',
                                    ],
                                    [
                                        'Pending',
                                        'Waiting for delivery or the holding period',
                                        money(t.pendingSettlements),
                                        'settlements',
                                    ],
                                    [
                                        'Completed',
                                        'Payouts already sent',
                                        money(t.completedPayouts),
                                        'payouts',
                                    ],
                                    [
                                        'Failed',
                                        `${failedPayouts.length} payout${failedPayouts.length === 1 ? '' : 's'} failed at the provider`,
                                        money(
                                            sum(
                                                failedPayouts.map(
                                                    (row) => row.amount,
                                                ),
                                            ),
                                        ),
                                        'payouts',
                                    ],
                                ] as const
                            ).map(([stage, note, amount, section]) => (
                                <li key={stage}>
                                    <button
                                        type="button"
                                        onClick={() => go(section)}
                                        className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:bg-page"
                                    >
                                        <span>
                                            <span className="font-semibold">
                                                {stage}
                                            </span>
                                            <span className="block text-xs text-muted-ink">
                                                {note}
                                            </span>
                                        </span>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">
                                            {amount}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
                            <MoneyItem
                                label="Sales value"
                                value={short(t.gmv)}
                                note="Goods and markup, after discounts"
                            />
                            <MoneyItem
                                label="Supplier share"
                                value={short(t.supplierEntitlements)}
                            />
                            <MoneyItem
                                label="Broker earnings"
                                value={short(t.brokerEarnings)}
                            />
                            <MoneyItem
                                label="Payouts to review"
                                value={count(awaiting.length)}
                                warn={awaiting.length > 0}
                                onClick={() => go('payouts')}
                            />
                            <MoneyItem
                                label="Failed payments"
                                value={count(t.failedTransactions)}
                                warn={t.failedTransactions > 0}
                                onClick={() => go('transactions')}
                            />
                            <MoneyItem
                                label="Records that disagree"
                                value={count(t.discrepancies)}
                                warn={t.discrepancies > 0}
                                onClick={() => go('reconciliation')}
                            />
                        </dl>
                    </Disclosure>
                </div>
            </Panel>

            <Panel title="Charts" sample>
                <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                    <Tabs
                        label="Chart"
                        value={chart}
                        onChange={setChart}
                        tabs={[
                            { id: 'sales', label: 'Sales value' },
                            { id: 'channels', label: 'Direct and broker' },
                            { id: 'split', label: 'Where money goes' },
                        ]}
                    />
                    {chart !== 'split' && (
                        <RangePicker
                            value={range}
                            onChange={setRange}
                            options={ranges}
                        />
                    )}
                </div>
                <div className="mt-4">
                    {chart === 'sales' && (
                        <>
                            <p className="mb-2 text-sm text-muted-ink">
                                Sales value, {periodWord.toLowerCase()}:{' '}
                                <strong className="text-ink">
                                    {money(
                                        sum(salesRows.map((row) => row.value)),
                                    )}
                                </strong>
                            </p>
                            <AreaChart
                                title="Sales value"
                                data={salesRows}
                                format={money}
                                axisFormat={axisMoney}
                            />
                            <ChartTable
                                rows={salesRows}
                                label="Sales value"
                                format={money}
                            />
                        </>
                    )}
                    {chart === 'channels' && (
                        <>
                            <StackedBars
                                title="Direct and broker sales"
                                data={points.map((point) => ({
                                    label: point.label,
                                    a: point.direct,
                                    b: point.broker,
                                }))}
                                aLabel="Direct"
                                bLabel="Through brokers"
                                format={money}
                                axisFormat={axisMoney}
                            />
                            <ChartTable
                                rows={points.map((point) => ({
                                    label: point.label,
                                    value: point.direct + point.broker,
                                }))}
                                label="Direct and broker sales together"
                                format={money}
                            />
                        </>
                    )}
                    {chart === 'split' && (
                        <>
                            <p className="mb-2 text-sm text-muted-ink">
                                How every sample customer payment is shared out.
                            </p>
                            <Allocation
                                rows={[
                                    {
                                        label: 'Suppliers',
                                        amount: t.supplierEntitlements,
                                    },
                                    {
                                        label: 'Brokers',
                                        amount: t.brokerEarnings,
                                    },
                                    {
                                        label: 'ShopMate',
                                        amount: t.platformRevenue,
                                    },
                                    {
                                        label: 'Refunded to customers',
                                        amount: t.refunds,
                                    },
                                    {
                                        label: 'Customer payments',
                                        amount:
                                            t.supplierEntitlements +
                                            t.brokerEarnings +
                                            t.platformRevenue +
                                            t.refunds,
                                        strong: true,
                                    },
                                ]}
                            />
                        </>
                    )}
                </div>
            </Panel>

            <FinanceReports period={periodWord} />
        </div>
    );
}

function MoneyItem({
    label: text,
    value,
    note,
    warn = false,
    onClick,
}: {
    label: string;
    value: string;
    note?: string;
    warn?: boolean;
    onClick?: () => void;
}) {
    const body = (
        <>
            <dt className="text-sm text-muted-ink">
                {text}
                {warn && <span className="sr-only"> (needs attention)</span>}
            </dt>
            <dd
                className={`text-xl leading-tight font-bold tabular-nums ${warn ? 'text-amber-700' : ''}`}
            >
                {warn && <span aria-hidden="true">⚠ </span>}
                {value}
            </dd>
            {note && <dd className="mt-0.5 text-xs text-muted-ink">{note}</dd>}
        </>
    );

    return (
        <div className="min-w-0">
            {onClick ? (
                <button
                    type="button"
                    onClick={onClick}
                    className="-m-1.5 block w-[calc(100%+0.75rem)] rounded-lg p-1.5 text-left hover:bg-page"
                >
                    {body}
                </button>
            ) : (
                body
            )}
        </div>
    );
}

function FinanceReports({ period }: { period: string }) {
    const reports = [
        'Daily transactions',
        'Monthly revenue',
        'Supplier earnings',
        'Broker earnings',
        'Refunds',
        'Payouts',
        'Settlements',
        'Category revenue',
        'Regional sales',
        'Platform charges',
    ];

    return (
        <Panel title="Reports" sample flush>
            <p className="px-4 pb-2 text-sm text-muted-ink">
                Downloads are a preview until accounting has approved the
                formats.
            </p>
            <ul className="divide-y divide-line border-t border-line">
                {reports.map((name) => (
                    <li
                        key={name}
                        className="flex items-center justify-between gap-3 px-4 py-2"
                    >
                        <span className="min-w-0 text-sm">
                            <span className="block font-medium">{name}</span>
                            <span className="text-xs text-muted-ink">
                                {period}
                            </span>
                        </span>
                        <ActionButton
                            label="Download CSV"
                            needsReason={false}
                            title={`Download ${name.toLowerCase()}, ${period.toLowerCase()}`}
                            confirm="Download"
                        />
                    </li>
                ))}
            </ul>
        </Panel>
    );
}

/* ----------------------------------------------------------- transactions */

export function Transactions({ record }: ModuleProps) {
    const { go } = useCentre();
    const row = record ? transactionById(record) : undefined;

    if (row) {
        return <TransactionDetail txn={row} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Transactions"
                description="Every payment and refund the payment provider reports."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure
                    label="Successful"
                    value={
                        transactions.filter(
                            (item) => item.status === 'successful',
                        ).length
                    }
                    tone="good"
                />
                <Figure
                    label="Failed"
                    value={
                        transactions.filter((item) => item.status === 'failed')
                            .length
                    }
                    tone="warn"
                />
                <Figure
                    label="Pending"
                    value={
                        transactions.filter((item) => item.status === 'pending')
                            .length
                    }
                />
                <Figure
                    label="Flagged"
                    value={transactions.filter((item) => item.flag).length}
                    tone="bad"
                    onClick={() => go('reconciliation')}
                />
            </Grid>
            <DataTable
                rows={transactions}
                rowKey={(item) => item.id}
                onOpen={(item) => go('transactions', item.id)}
                search={(item) =>
                    `${item.id} ${item.providerRef} ${item.orderId ?? ''}`
                }
                searchLabel="TXN-, provider reference or order"
                exportName="transactions-sample"
                filters={[
                    {
                        id: 'kind',
                        label: 'Type',
                        options: [
                            { value: 'payment', label: 'Payment' },
                            { value: 'refund', label: 'Refund' },
                        ],
                        test: (item, value) => item.kind === value,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'successful',
                            'failed',
                            'pending',
                            'reversed',
                        ].map((value) => ({ value, label: value })),
                        test: (item, value) => item.status === value,
                    },
                    {
                        id: 'method',
                        label: 'Method',
                        options: [
                            'MTN Mobile Money',
                            'Airtel Money',
                            'Card',
                        ].map((value) => ({ value, label: value })),
                        test: (item, value) => item.method === value,
                    },
                    {
                        id: 'flag',
                        label: 'Flag',
                        options: [
                            'duplicate',
                            'unmatched',
                            'amount_mismatch',
                        ].map((value) => ({ value, label: label(value) })),
                        test: (item, value) => item.flag === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Transaction',
                        cell: (item) => (
                            <span className="font-medium">{item.id}</span>
                        ),
                        csv: (item) => item.id,
                    },
                    {
                        id: 'ref',
                        header: 'Provider ref',
                        cell: (item) => (
                            <span className="font-mono text-xs">
                                {item.providerRef}
                            </span>
                        ),
                        csv: (item) => item.providerRef,
                        wide: true,
                    },
                    {
                        id: 'order',
                        header: 'Order',
                        cell: (item) =>
                            item.orderId ? (
                                <Ref to="orders" id={item.orderId} />
                            ) : (
                                <Pill tone="red">No order</Pill>
                            ),
                        csv: (item) => item.orderId ?? '',
                    },
                    {
                        id: 'kind',
                        header: 'Type',
                        cell: (item) =>
                            item.kind === 'refund' ? 'Refund' : 'Payment',
                        csv: (item) => item.kind,
                    },
                    {
                        id: 'method',
                        header: 'Method',
                        cell: (item) => item.method,
                        csv: (item) => item.method,
                        wide: true,
                    },
                    {
                        id: 'gross',
                        header: 'Amount',
                        cell: (item) => (
                            <span className="font-semibold whitespace-nowrap">
                                {money(item.gross)}
                            </span>
                        ),
                        sort: (item) => item.gross,
                        csv: (item) => item.gross,
                    },
                    {
                        id: 'charges',
                        header: 'Provider charge',
                        cell: (item) => money(item.charges),
                        csv: (item) => item.charges,
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (item) => (
                            <span className="flex flex-wrap gap-1">
                                <Status value={item.status} />
                                {item.flag && (
                                    <Pill tone="red">{label(item.flag)}</Pill>
                                )}
                            </span>
                        ),
                        csv: (item) => item.status,
                    },
                    {
                        id: 'at',
                        header: 'When',
                        cell: (item) => (
                            <span className="whitespace-nowrap">
                                {when(item.at)}
                            </span>
                        ),
                        sort: (item) => item.at,
                        csv: (item) => item.at,
                    },
                ]}
                mobile={(item) => (
                    <CardLine
                        title={item.providerRef}
                        meta={`${item.id} · ${item.method} · ${when(item.at)}`}
                        right={money(item.gross)}
                        badges={
                            <>
                                <Status value={item.status} />
                                {item.flag && (
                                    <Pill tone="red">{label(item.flag)}</Pill>
                                )}
                            </>
                        }
                    />
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
            />
        </div>
    );
}

function TransactionDetail({ txn }: { txn: Transaction }) {
    const { go } = useCentre();
    const order = txn.orderId ? orderById(txn.orderId) : undefined;
    const issue = reconciliation.find((row) => row.transactionId === txn.id);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('transactions')}
                backLabel="All transactions"
                title={`${txn.kind === 'refund' ? 'Refund' : 'Payment'} of ${money(Math.abs(txn.gross))}`}
                reference={txn.id}
                subtitle={`${txn.method} · ${when(txn.at)}`}
                statuses={
                    <>
                        <Status value={txn.status} />
                        {txn.flag && <Pill tone="red">{label(txn.flag)}</Pill>}
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label="Check with provider"
                            needsReason={false}
                            description="Asks the provider for the latest status of this reference."
                        />
                        {txn.flag && (
                            <ActionButton label="Open reconciliation case" />
                        )}
                    </>
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Transaction">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Provider reference',
                                <span key="r" className="font-mono">
                                    {txn.providerRef}
                                </span>,
                            ],
                            ['Method', txn.method],
                            ['Gross', money(txn.gross)],
                            ['Provider charge', money(txn.charges)],
                            ['Net received', money(txn.net)],
                            [
                                'Order',
                                order ? (
                                    <Ref key="o" to="orders" id={order.id} />
                                ) : (
                                    'Not matched to an order'
                                ),
                            ],
                            [
                                'Customer',
                                order ? (
                                    <Ref
                                        key="c"
                                        to="users"
                                        id={order.customerId}
                                    >
                                        {nameOfUser(order.customerId)}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Reconciliation',
                                issue ? (
                                    <Ref
                                        key="i"
                                        to="reconciliation"
                                        id={issue.id}
                                    />
                                ) : (
                                    'Matched'
                                ),
                            ],
                        ]}
                    />
                </Block>
                {order && (
                    <Block title="Order allocation">
                        <Allocation
                            rows={[
                                {
                                    label: 'Supplier',
                                    amount: order.supplierShare,
                                },
                                ...(order.brokerId
                                    ? [
                                          {
                                              label: 'Broker markup',
                                              amount: order.brokerShare,
                                          },
                                      ]
                                    : []),
                                {
                                    label: 'Platform (sample rate)',
                                    amount: order.platformShare,
                                },
                                {
                                    label: 'Order total',
                                    amount: order.total,
                                    strong: true,
                                },
                            ]}
                        />
                    </Block>
                )}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------ settlements */

export function Settlements({ record }: ModuleProps) {
    const { go } = useCentre();
    const row = record ? settlementById(record) : undefined;

    if (row) {
        return <SettlementDetail settlement={row} />;
    }

    const by = (status: string) =>
        sum(
            settlements
                .filter((item) => item.status === status)
                .map((item) => item.amount),
        );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Settlements"
                description="What each supplier and broker has earned per order, and when it can be paid."
                tag="sample"
            />
            <SampleNotice>
                Money becomes available {SAMPLE_HOLDING_DAYS} days after
                delivery in this sample. The real holding period has not been
                decided.
            </SampleNotice>
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <Figure label="Pending delivery" value={short(by('pending'))} />
                <Figure
                    label="In holding period"
                    value={short(by('awaiting_eligibility'))}
                />
                <Figure
                    label="On hold"
                    value={short(by('on_hold'))}
                    tone="warn"
                    note="Disputed orders"
                />
                <Figure
                    label="Available"
                    value={short(by('available'))}
                    tone="good"
                />
                <Figure label="Paid out" value={short(by('paid_out'))} />
                <Figure
                    label="Reversed"
                    value={short(by('reversed'))}
                    note="Refunded orders"
                />
            </Grid>
            <DataTable
                rows={settlements}
                rowKey={(item) => item.id}
                onOpen={(item) => go('settlements', item.id)}
                search={(item) =>
                    `${item.id} ${item.orderId} ${beneficiaryName(item.beneficiary)}`
                }
                searchLabel="STL-, order or beneficiary"
                exportName="settlements-sample"
                filters={[
                    {
                        id: 'kind',
                        label: 'Beneficiary',
                        options: [
                            { value: 'supplier', label: 'Suppliers' },
                            { value: 'broker', label: 'Brokers' },
                        ],
                        test: (item, value) => item.beneficiary.kind === value,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'pending',
                            'awaiting_eligibility',
                            'on_hold',
                            'available',
                            'paid_out',
                            'reversed',
                        ].map((value) => ({ value, label: label(value) })),
                        test: (item, value) => item.status === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Settlement',
                        cell: (item) => (
                            <span className="font-medium">{item.id}</span>
                        ),
                        csv: (item) => item.id,
                    },
                    {
                        id: 'who',
                        header: 'Beneficiary',
                        cell: (item) => beneficiaryName(item.beneficiary),
                        sort: (item) => beneficiaryName(item.beneficiary),
                        csv: (item) => beneficiaryName(item.beneficiary),
                    },
                    {
                        id: 'kind',
                        header: 'Type',
                        cell: (item) =>
                            item.beneficiary.kind === 'supplier'
                                ? 'Supplier share'
                                : 'Broker markup',
                        csv: (item) => item.beneficiary.kind,
                        wide: true,
                    },
                    {
                        id: 'order',
                        header: 'Order',
                        cell: (item) => <Ref to="orders" id={item.orderId} />,
                        csv: (item) => item.orderId,
                    },
                    {
                        id: 'amount',
                        header: 'Amount',
                        cell: (item) => (
                            <span className="font-semibold whitespace-nowrap">
                                {money(item.amount)}
                            </span>
                        ),
                        sort: (item) => item.amount,
                        csv: (item) => item.amount,
                    },
                    {
                        id: 'eligible',
                        header: 'Available from',
                        cell: (item) => day(item.eligibleOn),
                        sort: (item) => item.eligibleOn ?? '',
                        csv: (item) => item.eligibleOn ?? '',
                        wide: true,
                    },
                    {
                        id: 'payout',
                        header: 'Payout',
                        cell: (item) =>
                            item.payoutId ? (
                                <Ref to="payouts" id={item.payoutId} />
                            ) : (
                                '—'
                            ),
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (item) => <Status value={item.status} />,
                        csv: (item) => item.status,
                    },
                ]}
                mobile={(item) => (
                    <CardLine
                        title={beneficiaryName(item.beneficiary)}
                        meta={`${item.id} · ${item.orderId} · from ${day(item.eligibleOn)}`}
                        right={money(item.amount)}
                        badges={<Status value={item.status} />}
                    />
                )}
            />
        </div>
    );
}

function SettlementDetail({ settlement }: { settlement: Settlement }) {
    const { go } = useCentre();
    const order = orderById(settlement.orderId)!;
    const kind = settlement.beneficiary.kind;

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('settlements')}
                backLabel="All settlements"
                title={`${beneficiaryName(settlement.beneficiary)}: ${money(settlement.amount)}`}
                reference={settlement.id}
                subtitle={`For ${order.id}`}
                statuses={<Status value={settlement.status} />}
                actions={
                    ['available', 'awaiting_eligibility', 'pending'].includes(
                        settlement.status,
                    ) ? (
                        <ActionButton
                            label="Put on hold"
                            description="Stops this money from being paid out until the hold is lifted."
                        />
                    ) : settlement.status === 'on_hold' ? (
                        <ActionButton label="Release hold" variant="primary" />
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="How the amount was worked out">
                    <Allocation
                        rows={
                            kind === 'supplier'
                                ? [
                                      {
                                          label: 'Goods at the supplier’s price',
                                          amount: order.goods,
                                      },
                                      {
                                          label: 'Delivery fee',
                                          amount: order.deliveryFee,
                                      },
                                      {
                                          label: 'Platform charge (sample rate)',
                                          amount: -order.platformCharge,
                                      },
                                      ...(order.discountFundedBy === 'supplier'
                                          ? [
                                                {
                                                    label: 'Discount funded by the supplier',
                                                    amount: -order.discount,
                                                },
                                            ]
                                          : []),
                                      ...(order.refundSplit.supplier
                                          ? [
                                                {
                                                    label: 'Share of refund',
                                                    amount: -order.refundSplit
                                                        .supplier,
                                                },
                                            ]
                                          : []),
                                      {
                                          label: 'Settlement',
                                          amount: settlement.amount,
                                          strong: true,
                                      },
                                  ]
                                : [
                                      {
                                          label: 'Markup on the order',
                                          amount: order.markup,
                                      },
                                      ...(order.refundSplit.broker
                                          ? [
                                                {
                                                    label: 'Share of refund',
                                                    amount: -order.refundSplit
                                                        .broker,
                                                },
                                            ]
                                          : []),
                                      {
                                          label: 'Settlement',
                                          amount: settlement.amount,
                                          strong: true,
                                      },
                                  ]
                        }
                    />
                </Block>
                <Block title="Links">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Beneficiary',
                                <Ref
                                    key="b"
                                    to={
                                        kind === 'supplier'
                                            ? 'suppliers'
                                            : 'brokers'
                                    }
                                    id={settlement.beneficiary.id}
                                >
                                    {beneficiaryName(settlement.beneficiary)}
                                </Ref>,
                            ],
                            [
                                'Order',
                                <Ref key="o" to="orders" id={order.id} />,
                            ],
                            [
                                'Order status',
                                <Status key="s" value={order.status} />,
                            ],
                            ['Delivered', day(order.deliveredAt)],
                            ['Available from', day(settlement.eligibleOn)],
                            [
                                'Payout',
                                settlement.payoutId ? (
                                    <Ref
                                        key="p"
                                        to="payouts"
                                        id={settlement.payoutId}
                                    />
                                ) : (
                                    'Not yet requested'
                                ),
                            ],
                        ]}
                    />
                </Block>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------- payouts */

export function Payouts({ live, record }: ModuleProps) {
    const [tab, setTab] = useState<'live' | 'all'>(record ? 'all' : 'live');
    const row = record ? payoutById(record) : undefined;

    if (row) {
        return <PayoutDetail payout={row} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Payouts"
                description="Requests from suppliers and brokers to withdraw what they have earned."
                tag="mixed"
            />
            <Tabs
                label="Payouts"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'live',
                        label: 'Real requests',
                        count: live.dbPayouts.length,
                    },
                    { id: 'all', label: 'Payout desk (sample)' },
                ]}
            />
            {tab === 'live' ? (
                <div className="space-y-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                        <LiveTag /> Approving payouts is paused until balances
                        can be verified. You can put a pending request on hold.
                    </p>
                    {live.dbPayouts.length === 0 ? (
                        <NotYet>No payout requests yet.</NotYet>
                    ) : (
                        <DataTable
                            rows={live.dbPayouts}
                            rowKey={(item) => item.id}
                            columns={[
                                {
                                    id: 'id',
                                    header: 'Request',
                                    cell: (item) => (
                                        <span className="font-medium">
                                            #{item.id}
                                        </span>
                                    ),
                                },
                                {
                                    id: 'who',
                                    header: 'Seller or broker',
                                    cell: (item) => item.business,
                                },
                                {
                                    id: 'method',
                                    header: 'Method',
                                    cell: (item) => item.method,
                                },
                                {
                                    id: 'amount',
                                    header: 'Amount',
                                    cell: (item) => (
                                        <span className="font-semibold">
                                            {money(item.amount)}
                                        </span>
                                    ),
                                    sort: (item) => item.amount,
                                },
                                {
                                    id: 'status',
                                    header: 'Status',
                                    cell: (item) => (
                                        <Status
                                            value={item.status.toLowerCase()}
                                            label={item.status}
                                        />
                                    ),
                                },
                                {
                                    id: 'act',
                                    header: '',
                                    cell: (item) =>
                                        item.status === 'Pending' ? (
                                            <ActionButton
                                                label="Put on hold"
                                                description="The request stays, but cannot be paid until it is released."
                                                live={() =>
                                                    router.post(
                                                        `/admin/payouts/${item.id}/hold`,
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            />
                                        ) : null,
                                },
                            ]}
                            mobile={(item) => (
                                <CardLine
                                    title={item.business}
                                    meta={`#${item.id} · ${item.method}`}
                                    right={money(item.amount)}
                                    badges={
                                        <Status
                                            value={item.status.toLowerCase()}
                                            label={item.status}
                                        />
                                    }
                                />
                            )}
                        />
                    )}
                </div>
            ) : (
                <PayoutDesk />
            )}
        </div>
    );
}

function PayoutDesk() {
    const { go } = useCentre();
    const by = (status: Payout['status']) =>
        payouts.filter((item) => item.status === status);

    return (
        <div className="space-y-4">
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                {(
                    [
                        'awaiting_review',
                        'approved',
                        'processing',
                        'completed',
                        'failed',
                        'rejected',
                    ] as const
                ).map((status) => (
                    <Figure
                        key={status}
                        label={label(status).replace(/^./, (c) =>
                            c.toUpperCase(),
                        )}
                        value={by(status).length}
                        note={short(sum(by(status).map((item) => item.amount)))}
                        tone={
                            status === 'failed' && by(status).length
                                ? 'bad'
                                : status === 'awaiting_review' &&
                                    by(status).length
                                  ? 'warn'
                                  : 'default'
                        }
                    />
                ))}
            </Grid>
            <DataTable
                rows={payouts}
                rowKey={(item) => item.id}
                onOpen={(item) => go('payouts', item.id)}
                search={(item) =>
                    `${item.id} ${beneficiaryName(item.beneficiary)} ${item.destination}`
                }
                searchLabel="PAY-, beneficiary or account"
                exportName="payouts-sample"
                bulk={[{ label: 'Approve selected' }]}
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'awaiting_review',
                            'approved',
                            'processing',
                            'completed',
                            'failed',
                            'rejected',
                        ].map((value) => ({ value, label: label(value) })),
                        test: (item, value) => item.status === value,
                    },
                    {
                        id: 'kind',
                        label: 'Beneficiary',
                        options: [
                            { value: 'supplier', label: 'Suppliers' },
                            { value: 'broker', label: 'Brokers' },
                        ],
                        test: (item, value) => item.beneficiary.kind === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Payout',
                        cell: (item) => (
                            <span className="font-medium">{item.id}</span>
                        ),
                        csv: (item) => item.id,
                    },
                    {
                        id: 'who',
                        header: 'Beneficiary',
                        cell: (item) => beneficiaryName(item.beneficiary),
                        sort: (item) => beneficiaryName(item.beneficiary),
                        csv: (item) => beneficiaryName(item.beneficiary),
                    },
                    {
                        id: 'amount',
                        header: 'Amount',
                        cell: (item) => (
                            <span className="font-semibold whitespace-nowrap">
                                {money(item.amount)}
                            </span>
                        ),
                        sort: (item) => item.amount,
                        csv: (item) => item.amount,
                    },
                    {
                        id: 'eligible',
                        header: 'Eligible balance',
                        cell: (item) => (
                            <span
                                className={
                                    item.amount > item.eligible
                                        ? 'font-semibold text-red-700'
                                        : ''
                                }
                            >
                                {money(item.eligible)}
                            </span>
                        ),
                        csv: (item) => item.eligible,
                        wide: true,
                    },
                    {
                        id: 'dest',
                        header: 'To',
                        cell: (item) => item.destination,
                        csv: (item) => item.destination,
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (item) => <Status value={item.status} />,
                        csv: (item) => item.status,
                    },
                    {
                        id: 'at',
                        header: 'Requested',
                        cell: (item) => day(item.requested),
                        sort: (item) => item.requested,
                        csv: (item) => item.requested,
                    },
                ]}
                mobile={(item) => (
                    <CardLine
                        title={beneficiaryName(item.beneficiary)}
                        meta={`${item.id} · ${item.destination}`}
                        right={money(item.amount)}
                        badges={<Status value={item.status} />}
                    />
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
            />
        </div>
    );
}

function PayoutDetail({ payout }: { payout: Payout }) {
    const { go } = useCentre();
    const included = payout.settlementIds
        .map((id) => settlementById(id))
        .filter((row): row is Settlement => !!row);
    const over = payout.amount > payout.eligible;

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('payouts', null)}
                backLabel="All payouts"
                title={`${money(payout.amount)} to ${beneficiaryName(payout.beneficiary)}`}
                reference={payout.id}
                subtitle={`Requested ${when(payout.requested)}`}
                statuses={
                    <>
                        <Status value={payout.status} />
                        {over && (
                            <Pill tone="red">
                                More than the eligible balance
                            </Pill>
                        )}
                    </>
                }
                actions={
                    payout.status === 'awaiting_review' ? (
                        <>
                            <ActionButton
                                label="Approve"
                                variant="primary"
                                description="Needs the Manage money permission. A second finance admin must confirm payouts over UGX 5,000,000 once that rule is approved."
                            />
                            <ActionButton label="Hold" />
                            <ActionButton
                                label="Reject"
                                variant="danger"
                                danger
                            />
                        </>
                    ) : payout.status === 'failed' ? (
                        <ActionButton label="Retry payout" variant="primary" />
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Request">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Beneficiary',
                                <Ref
                                    key="b"
                                    to={
                                        payout.beneficiary.kind === 'supplier'
                                            ? 'suppliers'
                                            : 'brokers'
                                    }
                                    id={payout.beneficiary.id}
                                >
                                    {beneficiaryName(payout.beneficiary)}
                                </Ref>,
                            ],
                            ['Destination', payout.destination],
                            ['Amount asked', money(payout.amount)],
                            ['Eligible balance then', money(payout.eligible)],
                            ['Provider reference', payout.providerRef ?? '—'],
                            ['Settlements included', included.length],
                        ]}
                    />
                </Block>
                <Block title="History">
                    <Timeline events={payout.history} />
                </Block>
            </div>
            <Block title="Settlements in this payout">
                {included.length === 0 ? (
                    <p className="text-sm text-muted-ink">None linked.</p>
                ) : (
                    <ul className="divide-y divide-line text-sm">
                        {included.map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center gap-2 py-2"
                            >
                                <Ref to="settlements" id={row.id} />
                                <Ref to="orders" id={row.orderId} />
                                <Status value={row.status} />
                                <span className="ml-auto font-semibold">
                                    {money(row.amount)}
                                </span>
                            </li>
                        ))}
                        <li className="flex justify-between py-2 font-bold">
                            Total{' '}
                            <span>
                                {money(sum(included.map((row) => row.amount)))}
                            </span>
                        </li>
                    </ul>
                )}
            </Block>
        </div>
    );
}

/* ---------------------------------------------------------------- refunds */

export function Refunds({ record }: ModuleProps) {
    const { go } = useCentre();
    const row = record ? refunds.find((item) => item.id === record) : undefined;

    if (row) {
        return <RefundDetail refund={row} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Refunds"
                description="Money returned to customers, who bears the cost, and how it reaches them."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-5">
                {(
                    [
                        'requested',
                        'approved',
                        'processing',
                        'completed',
                        'rejected',
                    ] as const
                ).map((status) => (
                    <Figure
                        key={status}
                        label={status.charAt(0).toUpperCase() + status.slice(1)}
                        value={
                            refunds.filter((item) => item.status === status)
                                .length
                        }
                    />
                ))}
            </Grid>
            <DataTable
                rows={refunds}
                rowKey={(item) => item.id}
                onOpen={(item) => go('refunds', item.id)}
                search={(item) => `${item.id} ${item.orderId} ${item.reason}`}
                searchLabel="RFD-, order or reason"
                exportName="refunds-sample"
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'requested',
                            'approved',
                            'processing',
                            'completed',
                            'rejected',
                        ].map((value) => ({ value, label: value })),
                        test: (item, value) => item.status === value,
                    },
                    {
                        id: 'who',
                        label: 'Cost borne by',
                        options: [
                            'Supplier',
                            'Broker',
                            'Platform',
                            'Shared',
                        ].map((value) => ({ value, label: value })),
                        test: (item, value) => item.responsible === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Refund',
                        cell: (item) => (
                            <span className="font-medium">{item.id}</span>
                        ),
                        csv: (item) => item.id,
                    },
                    {
                        id: 'order',
                        header: 'Order',
                        cell: (item) => <Ref to="orders" id={item.orderId} />,
                        csv: (item) => item.orderId,
                    },
                    {
                        id: 'customer',
                        header: 'Customer',
                        cell: (item) =>
                            nameOfUser(orderById(item.orderId)?.customerId),
                        wide: true,
                    },
                    {
                        id: 'amount',
                        header: 'Amount',
                        cell: (item) => (
                            <span className="font-semibold">
                                {money(item.amount)}
                            </span>
                        ),
                        sort: (item) => item.amount,
                        csv: (item) => item.amount,
                    },
                    {
                        id: 'type',
                        header: 'Type',
                        cell: (item) => (item.full ? 'Full' : 'Partial'),
                        wide: true,
                    },
                    {
                        id: 'reason',
                        header: 'Reason',
                        cell: (item) => item.reason,
                        csv: (item) => item.reason,
                    },
                    {
                        id: 'who',
                        header: 'Cost borne by',
                        cell: (item) => item.responsible,
                        csv: (item) => item.responsible,
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (item) => <Status value={item.status} />,
                        csv: (item) => item.status,
                    },
                    {
                        id: 'at',
                        header: 'Requested',
                        cell: (item) => day(item.requested),
                        sort: (item) => item.requested,
                    },
                ]}
                mobile={(item) => (
                    <CardLine
                        title={`${item.id} · ${item.reason}`}
                        meta={`${item.orderId} · ${item.responsible}`}
                        right={money(item.amount)}
                        badges={<Status value={item.status} />}
                    />
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
            />
        </div>
    );
}

function RefundDetail({ refund }: { refund: Refund }) {
    const { go } = useCentre();
    const order = orderById(refund.orderId)!;

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('refunds')}
                backLabel="All refunds"
                title={`${money(refund.amount)} back to ${nameOfUser(order.customerId)}`}
                reference={refund.id}
                subtitle={`${refund.full ? 'Full' : 'Partial'} refund · ${refund.reason}`}
                statuses={<Status value={refund.status} />}
                actions={
                    refund.status === 'requested' ? (
                        <>
                            <ActionButton
                                label="Approve refund"
                                variant="primary"
                                description="Sends the money back through the customer’s original payment method."
                            />
                            <ActionButton
                                label="Reject"
                                variant="danger"
                                danger
                            />
                        </>
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Who bears the cost">
                    <Allocation
                        rows={[
                            {
                                label: 'Supplier',
                                amount: order.refundSplit.supplier,
                            },
                            {
                                label: 'Broker',
                                amount: order.refundSplit.broker,
                            },
                            {
                                label: 'Platform',
                                amount: order.refundSplit.platform,
                            },
                            {
                                label: 'Refunded',
                                amount: refund.amount,
                                strong: true,
                            },
                        ]}
                    />
                </Block>
                <Block title="Links">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Order',
                                <Ref key="o" to="orders" id={order.id} />,
                            ],
                            ['Selling shop', nameOfShop(order.shopId)],
                            ['Supplier', nameOfSupplier(order.supplierId)],
                            [
                                'Broker',
                                order.brokerId
                                    ? nameOfBroker(order.brokerId)
                                    : '—',
                            ],
                            ['Method', order.method],
                            [
                                'Provider reference',
                                refund.providerRef ?? 'Not sent yet',
                            ],
                        ]}
                    />
                </Block>
                <Block title="History">
                    <Timeline events={refund.history} />
                </Block>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------- fees */

export function Fees({ live }: ModuleProps) {
    const { go } = useCentre();
    const [price, setPrice] = useState('250000');
    const [markup, setMarkup] = useState('25000');
    const [rate, setRate] = useState('');
    const goods = Number(price) || 0;
    const extra = Number(markup) || 0;
    const charge = Math.round(goods * ((Number(rate) || 0) / 100));

    return (
        <div className="space-y-5">
            <PageIntro
                title="Fees and commissions"
                description="What the platform charges. Only the saved seller charge is applied today, at checkout; the other policies below are proposals."
                tag="mixed"
            />
            <Block title="Saved platform settings" tag="live">
                <Facts
                    columns="sm:grid-cols-2 lg:grid-cols-4"
                    items={[
                        [
                            'Seller charge',
                            live.dbPlatformSettings.commission
                                ? `${live.dbPlatformSettings.commission}%`
                                : 'Not set',
                        ],
                        [
                            'Broker markup cap',
                            live.dbPlatformSettings.brokerCap
                                ? `${live.dbPlatformSettings.brokerCap}%`
                                : 'Not set',
                        ],
                        [
                            'Payout schedule',
                            live.dbPlatformSettings.payoutSchedule || 'Not set',
                        ],
                        [
                            'Support email',
                            live.dbPlatformSettings.supportEmail || 'Not set',
                        ],
                    ]}
                />
                <p className="mt-3 text-xs text-muted-ink">
                    Change these in{' '}
                    <button
                        type="button"
                        onClick={() => go('settings')}
                        className="font-semibold text-brand hover:underline"
                    >
                        Platform settings
                    </button>
                    .
                </p>
            </Block>
            <Block title="Fee policies" tag="sample">
                <DataTable
                    rows={feePolicies.filter((item) => item.id !== 'FEE-1')}
                    rowKey={(item) => item.id}
                    columns={[
                        {
                            id: 'name',
                            header: 'Policy',
                            cell: (item) => (
                                <span className="font-medium">{item.name}</span>
                            ),
                        },
                        {
                            id: 'applies',
                            header: 'Applies to',
                            cell: (item) => item.appliesTo,
                        },
                        {
                            id: 'kind',
                            header: 'Type',
                            cell: (item) => item.kind,
                            wide: true,
                        },
                        {
                            id: 'value',
                            header: 'Value',
                            cell: (item) => item.value,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: () => (
                                <Status
                                    value="unconfigured"
                                    label="Not approved"
                                />
                            ),
                        },
                        {
                            id: 'act',
                            header: '',
                            cell: (item) => (
                                <ActionButton
                                    label="Propose"
                                    title={`Propose ${item.name.toLowerCase()}`}
                                    description="A proposal needs approval from the lead developer and finance before it can apply. Changes are versioned and never affect past orders."
                                />
                            ),
                        },
                    ]}
                    mobile={(item) => (
                        <CardLine
                            title={item.name}
                            meta={`${item.appliesTo} · ${item.kind}`}
                            badges={
                                <Status
                                    value="unconfigured"
                                    label="Not approved"
                                />
                            }
                        />
                    )}
                />
                <p className="mt-3 text-xs text-muted-ink">
                    The platform charge on suppliers is the saved seller charge
                    above, so it is not listed here.
                </p>
            </Block>
            <Block title="Charge calculator" tag="sample">
                <div className="grid gap-4 md:grid-cols-3">
                    <label className="text-sm">
                        <span className="mb-1 block font-medium">
                            Supplier price (UGX)
                        </span>
                        <input
                            inputMode="numeric"
                            className={fieldClass}
                            value={price}
                            onChange={(event) =>
                                setPrice(event.target.value.replace(/\D/g, ''))
                            }
                        />
                    </label>
                    <label className="text-sm">
                        <span className="mb-1 block font-medium">
                            Broker markup (UGX)
                        </span>
                        <input
                            inputMode="numeric"
                            className={fieldClass}
                            value={markup}
                            onChange={(event) =>
                                setMarkup(event.target.value.replace(/\D/g, ''))
                            }
                        />
                    </label>
                    <label className="text-sm">
                        <span className="mb-1 block font-medium">
                            Trial platform charge (%)
                        </span>
                        <input
                            inputMode="decimal"
                            placeholder="Not set"
                            className={fieldClass}
                            value={rate}
                            onChange={(event) =>
                                setRate(
                                    event.target.value.replace(/[^\d.]/g, ''),
                                )
                            }
                        />
                    </label>
                </div>
                <div className="mt-4 max-w-md">
                    <Allocation
                        rows={[
                            {
                                label: 'Customer pays',
                                amount: goods + extra,
                                strong: true,
                            },
                            {
                                label: 'Supplier receives',
                                amount: goods - charge,
                            },
                            { label: 'Broker receives', amount: extra },
                            { label: 'Platform receives', amount: charge },
                        ]}
                    />
                </div>
                <p className="mt-2 text-xs text-muted-ink">
                    For trying out numbers only. Nothing is saved.
                </p>
            </Block>
        </div>
    );
}

/* --------------------------------------------------------- reconciliation */

export function Reconciliation({ record }: ModuleProps) {
    const { go } = useCentre();
    const row = record
        ? reconciliation.find((item) => item.id === record)
        : undefined;

    if (row) {
        return (
            <div className="space-y-5">
                <SampleNotice />
                <RecordHeader
                    back={() => go('reconciliation')}
                    backLabel="Reconciliation"
                    title={row.summary}
                    reference={row.id}
                    subtitle={`Found ${when(row.found)}`}
                    statuses={
                        <>
                            <Status value={row.status} />
                            <Pill tone="grey">{label(row.kind)}</Pill>
                        </>
                    }
                    actions={
                        row.status !== 'resolved' ? (
                            <>
                                <ActionButton
                                    label="Start investigating"
                                    needsReason={false}
                                />
                                <ActionButton
                                    label="Mark resolved"
                                    variant="primary"
                                    description="Write what was found and what was done."
                                />
                            </>
                        ) : undefined
                    }
                />
                <Block title="Records involved">
                    <Facts
                        columns="sm:grid-cols-2 lg:grid-cols-4"
                        items={[
                            ['Amount', money(row.amount)],
                            [
                                'Order',
                                row.orderId ? (
                                    <Ref key="o" to="orders" id={row.orderId} />
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Transaction',
                                row.transactionId ? (
                                    <Ref
                                        key="t"
                                        to="transactions"
                                        id={row.transactionId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Payout',
                                row.payoutId ? (
                                    <Ref
                                        key="p"
                                        to="payouts"
                                        id={row.payoutId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                        ]}
                    />
                </Block>
            </div>
        );
    }

    const payments = transactions.filter(
        (item) => item.kind === 'payment' && item.status === 'successful',
    );
    const matched = payments.filter((item) => item.orderId && !item.flag);

    return (
        <div className="space-y-5">
            <PageIntro
                title="Reconciliation"
                description="Comparing our records with the payment provider’s statements."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure label="Successful payments" value={payments.length} />
                <Figure
                    label="Matched to an order"
                    value={matched.length}
                    tone="good"
                />
                <Figure
                    label="Open issues"
                    value={
                        reconciliation.filter((item) => item.status === 'open')
                            .length
                    }
                    tone="bad"
                />
                <Figure
                    label="Investigating"
                    value={
                        reconciliation.filter(
                            (item) => item.status === 'investigating',
                        ).length
                    }
                    tone="warn"
                />
            </Grid>
            <DataTable
                rows={reconciliation}
                rowKey={(item) => item.id}
                onOpen={(item) => go('reconciliation', item.id)}
                exportName="reconciliation-sample"
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: ['open', 'investigating', 'resolved'].map(
                            (value) => ({ value, label: value }),
                        ),
                        test: (item, value) => item.status === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Case',
                        cell: (item) => (
                            <span className="font-medium">{item.id}</span>
                        ),
                        csv: (item) => item.id,
                    },
                    {
                        id: 'kind',
                        header: 'Type',
                        cell: (item) => label(item.kind),
                        csv: (item) => item.kind,
                    },
                    {
                        id: 'summary',
                        header: 'What was found',
                        cell: (item) => item.summary,
                        csv: (item) => item.summary,
                        wide: true,
                    },
                    {
                        id: 'amount',
                        header: 'Amount',
                        cell: (item) => money(item.amount),
                        sort: (item) => item.amount,
                        csv: (item) => item.amount,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (item) => <Status value={item.status} />,
                        csv: (item) => item.status,
                    },
                    {
                        id: 'found',
                        header: 'Found',
                        cell: (item) => day(item.found),
                        sort: (item) => item.found,
                    },
                ]}
                mobile={(item) => (
                    <CardLine
                        title={item.summary}
                        meta={`${item.id} · ${label(item.kind)}`}
                        right={money(item.amount)}
                        badges={<Status value={item.status} />}
                    />
                )}
            />
            <p className="text-xs text-muted-ink">
                {count(
                    sampleOrders.filter((order) => order.payment === 'paid')
                        .length,
                )}{' '}
                paid orders were compared.
            </p>
        </div>
    );
}
