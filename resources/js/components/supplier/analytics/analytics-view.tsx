import {
    Eye,
    Percent,
    Receipt,
    Repeat,
    ShoppingBag,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AreaChart, RankBars, SplitBar } from '@/components/supplier/charts';
import {
    Change,
    DemoNotice,
    Metric,
    Panel,
    Pill,
    RangeBar,
    shortMoney,
    Tabs,
} from '@/components/supplier/kit';
import {
    brokerStats,
    isSale,
    ordersIn,
    percentChange,
    periodFor,
    previousOf,
    productStats,
    seriesFor,
    summarise,
    traffic,
} from '@/data/supplier/business-stats';
import type { RangeKey } from '@/data/supplier/business-stats';
import { customerById, productById } from '@/data/supplier/business';
import { money } from '@/lib/shop';

export default function AnalyticsView() {
    const [tab, setTab] = useState<
        'overview' | 'products' | 'customers' | 'brokers'
    >('overview');
    const [range, setRange] = useState<RangeKey>('30d');
    const [custom, setCustom] = useState({ from: '', to: '' });
    const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');

    const period = periodFor(range, custom);
    const before = previousOf(period);
    const key = `${period.from.getTime()}-${period.to.getTime()}`;
    const list = useMemo(() => ordersIn(period), [key]);
    const prevList = useMemo(() => ordersIn(before), [key]);
    const now = useMemo(() => summarise(list), [list]);
    const prev = useMemo(() => summarise(prevList), [prevList]);
    const series = useMemo(() => seriesFor(period), [key]);
    const seen = traffic(period, now.sales);
    const seenBefore = traffic(before, prev.sales);
    const products = useMemo(() => productStats(list, period.days), [list]);
    const brokers = useMemo(() => brokerStats(list), [list]);
    const sales = list.filter(isSale);

    const returning = sales.filter(
        (order) => customerById[order.customerId].returning,
    ).length;
    const returningShare = sales.length
        ? Math.round((returning / sales.length) * 100)
        : 0;
    const prevSales = prevList.filter(isSale);
    const prevReturning = prevSales.length
        ? Math.round(
              (prevSales.filter(
                  (order) => customerById[order.customerId].returning,
              ).length /
                  prevSales.length) *
                  100,
          )
        : 0;

    const districts = useMemo(() => {
        const counts: Record<string, number> = {};

        for (const order of sales) {
            const place = customerById[order.customerId].place.district;

            counts[place] = (counts[place] ?? 0) + 1;
        }

        return Object.entries(counts)
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6);
    }, [list]);

    const categories = useMemo(() => {
        const totals: Record<string, number> = {};

        for (const row of products) {
            const name = productById[row.id].categoryLabel;

            totals[name] = (totals[name] ?? 0) + row.revenue;
        }

        return Object.entries(totals)
            .map(([label, value]) => ({ label, value }))
            .filter((row) => row.value > 0)
            .sort((a, b) => b.value - a.value);
    }, [products]);

    const averageViews =
        products.reduce((sum, row) => sum + row.views, 0) /
        Math.max(products.filter((row) => row.views > 0).length, 1);
    const flagged = (row: (typeof products)[number]) =>
        row.views > averageViews && row.units / Math.max(row.views, 1) < 0.012;

    return (
        <div className="space-y-4">
            <DemoNotice>
                The figures are examples drawn from the same sample orders as
                the rest of the Supplier Centre. Customers are only ever shown
                as totals.
            </DemoNotice>
            <RangeBar
                value={range}
                onChange={setRange}
                custom={custom}
                onCustom={setCustom}
            />
            <p className="-mt-2 text-xs text-muted-ink">
                Compared with {period.previousLabel}.
            </p>

            <Tabs
                label="Analytics sections"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'overview', label: 'Overview' },
                    { id: 'products', label: 'Products' },
                    { id: 'customers', label: 'Customers and shop' },
                    { id: 'brokers', label: 'Brokers' },
                ]}
            />

            {tab === 'overview' && (
                <>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Metric
                            icon={Wallet}
                            label="Sales"
                            value={money(now.revenue)}
                            hint="Your price for goods sold"
                        >
                            <Change
                                value={percentChange(now.revenue, prev.revenue)}
                            />
                        </Metric>
                        <Metric
                            icon={ShoppingBag}
                            tone="bg-sky-50 text-sky-700"
                            label="Orders"
                            value={now.sales}
                            hint="Paid and not cancelled"
                        >
                            <Change
                                value={percentChange(now.sales, prev.sales)}
                            />
                        </Metric>
                        <Metric
                            icon={Receipt}
                            tone="bg-indigo-50 text-indigo-700"
                            label="Average order"
                            value={money(now.aov)}
                            hint="Sales divided by orders"
                        >
                            <Change value={percentChange(now.aov, prev.aov)} />
                        </Metric>
                        <Metric
                            icon={TrendingUp}
                            tone="bg-green-50 text-green-700"
                            label="Units sold"
                            value={now.units}
                            hint="Items in those orders"
                        >
                            <Change
                                value={percentChange(now.units, prev.units)}
                            />
                        </Metric>
                        <Metric
                            icon={Eye}
                            tone="bg-amber-50 text-amber-700"
                            label="Product views"
                            value={seen.views.toLocaleString('en-UG')}
                            hint="Times a product page was opened"
                        >
                            <Change
                                value={percentChange(
                                    seen.views,
                                    seenBefore.views,
                                )}
                            />
                        </Metric>
                        <Metric
                            icon={Users}
                            tone="bg-brand-light text-brand"
                            label="Shop visitors"
                            value={seen.visitors.toLocaleString('en-UG')}
                            hint="People who looked at your shop"
                        >
                            <Change
                                value={percentChange(
                                    seen.visitors,
                                    seenBefore.visitors,
                                )}
                            />
                        </Metric>
                        <Metric
                            icon={Percent}
                            tone="bg-red-50 text-red-700"
                            label="Conversion"
                            value={`${seen.conversion}%`}
                            hint="Visitors who bought"
                        >
                            <Change
                                value={
                                    Math.round(
                                        (seen.conversion -
                                            seenBefore.conversion) *
                                            10,
                                    ) / 10
                                }
                                suffix=" pts"
                            />
                        </Metric>
                        <Metric
                            icon={Repeat}
                            tone="bg-sky-50 text-sky-700"
                            label="Returning customers"
                            value={`${returningShare}%`}
                            hint="Orders from people who bought before"
                        >
                            <Change
                                value={returningShare - prevReturning}
                                suffix=" pts"
                            />
                        </Metric>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-3">
                        <Panel
                            title="Sales over time"
                            sample
                            className="xl:col-span-2"
                            action={
                                <div
                                    role="radiogroup"
                                    aria-label="Chart"
                                    className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line"
                                >
                                    {(
                                        [
                                            ['revenue', 'Sales'],
                                            ['orders', 'Orders'],
                                        ] as const
                                    ).map(([id, text]) => (
                                        <button
                                            key={id}
                                            type="button"
                                            role="radio"
                                            aria-checked={metric === id}
                                            onClick={() => setMetric(id)}
                                            className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${metric === id ? 'bg-brand text-white' : 'text-slate-600 hover:bg-page'}`}
                                        >
                                            {text}
                                        </button>
                                    ))}
                                </div>
                            }
                        >
                            <AreaChart
                                title={
                                    metric === 'revenue'
                                        ? 'Sales over time'
                                        : 'Orders over time'
                                }
                                data={series.map((point) => ({
                                    label: point.label,
                                    value: point[metric],
                                }))}
                                format={(value) =>
                                    metric === 'revenue'
                                        ? money(value)
                                        : `${value} orders`
                                }
                                axisFormat={(value) =>
                                    metric === 'revenue'
                                        ? shortMoney(value)
                                        : String(Math.round(value))
                                }
                            />
                        </Panel>
                        <div className="space-y-4">
                            <Panel title="By channel" sample>
                                <SplitBar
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
                                />
                                <ul className="mt-3 space-y-1.5 text-sm">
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
                            </Panel>
                            <Panel title="By category" sample>
                                <RankBars
                                    rows={categories}
                                    format={shortMoney}
                                />
                            </Panel>
                        </div>
                    </div>
                </>
            )}

            {tab === 'products' && (
                <Panel title="Product performance" sample flush>
                    <div className="hidden overflow-x-auto lg:block">
                        <table className="w-full text-left text-sm">
                            <thead className="border-y border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                <tr>
                                    <th className="px-5 py-3">Product</th>
                                    <th className="px-3 py-3 text-right">
                                        Views
                                    </th>
                                    <th className="px-3 py-3 text-right">
                                        Units
                                    </th>
                                    <th className="px-3 py-3 text-right">
                                        Sales
                                    </th>
                                    <th className="px-3 py-3 text-right">
                                        Buy rate
                                    </th>
                                    <th className="px-5 py-3">Note</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {products
                                    .filter(
                                        (row) =>
                                            productById[row.id].status !==
                                            'archived',
                                    )
                                    .map((row) => (
                                        <tr key={row.id}>
                                            <td className="px-5 py-2.5">
                                                <div className="flex items-center gap-3">
                                                    <img
                                                        src={row.image}
                                                        alt=""
                                                        className="h-10 w-10 shrink-0 rounded-lg bg-page object-contain p-1"
                                                    />
                                                    <span className="max-w-[16rem] truncate font-medium">
                                                        {row.name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-2.5 text-right">
                                                {row.views.toLocaleString(
                                                    'en-UG',
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-right">
                                                {row.units}
                                            </td>
                                            <td className="px-3 py-2.5 text-right font-semibold">
                                                {money(row.revenue)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right">
                                                {row.views
                                                    ? `${((row.units / row.views) * 100).toFixed(1)}%`
                                                    : '—'}
                                            </td>
                                            <td className="px-5 py-2.5">
                                                {flagged(row) && (
                                                    <Pill tone="amber">
                                                        Many views, few buyers
                                                    </Pill>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                    <ul className="divide-y divide-line lg:hidden">
                        {products
                            .filter(
                                (row) =>
                                    productById[row.id].status !== 'archived',
                            )
                            .map((row) => (
                                <li key={row.id} className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <img
                                            src={row.image}
                                            alt=""
                                            className="h-11 w-11 shrink-0 rounded-lg bg-page object-contain p-1"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold">
                                                {row.name}
                                            </p>
                                            <p className="text-xs text-muted-ink">
                                                {row.views.toLocaleString(
                                                    'en-UG',
                                                )}{' '}
                                                views · {row.units} sold
                                            </p>
                                        </div>
                                        <p className="shrink-0 text-sm font-bold">
                                            {shortMoney(row.revenue)}
                                        </p>
                                    </div>
                                    {flagged(row) && (
                                        <div className="mt-1.5">
                                            <Pill tone="amber">
                                                Many views, few buyers
                                            </Pill>
                                        </div>
                                    )}
                                </li>
                            ))}
                    </ul>
                    <p className="px-5 py-3 text-xs text-muted-ink">
                        Buy rate is units sold divided by views. Products with
                        plenty of views but few buyers may need better photos, a
                        clearer price or a fuller description.
                    </p>
                </Panel>
            )}

            {tab === 'customers' && (
                <div className="grid gap-4 lg:grid-cols-2">
                    <Panel title="New and returning customers" sample>
                        <SplitBar
                            segments={[
                                {
                                    label: 'Returning',
                                    value: returning,
                                    color: '#082763',
                                },
                                {
                                    label: 'New',
                                    value: sales.length - returning,
                                    color: '#009afa',
                                },
                            ]}
                        />
                        <ul className="mt-3 space-y-1.5 text-sm">
                            <li className="flex justify-between">
                                <span>
                                    <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#082763]" />
                                    Returning
                                </span>
                                <strong>{returning} orders</strong>
                            </li>
                            <li className="flex justify-between">
                                <span>
                                    <i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#009afa]" />
                                    New
                                </span>
                                <strong>
                                    {sales.length - returning} orders
                                </strong>
                            </li>
                        </ul>
                    </Panel>
                    <Panel title="Where orders go" sample>
                        <RankBars
                            rows={districts}
                            format={(value) => `${value} orders`}
                        />
                    </Panel>
                    <Panel title="Shop visits" sample className="lg:col-span-2">
                        <dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                            {[
                                [
                                    'Visitors',
                                    seen.visitors.toLocaleString('en-UG'),
                                ],
                                [
                                    'Product views',
                                    seen.views.toLocaleString('en-UG'),
                                ],
                                ['Orders', String(now.sales)],
                                ['Conversion', `${seen.conversion}%`],
                            ].map(([name, value]) => (
                                <div
                                    key={name}
                                    className="rounded-xl bg-page py-3"
                                >
                                    <dt className="text-xs text-muted-ink">
                                        {name}
                                    </dt>
                                    <dd className="text-lg font-bold">
                                        {value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <p className="mt-3 text-xs text-muted-ink">
                            Only totals are shown. Names, phone numbers and
                            addresses of individual customers are never part of
                            analytics.
                        </p>
                    </Panel>
                </div>
            )}

            {tab === 'brokers' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Metric
                            icon={Users}
                            label="Active brokers"
                            value={brokers.length}
                        />
                        <Metric
                            icon={ShoppingBag}
                            tone="bg-sky-50 text-sky-700"
                            label="Broker orders"
                            value={now.brokerOrders}
                            hint={`${now.sales ? Math.round((now.brokerOrders / now.sales) * 100) : 0}% of all orders`}
                        />
                        <Metric
                            icon={Wallet}
                            tone="bg-green-50 text-green-700"
                            label="Your sales via brokers"
                            value={money(now.broker)}
                            hint="Your price only"
                        />
                        <Metric
                            icon={Receipt}
                            tone="bg-amber-50 text-amber-700"
                            label="Brokers who sold"
                            value={
                                brokers.filter((row) => row.orders > 0).length
                            }
                            hint={`of ${brokers.length} active`}
                        />
                    </div>
                    <Panel title="Broker performance" sample flush>
                        <ul className="divide-y divide-line">
                            {brokers.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm sm:px-5"
                                >
                                    <span className="min-w-0">
                                        <span className="block font-semibold">
                                            {row.name}
                                        </span>
                                        <span className="block truncate text-xs text-muted-ink">
                                            {row.shop}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-right">
                                        <span className="block font-bold">
                                            {money(row.revenue)}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {row.orders} orders · {row.units}{' '}
                                            units
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>
            )}
        </div>
    );
}
