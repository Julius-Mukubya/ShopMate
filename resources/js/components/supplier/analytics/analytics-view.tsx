import { AlertTriangle, BarChart3, Banknote, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { AreaChart, RankBars } from '@/components/supplier/charts';
import { useCentre } from '@/components/supplier/centre-api';
import {
    EmptyPanel,
    fieldClass,
    Metric,
    Panel,
    shortMoney,
} from '@/components/supplier/kit';
import { money } from '@/lib/shop';

type Data = {
    days: number;
    series: { date: string; orders: number; gross: number; net: number }[];
    totals: { orders: number; paid: number; gross: number; net: number };
    byStatus: Record<string, number>;
    top: { name: string; units: number; net: number }[];
};

const statusText: Record<string, string> = {
    pending_payment: 'Waiting for payment',
    processing: 'Being prepared',
    shipped: 'On the way',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    needs_attention: 'Needs attention',
    disputed: 'Disputed',
};

/** Sales for this shop, counted from its own orders. */
export default function AnalyticsView() {
    const [days, setDays] = useState(30);
    const { data, error } = useCentre<Data>(
        `/seller/centre/analytics?days=${days}`,
    );

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Analytics could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading analytics…</p>;
    }

    return (
        <div className="space-y-4">
            <label className="block text-sm font-medium sm:max-w-48">
                Period
                <select
                    value={days}
                    onChange={(event) => setDays(Number(event.target.value))}
                    className={`${fieldClass} mt-1`}
                >
                    <option value={7}>Last 7 days</option>
                    <option value={30}>Last 30 days</option>
                    <option value={90}>Last 90 days</option>
                </select>
            </label>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric
                    icon={ShoppingBag}
                    label="Orders placed"
                    value={data.totals.orders}
                />
                <Metric
                    icon={ShoppingBag}
                    tone="bg-green-50 text-green-700"
                    label="Paid orders"
                    value={data.totals.paid}
                />
                <Metric
                    icon={Banknote}
                    label="Sales"
                    value={money(data.totals.gross)}
                    hint="Before charges"
                />
                <Metric
                    icon={Banknote}
                    tone="bg-green-50 text-green-700"
                    label="Your earnings"
                    value={money(data.totals.net)}
                />
            </div>

            {data.totals.paid === 0 ? (
                <EmptyPanel
                    icon={BarChart3}
                    title="No paid orders in this period"
                >
                    Charts appear once customers have paid for orders.
                </EmptyPanel>
            ) : (
                <Panel title="Your earnings each day">
                    <AreaChart
                        title="Earnings each day"
                        data={data.series.map((day) => ({
                            label: day.date,
                            value: day.net,
                        }))}
                        format={(value) => money(value)}
                        axisFormat={(value) => `UGX ${shortMoney(value)}`}
                    />
                </Panel>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Best sellers">
                    {data.top.length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            Nothing sold in this period.
                        </p>
                    ) : (
                        <RankBars
                            rows={data.top.map((row) => ({
                                label: row.name,
                                value: row.net,
                                note: `${row.units} sold`,
                            }))}
                            format={(value) => money(value)}
                        />
                    )}
                </Panel>
                <Panel title="Orders by status">
                    {Object.keys(data.byStatus).length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            No orders in this period.
                        </p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {Object.entries(data.byStatus).map(
                                ([status, total]) => (
                                    <li
                                        key={status}
                                        className="flex justify-between py-2"
                                    >
                                        <span>
                                            {statusText[status] ?? status}
                                        </span>
                                        <span className="font-bold">
                                            {total}
                                        </span>
                                    </li>
                                ),
                            )}
                        </ul>
                    )}
                </Panel>
            </div>
        </div>
    );
}
