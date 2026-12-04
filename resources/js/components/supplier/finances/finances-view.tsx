import {
    Banknote,
    CircleDollarSign,
    Clock,
    Download,
    Landmark,
    ReceiptText,
    Undo2,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Donut, StackedBars } from '@/components/supplier/charts';
import {
    Change,
    ConfirmDialog,
    CopyButton,
    dateOnly,
    DemoNotice,
    EmptyPanel,
    Metric,
    MoreButton,
    outlineButton,
    Panel,
    Pill,
    previewToast,
    primaryButton,
    RangeBar,
    SearchField,
    SelectField,
    shortMoney,
    Tabs,
    useMore,
} from '@/components/supplier/kit';
import {
    ordersIn,
    percentChange,
    periodFor,
    previousOf,
    seriesFor,
    summarise,
} from '@/data/supplier/business-stats';
import type { RangeKey } from '@/data/supplier/business-stats';
import {
    balances,
    figures,
    orderByNumber,
    payoutDestination,
    samplePayouts,
    sampleTransactions,
} from '@/data/supplier/business';
import type { SampleTransaction, Settlement } from '@/data/supplier/business';
import { label, money } from '@/lib/shop';
import { Badge } from '@/components/workspace/ui';

export type LivePayout = {
    id: number;
    amount: number;
    method: string;
    status: string;
};

const settlementLabel: Record<
    string,
    { text: string; tone: 'green' | 'amber' | 'grey' | 'blue' | 'red' }
> = {
    none: { text: 'Not applicable', tone: 'grey' },
    pending: { text: 'Pending', tone: 'amber' },
    settled: { text: 'Available', tone: 'blue' },
    paid_out: { text: 'Paid out', tone: 'green' },
    refunded: { text: 'Refunded', tone: 'grey' },
    completed: { text: 'Completed', tone: 'green' },
};

const SettlementPill = ({ value }: { value: Settlement | 'completed' }) => (
    <Pill tone={settlementLabel[value].tone}>
        {settlementLabel[value].text}
    </Pill>
);

function Line({
    label: text,
    value,
    note,
    strong = false,
    minus = false,
}: {
    label: string;
    value: number;
    note?: string;
    strong?: boolean;
    minus?: boolean;
}) {
    return (
        <div
            className={`flex items-start justify-between gap-3 py-2 text-sm ${strong ? 'border-t border-line pt-3' : ''}`}
        >
            <dt className={strong ? 'font-bold' : ''}>
                {text}
                {note && (
                    <span className="block text-xs font-normal text-muted-ink">
                        {note}
                    </span>
                )}
            </dt>
            <dd
                className={`shrink-0 ${strong ? 'text-base font-bold' : 'font-semibold'}`}
            >
                {minus && value > 0 ? '− ' : ''}
                {money(value)}
            </dd>
        </div>
    );
}

