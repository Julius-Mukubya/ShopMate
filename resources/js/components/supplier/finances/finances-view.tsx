import { AlertTriangle, Banknote, Clock, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useCentre } from '@/components/supplier/centre-api';
import {
    dateOnly,
    EmptyPanel,
    Metric,
    Panel,
    Pill,
    Tabs,
} from '@/components/supplier/kit';
import { money } from '@/lib/shop';

type Data = {
    balance: {
        earned: string;
        available: string;
        paid: string;
        payable: string;
        /** Cash your own cash on delivery orders took in. You hold it; Aire does not. */
        cash_collected: string;
        /** What cash on delivery orders will earn once the commission and broker payment policies are approved. */
        cod_on_hold: string;
    };
    entries: {
        id: number;
        at: string | null;
        order: string | null;
        type: string;
        amount: number;
        availableAt: string | null;
        memo: string | null;
        cash: boolean;
    }[];
    settlements: {
        status: string;
        cash: boolean;
        orders: number;
        amount: number;
    }[];
    payoutsEnabled: boolean;
    releaseDays: number | null;
    payouts: {
        id: number;
        amount: number;
        method: string;
        status: string;
        at: string | null;
    }[];
    unrecordedOrders: number;
};

const entryLabels: Record<string, string> = {
    sale_earning: 'Sale',
    refund: 'Refund',
    reversal: 'Correction',
};

const settlementLabels: Record<string, string> = {
    held: 'Held until Aire releases them',
    released: 'Released',
    refunded: 'Refunded',
};

/** What the shop has earned, read from the earnings ledger that Finance also uses. */
export default function FinancesView() {
    const { data, error } = useCentre<Data>('/seller/centre/finances');
    const [tab, setTab] = useState<'earnings' | 'settlements' | 'payouts'>(
        'earnings',
    );

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Finances could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading finances…</p>;
    }

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric
                    icon={Wallet}
                    label="Earned (money Aire holds)"
                    value={money(data.balance.earned)}
                />
                <Metric
                    icon={Clock}
                    tone="bg-amber-50 text-amber-700"
                    label="Waiting to be released"
                    value={money(
                        Number(data.balance.earned) -
                            Number(data.balance.available),
                    )}
                    hint="Aire releases earnings after checks"
                />
                <Metric
                    icon={Banknote}
                    tone="bg-green-50 text-green-700"
                    label="Available"
                    value={money(data.balance.available)}
                />
                <Metric
                    icon={Banknote}
                    label="Paid out"
                    value={money(data.balance.paid)}
                />
            </div>

            {(Number(data.balance.cash_collected) > 0 ||
                Number(data.balance.cod_on_hold) > 0) && (
                <div className="grid grid-cols-2 gap-3">
                    <Metric
                        icon={Banknote}
                        tone="bg-gray-100 text-gray-700"
                        label="Cash you collected on delivery"
                        value={money(data.balance.cash_collected)}
                        hint="You hold this cash. Aire does not, so it is not a balance."
                    />
                    <Metric
                        icon={Clock}
                        tone="bg-amber-50 text-amber-700"
                        label="Cash order earnings on hold"
                        value={money(data.balance.cod_on_hold)}
                        hint="Not payable until Aire approves how cash orders are settled"
                    />
                </div>
            )}

            {!data.payoutsEnabled && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    Payouts are paused for now. Your earnings are recorded and
                    safe, and nothing needs to be requested.
                </p>
            )}
            {data.unrecordedOrders > 0 && (
                <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                    {data.unrecordedOrders} paid{' '}
                    {data.unrecordedOrders === 1 ? 'order has' : 'orders have'}{' '}
                    no earnings entry yet. Aire will add it, and it will appear
                    here.
                </p>
            )}

            <Tabs
                label="Finances"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'earnings', label: 'Earnings' },
                    { id: 'settlements', label: 'Releases' },
                    { id: 'payouts', label: 'Payouts' },
                ]}
            />

            {tab === 'earnings' && (
                <Panel flush>
                    {data.entries.length === 0 ? (
                        <div className="p-3">
                            <EmptyPanel icon={Wallet} title="No earnings yet">
                                When a customer pays for one of your orders,
                                your share appears here.
                            </EmptyPanel>
                        </div>
                    ) : (
                        <ul className="divide-y divide-line">
                            {data.entries.map((entry) => (
                                <li
                                    key={entry.id}
                                    className="flex items-center gap-3 px-3 py-3 text-sm sm:px-5"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold">
                                            {entryLabels[entry.type] ??
                                                entry.type}
                                            {entry.order
                                                ? ` · ${entry.order}`
                                                : ''}
                                        </p>
                                        <p className="text-xs text-muted-ink">
                                            {entry.at
                                                ? dateOnly.format(
                                                      new Date(entry.at),
                                                  )
                                                : ''}
                                            {entry.memo
                                                ? ` · ${entry.memo}`
                                                : ''}
                                        </p>
                                    </div>
                                    <Pill
                                        tone={
                                            entry.cash
                                                ? 'grey'
                                                : entry.availableAt
                                                  ? 'green'
                                                  : 'amber'
                                        }
                                    >
                                        {entry.cash
                                            ? 'Cash order · on hold'
                                            : entry.availableAt
                                              ? 'Available'
                                              : 'Waiting'}
                                    </Pill>
                                    <p
                                        className={`w-28 text-right font-bold ${entry.amount < 0 ? 'text-red-700' : ''}`}
                                    >
                                        {money(entry.amount)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}

            {tab === 'settlements' && (
                <Panel title="Your orders by release status">
                    {data.settlements.length === 0 ? (
                        <EmptyPanel
                            icon={Clock}
                            title="Nothing to release yet"
                        />
                    ) : (
                        <ul className="divide-y divide-line">
                            {data.settlements.map((row) => (
                                <li
                                    key={`${row.status}-${row.cash}`}
                                    className="flex items-center justify-between gap-3 py-3 text-sm"
                                >
                                    <span className="font-medium">
                                        {row.cash && row.status === 'held'
                                            ? 'Cash orders: on hold until Aire approves how they are settled'
                                            : (settlementLabels[row.status] ??
                                              row.status)}
                                    </span>
                                    <span className="text-muted-ink">
                                        {row.orders}{' '}
                                        {row.orders === 1 ? 'order' : 'orders'}
                                    </span>
                                    <span className="font-bold">
                                        {money(row.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}

            {tab === 'payouts' && (
                <Panel title="Payouts">
                    {data.payouts.length === 0 ? (
                        <EmptyPanel icon={Banknote} title="No payouts yet">
                            Payouts you receive are listed here.
                        </EmptyPanel>
                    ) : (
                        <ul className="divide-y divide-line">
                            {data.payouts.map((payout) => (
                                <li
                                    key={payout.id}
                                    className="flex items-center justify-between gap-3 py-3 text-sm"
                                >
                                    <span>
                                        {payout.method}
                                        <span className="block text-xs text-muted-ink">
                                            {payout.at}
                                        </span>
                                    </span>
                                    <Pill
                                        tone={
                                            payout.status === 'paid'
                                                ? 'green'
                                                : 'amber'
                                        }
                                    >
                                        {payout.status}
                                    </Pill>
                                    <span className="font-bold">
                                        {money(payout.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}
        </div>
    );
}