export default function FinancesView({
    livePayouts,
    liveEarnings,
    openOrder,
}: {
    livePayouts: LivePayout[];
    liveEarnings: { earnings: number; paidOrders: number };
    openOrder: (number: string) => void;
}) {
    const [tab, setTab] = useState<
        'overview' | 'transactions' | 'payouts' | 'statements'
    >('overview');
    const [range, setRange] = useState<RangeKey>('30d');
    const [custom, setCustom] = useState({ from: '', to: '' });
    const [type, setType] = useState('all');
    const [channel, setChannel] = useState('all');
    const [settlement, setSettlement] = useState('all');
    const [search, setSearch] = useState('');
    const [detail, setDetail] = useState<SampleTransaction | null>(null);
    const [withdraw, setWithdraw] = useState(false);

    const period = periodFor(range, custom);
    const before = previousOf(period);
    const now = useMemo(
        () => summarise(ordersIn(period)),
        [period.from.getTime(), period.to.getTime()],
    );
    const prev = useMemo(
        () => summarise(ordersIn(before)),
        [before.from.getTime(), before.to.getTime()],
    );
    const series = useMemo(
        () => seriesFor(period),
        [period.from.getTime(), period.to.getTime()],
    );

    // Orders that were paid and later refunded still count as gross, then come off again.
    const refundedPaid = ordersIn(period).filter(
        (order) => order.payment === 'refunded',
    );
    const refunds = refundedPaid.reduce(
        (sum, order) => sum + figures(order).base,
        0,
    );
    const gross = now.revenue + refunds;
    const deductions = now.platformFees + now.discounts + refunds;

    const transactions = useMemo(
        () =>
            sampleTransactions.filter((entry) => {
                const at = new Date(entry.date);
                const needle = search.trim().toLowerCase();

                return (
                    at >= period.from &&
                    at < period.to &&
                    (type === 'all' || entry.type === type) &&
                    (channel === 'all' || entry.channel === channel) &&
                    (settlement === 'all' || entry.settlement === settlement) &&
                    (!needle ||
                        `${entry.ref} ${entry.orderNumber ?? ''}`
                            .toLowerCase()
                            .includes(needle))
                );
            }),
        [
            period.from.getTime(),
            period.to.getTime(),
            type,
            channel,
            settlement,
            search,
        ],
    );
    const more = useMore(transactions, 15);
    const payoutsMore = useMore(samplePayouts, 8);

    const months = useMemo(() => {
        const list: {
            label: string;
            net: number;
            gross: number;
            orders: number;
            from: Date;
            to: Date;
        }[] = [];

        for (let back = 5; back >= 0; back--) {
            const date = new Date();
            const from = new Date(
                date.getFullYear(),
                date.getMonth() - back,
                1,
            );
            const to = new Date(
                date.getFullYear(),
                date.getMonth() - back + 1,
                1,
            );
            const sums = summarise(ordersIn({ from, to }));

            list.push({
                label: new Intl.DateTimeFormat('en-UG', {
                    month: 'long',
                    year: 'numeric',
                }).format(from),
                net: sums.net,
                gross: sums.revenue,
                orders: sums.sales,
                from,
                to,
            });
        }

        return list.reverse();
    }, []);

    const exportCsv = () => {
        const header = [
            'Date',
            'Reference',
            'Type',
            'Order',
            'Channel',
            'Gross (UGX)',
            'Deductions (UGX)',
            'Net (UGX)',
            'Settlement',
        ];
        const rows = transactions.map((entry) => [
            new Date(entry.date).toISOString().slice(0, 10),
            entry.ref,
            entry.type,
            entry.orderNumber ?? '',
            entry.channel ?? '',
            entry.gross,
            entry.deductions,
            entry.net,
            settlementLabel[entry.settlement].text,
        ]);
        const csv = [['SAMPLE DATA, not real figures'], header, ...rows]
            .map((row) => row.join(','))
            .join('\n');
        const url = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        );
        const link = document.createElement('a');

        link.href = url;
        link.download = 'shopmate-sample-statement.csv';
        link.click();
        URL.revokeObjectURL(url);
        toast.success(`Downloaded ${rows.length} sample transactions`);
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3 sm:p-4">
                <div>
                    <p className="text-sm text-muted-ink">
                        Your real earnings from paid orders
                    </p>
                    <p className="text-xl font-bold">
                        {money(liveEarnings.earnings)}
                    </p>
                </div>
                <p className="text-sm text-muted-ink">
                    From {liveEarnings.paidOrders} paid{' '}
                    {liveEarnings.paidOrders === 1 ? 'order' : 'orders'}.
                    Withdrawals are paused while verified balances are set up.
                </p>
            </div>

            <DemoNotice>
                The balances, transactions and payouts below are examples. Your
                real figures are in the box above.
            </DemoNotice>

            <Tabs
                label="Finance sections"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'overview', label: 'Overview' },
                    {
                        id: 'transactions',
                        label: 'Transactions',
                        count: undefined,
                    },
                    { id: 'payouts', label: 'Payouts' },
                    { id: 'statements', label: 'Statements' },
                ]}
            />

            {(tab === 'overview' || tab === 'transactions') && (
                <RangeBar
                    value={range}
                    onChange={setRange}
                    custom={custom}
                    onCustom={setCustom}
                />
            )}

            {tab === 'overview' && (
                <>
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                        <Metric
                            icon={CircleDollarSign}
                            label="Gross supplier sales"
                            value={money(gross)}
                            hint="Your price for the goods you sold, before any charges. It leaves out brokers’ markups and delivery fees."
                        >
                            <Change
                                value={percentChange(now.revenue, prev.revenue)}
                                since={period.previousLabel}
                            />
                        </Metric>
                        <Metric
                            icon={Wallet}
                            tone="bg-green-50 text-green-700"
                            label="Net earnings"
                            value={money(now.net)}
                            hint="What you keep after platform charges and discounts you funded."
                        >
                            <Change
                                value={percentChange(now.net, prev.net)}
                                since={period.previousLabel}
                            />
                        </Metric>
                        <Metric
                            icon={Banknote}
                            tone="bg-sky-50 text-sky-700"
                            label="Available balance"
                            value={money(balances.available)}
                            hint="Ready to withdraw today. Delivered orders are released two days after delivery."
                        />
                        <Metric
                            icon={Clock}
                            tone="bg-amber-50 text-amber-700"
                            label="Pending settlements"
                            value={money(balances.pending)}
                            hint="Paid orders still being delivered or waiting out the two-day release."
                        />
                        <Metric
                            icon={Landmark}
                            tone="bg-indigo-50 text-indigo-700"
                            label="Total payouts"
                            value={money(balances.paidOut)}
                            hint="Sent to your account over the past year."
                        />
                        <Metric
                            icon={Undo2}
                            tone="bg-red-50 text-red-700"
                            label="Refunds and deductions"
                            value={money(deductions)}
                            hint="Charges, discounts you funded and refunded orders in this period."
                        />
                    </div>

                    <div className="grid gap-4 xl:grid-cols-3">
                        <Panel
                            title="Earnings"
                            className="xl:col-span-2"
                            sample
                            action={
                                <span className="text-xs text-muted-ink">
                                    {period.label}
                                </span>
                            }
                        >
                            <p className="mb-2 text-sm text-muted-ink">
                                Your price for the goods sold, split by how the
                                customer found you.
                            </p>
                            <StackedBars
                                title="Direct and broker supplier sales"
                                data={series.map((point) => ({
                                    label: point.label,
                                    a: point.direct,
                                    b: point.broker,
                                }))}
                                aLabel="Direct sales"
                                bLabel="Via brokers"
                                format={money}
                                axisFormat={shortMoney}
                            />
                        </Panel>
                        <Panel title="Where it comes from" sample>
                            <div className="flex flex-col items-center gap-4">
                                <Donut
                                    segments={[
                                        {
                                            label: 'Direct',
                                            value: now.direct,
                                            color: '#082763',
                                        },
                                        {
                                            label: 'Via brokers',
                                            value: now.broker,
                                            color: '#009afa',
                                        },
                                    ]}
                                >
                                    <span className="text-xl font-bold">
                                        {now.revenue
                                            ? Math.round(
                                                  (now.broker / now.revenue) *
                                                      100,
                                              )
                                            : 0}
                                        %
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        via brokers
                                    </span>
                                </Donut>
                                <ul className="w-full space-y-1.5 text-sm">
                                    <li className="flex justify-between">
                                        <span>
                                            <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#082763]" />
                                            Direct
                                        </span>
                                        <strong>{money(now.direct)}</strong>
                                    </li>
                                    <li className="flex justify-between">
                                        <span>
                                            <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#009afa]" />
                                            Via brokers
                                        </span>
                                        <strong>{money(now.broker)}</strong>
                                    </li>
                                </ul>
                            </div>
                        </Panel>
                    </div>

                    <Panel title="How your net earnings are made up" sample>
                        <dl className="max-w-2xl">
                            <Line
                                label="Direct sales"
                                value={
                                    now.direct +
                                    refundedPaid
                                        .filter(
                                            (order) =>
                                                order.channel === 'direct',
                                        )
                                        .reduce(
                                            (sum, order) =>
                                                sum + figures(order).base,
                                            0,
                                        )
                                }
                                note="Your price for goods sold from your own shop."
                            />
                            <Line
                                label="Supplier revenue from broker sales"
                                value={
                                    now.broker +
                                    refundedPaid
                                        .filter(
                                            (order) =>
                                                order.channel === 'broker',
                                        )
                                        .reduce(
                                            (sum, order) =>
                                                sum + figures(order).base,
                                            0,
                                        )
                                }
                                note="Your price only. The broker’s markup is theirs and is never counted here."
                            />
                            <Line
                                strong
                                label="Gross supplier sales"
                                value={gross}
                            />
                            <Line
                                minus
                                label="Platform charges (5%)"
                                value={now.platformFees}
                            />
                            <Line
                                minus
                                label="Discounts you funded"
                                value={now.discounts}
                            />
                            <Line
                                minus
                                label="Refunds"
                                value={refunds}
                                note="Paid orders that were later returned to the customer."
                            />
                            <Line
                                label="Delivery adjustments"
                                value={0}
                                note="Delivery fees go to delivery, so they never change your earnings."
                            />
                            <Line strong label="Net earnings" value={now.net} />
                        </dl>
                    </Panel>
                </>
            )}

            {tab === 'transactions' && (
                <div className="space-y-3">
                    <Panel>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <SelectField
                                label="Type"
                                value={type}
                                onChange={setType}
                                options={[
                                    { value: 'all', label: 'All types' },
                                    { value: 'Sale', label: 'Sales' },
                                    { value: 'Refund', label: 'Refunds' },
                                    { value: 'Payout', label: 'Payouts' },
                                ]}
                            />
                            <SelectField
                                label="Channel"
                                value={channel}
                                onChange={setChannel}
                                options={[
                                    { value: 'all', label: 'All channels' },
                                    { value: 'direct', label: 'Direct' },
                                    { value: 'broker', label: 'Via a broker' },
                                ]}
                            />
                            <SelectField
                                label="Settlement"
                                value={settlement}
                                onChange={setSettlement}
                                options={[
                                    { value: 'all', label: 'Any settlement' },
                                    { value: 'pending', label: 'Pending' },
                                    { value: 'settled', label: 'Available' },
                                    { value: 'paid_out', label: 'Paid out' },
                                    { value: 'refunded', label: 'Refunded' },
                                ]}
                            />
                        </div>
                        <div className="mt-3">
                            <SearchField
                                value={search}
                                onChange={setSearch}
                                placeholder="Search reference or order number"
                                className="sm:max-w-md"
                            />
                        </div>
                    </Panel>
                    {transactions.length === 0 ? (
                        <EmptyPanel icon={ReceiptText} title="No transactions">
                            Nothing matches these filters in this period.
                        </EmptyPanel>
                    ) : (
                        <>
                            <div className="hidden overflow-hidden rounded-2xl border border-line bg-white lg:block">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Date</th>
                                            <th className="px-3 py-3">
                                                Reference
                                            </th>
                                            <th className="px-3 py-3">Type</th>
                                            <th className="px-3 py-3">
                                                Channel
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Gross
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Deductions
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Net
                                            </th>
                                            <th className="px-3 py-3">
                                                Settlement
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {more.visible.map((entry) => (
                                            <tr
                                                key={entry.ref}
                                                onClick={() => setDetail(entry)}
                                                className="cursor-pointer hover:bg-page/50"
                                            >
                                                <td className="px-4 py-2.5 whitespace-nowrap text-muted-ink">
                                                    {dateOnly.format(
                                                        new Date(entry.date),
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDetail(entry)
                                                        }
                                                        className="font-semibold text-brand hover:underline"
                                                    >
                                                        {entry.ref}
                                                    </button>
                                                    {entry.orderNumber && (
                                                        <p className="text-xs text-muted-ink">
                                                            {entry.orderNumber}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {entry.type}
                                                </td>
                                                <td className="px-3 py-2.5 text-muted-ink">
                                                    {entry.channel
                                                        ? entry.channel ===
                                                          'broker'
                                                            ? 'Via broker'
                                                            : 'Direct'
                                                        : '—'}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    {money(entry.gross)}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-muted-ink">
                                                    {entry.deductions
                                                        ? money(
                                                              entry.deductions,
                                                          )
                                                        : '—'}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {money(entry.net)}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <SettlementPill
                                                        value={entry.settlement}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ul className="space-y-2.5 lg:hidden">
                                {more.visible.map((entry) => (
                                    <li key={entry.ref}>
                                        <button
                                            type="button"
                                            onClick={() => setDetail(entry)}
                                            className="w-full rounded-2xl border border-line bg-white p-4 text-left"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-bold text-brand">
                                                        {entry.ref}
                                                    </p>
                                                    <p className="text-xs text-muted-ink">
                                                        {dateOnly.format(
                                                            new Date(
                                                                entry.date,
                                                            ),
                                                        )}{' '}
                                                        · {entry.type}
                                                        {entry.channel &&
                                                            ` · ${entry.channel === 'broker' ? 'Via broker' : 'Direct'}`}
                                                    </p>
                                                </div>
                                                <p
                                                    className={`shrink-0 font-bold ${entry.net < 0 ? 'text-red-700' : ''}`}
                                                >
                                                    {money(entry.net)}
                                                </p>
                                            </div>
                                            <div className="mt-2">
                                                <SettlementPill
                                                    value={entry.settlement}
                                                />
                                            </div>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <MoreButton more={more} />
                        </>
                    )}
                </div>
            )}

            {tab === 'payouts' && (
                <div className="space-y-4">
                    <div className="grid gap-4 lg:grid-cols-3">
                        <Panel
                            className="lg:col-span-1"
                            title="Available to withdraw"
                            sample
                        >
                            <p className="text-3xl font-bold tracking-tight">
                                {money(balances.available)}
                            </p>
                            <p className="mt-1 text-sm text-muted-ink">
                                Plus {money(balances.pending)} still pending.
                            </p>
                            <p className="mt-3 rounded-lg bg-page px-3 py-2 text-sm">
                                Payouts go to{' '}
                                <strong>{payoutDestination}</strong> every
                                Friday.
                            </p>
                            <button
                                type="button"
                                onClick={() => setWithdraw(true)}
                                className={`${primaryButton} mt-4 w-full`}
                            >
                                Request a withdrawal
                            </button>
                        </Panel>
                        <Panel
                            title="Payout history"
                            className="lg:col-span-2"
                            sample
                            flush
                        >
                            <ul className="divide-y divide-line">
                                {payoutsMore.visible.map((entry) => (
                                    <li
                                        key={entry.ref}
                                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5"
                                    >
                                        <span className="min-w-0">
                                            <span className="block font-semibold">
                                                {entry.ref}
                                            </span>
                                            <span className="block truncate text-xs text-muted-ink">
                                                {dateOnly.format(
                                                    new Date(entry.completedAt),
                                                )}{' '}
                                                · {entry.orders} orders ·{' '}
                                                {entry.destination}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-right">
                                            <span className="block font-bold">
                                                {money(entry.amount)}
                                            </span>
                                            <Pill tone="green">Completed</Pill>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <div className="px-4 pb-3 sm:px-5">
                                <MoreButton more={payoutsMore} />
                            </div>
                        </Panel>
                    </div>
                    <Panel title="Your payout requests" flush>
                        <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
                            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                Earnings are from paid orders. Payouts are
                                paused while we set up verified balances.
                            </p>
                            {livePayouts.length === 0 ? (
                                <p className="text-sm text-muted-ink">
                                    You have not asked for a payout yet.
                                </p>
                            ) : (
                                <ul className="divide-y divide-line">
                                    {livePayouts.map((payout) => (
                                        <li
                                            key={payout.id}
                                            className="flex items-center justify-between gap-3 py-3 text-sm"
                                        >
                                            <span>
                                                <span className="font-semibold">
                                                    {money(payout.amount)}
                                                </span>
                                                <span className="text-muted-ink">
                                                    {' '}
                                                    · {payout.method}
                                                </span>
                                            </span>
                                            <Badge
                                                tone={
                                                    payout.status === 'approved'
                                                        ? 'green'
                                                        : payout.status ===
                                                            'on_hold'
                                                          ? 'grey'
                                                          : 'amber'
                                                }
                                            >
                                                {label(payout.status)}
                                            </Badge>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </Panel>
                </div>
            )}

            {tab === 'statements' && (
                <div className="space-y-4">
                    <Panel title="Download a statement" sample>
                        <p className="mb-3 text-sm text-muted-ink">
                            Choose the dates above on the Overview or
                            Transactions tab, then download what you see:{' '}
                            {transactions.length} transactions,{' '}
                            {period.label.toLowerCase()}.
                        </p>
                        <RangeBar
                            value={range}
                            onChange={setRange}
                            custom={custom}
                            onCustom={setCustom}
                        />
                        <div className="mt-4 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={exportCsv}
                                className={primaryButton}
                            >
                                <Download
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                CSV (sample data)
                            </button>
                            <button
                                type="button"
                                onClick={() => previewToast('PDF statements')}
                                className={outlineButton}
                            >
                                PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => previewToast('Excel statements')}
                                className={outlineButton}
                            >
                                Excel
                            </button>
                        </div>
                    </Panel>
                    <Panel title="Monthly statements" sample flush>
                        <ul className="divide-y divide-line">
                            {months.map((month) => (
                                <li
                                    key={month.label}
                                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5"
                                >
                                    <span className="min-w-0">
                                        <span className="block font-semibold">
                                            {month.label}
                                        </span>
                                        <span className="block text-xs text-muted-ink">
                                            {month.orders} orders · gross{' '}
                                            {money(month.gross)}
                                        </span>
                                    </span>
                                    <span className="flex shrink-0 items-center gap-3">
                                        <strong>{money(month.net)}</strong>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                previewToast(
                                                    'Monthly statements',
                                                )
                                            }
                                            className="min-h-11 px-2 font-semibold text-brand"
                                        >
                                            Download
                                        </button>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>
            )}

            <ConfirmDialog
                open={withdraw}
                onClose={() => setWithdraw(false)}
                title="Request a withdrawal"
                description={`This is a preview, so no money moves. You would receive ${money(balances.available)} at ${payoutDestination}.`}
                confirm="Request withdrawal"
                onConfirm={() => previewToast('Withdrawals')}
            />

            {detail && (
                <ConfirmDialog
                    open
                    onClose={() => setDetail(null)}
                    title={detail.ref}
                    description={`${detail.type} · ${dateOnly.format(new Date(detail.date))}`}
                    confirm={detail.orderNumber ? 'Open the order' : 'Close'}
                    onConfirm={() =>
                        detail.orderNumber && openOrder(detail.orderNumber)
                    }
                >
                    <dl className="divide-y divide-line text-sm">
                        <div className="flex justify-between py-2">
                            <dt className="text-muted-ink">Gross</dt>
                            <dd className="font-semibold">
                                {money(detail.gross)}
                            </dd>
                        </div>
                        <div className="flex justify-between py-2">
                            <dt className="text-muted-ink">
                                Charges and discounts
                            </dt>
                            <dd className="font-semibold">
                                {detail.deductions
                                    ? money(detail.deductions)
                                    : '—'}
                            </dd>
                        </div>
                        <div className="flex justify-between py-2">
                            <dt className="text-muted-ink">Net</dt>
                            <dd className="font-bold">{money(detail.net)}</dd>
                        </div>
                        <div className="flex justify-between py-2">
                            <dt className="text-muted-ink">Settlement</dt>
                            <dd>
                                <SettlementPill value={detail.settlement} />
                            </dd>
                        </div>
                        {detail.orderNumber && (
                            <div className="flex items-center justify-between py-2">
                                <dt className="text-muted-ink">Order</dt>
                                <dd className="flex items-center gap-1 font-semibold">
                                    {detail.orderNumber}
                                    <CopyButton
                                        text={detail.orderNumber}
                                        iconOnly
                                        label="Copy order number"
                                    />
                                </dd>
                            </div>
                        )}
                        {detail.orderNumber &&
                            orderByNumber[detail.orderNumber] && (
                                <div className="flex justify-between py-2">
                                    <dt className="text-muted-ink">Payment</dt>
                                    <dd>
                                        {
                                            orderByNumber[detail.orderNumber]
                                                .paymentMethod
                                        }
                                    </dd>
                                </div>
                            )}
                    </dl>
                </ConfirmDialog>
            )}
        </div>
    );
}
