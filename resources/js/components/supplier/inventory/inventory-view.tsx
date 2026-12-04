import {
    AlertTriangle,
    Boxes,
    Clock,
    Handshake,
    PackageX,
    Plus,
    Replace,
    TrendingDown,
    TrendingUp,
    Wallet,
    Warehouse,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
    dateOnly,
    DemoNotice,
    EmptyPanel,
    fieldClass,
    Metric,
    MoreButton,
    outlineButton,
    Panel,
    Pill,
    primaryButton,
    SearchField,
    SelectField,
    Tabs,
    useMore,
} from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ordersIn,
    periodFor,
    productStats,
    reservedUnits,
    stockState,
    stockValue,
} from '@/data/supplier/business-stats';
import type { StockState } from '@/data/supplier/business-stats';
import {
    addDays,
    lastRestock,
    NOW,
    productById,
    sampleBrokers,
    sampleMovements,
    sampleProducts,
} from '@/data/supplier/business';
import type {
    SampleMovement,
    StockMovementType,
} from '@/data/supplier/business';
import { compactMoney } from '@/components/workspace/ui';

type Row = {
    key: string;
    productId: string;
    name: string;
    image: string;
    sku: string;
    variation: string;
    total: number;
    reserved: number;
    available: number;
    threshold: number;
    state: StockState;
    updated: Date;
    promoted: number;
};

const stateInfo: Record<
    StockState,
    { label: string; tone: 'green' | 'amber' | 'red' }
> = {
    ok: { label: 'In stock', tone: 'green' },
    low: { label: 'Low stock', tone: 'amber' },
    out: { label: 'Out of stock', tone: 'red' },
};

const adjustmentTypes: {
    value: StockMovementType;
    label: string;
    sign: 1 | -1 | 0;
}[] = [
    { value: 'Restock', label: 'Restock: new stock arrived', sign: 1 },
    { value: 'Adjustment', label: 'Correction: set the right count', sign: 0 },
    { value: 'Damaged', label: 'Damaged: remove from stock', sign: -1 },
    { value: 'Lost', label: 'Lost: remove from stock', sign: -1 },
];

export default function InventoryView() {
    const [tab, setTab] = useState<
        'stock' | 'movements' | 'shared' | 'insights'
    >('stock');
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
    const [status, setStatus] = useState('all');
    const [broker, setBroker] = useState('all');
    const [moveType, setMoveType] = useState('all');
    const [adjusting, setAdjusting] = useState<Row | null>(null);
    // Changes made in this visit only: nothing is saved.
    const [deltas, setDeltas] = useState<Record<string, number>>({});
    const [thresholds, setThresholds] = useState<Record<string, number>>({});
    const [session, setSession] = useState<SampleMovement[]>([]);

    const rows = useMemo<Row[]>(() => {
        const list: Row[] = [];

        for (const item of sampleProducts.filter(
            (entry) => entry.status !== 'archived',
        )) {
            const onHand = Math.max(item.onHand + (deltas[item.id] ?? 0), 0);
            const threshold = thresholds[item.id] ?? item.threshold;
            const promoted = sampleBrokers.filter(
                (entry) =>
                    entry.status === 'active' &&
                    entry.promotes.includes(item.id),
            ).length;
            const updated = lastRestock(item.id)
                ? new Date(lastRestock(item.id)!.date)
                : addDays(NOW, -item.updatedDaysAgo);
            const parts = item.variants.length ? item.variants : [undefined];
            let left = onHand;

            parts.forEach((variant, index) => {
                const share = variant
                    ? index === parts.length - 1
                        ? left
                        : Math.round(onHand * variant.share)
                    : onHand;

                left -= variant ? share : 0;

                const reserved = Math.min(
                    reservedUnits(item.id, variant?.label),
                    share,
                );
                const available = Math.max(share - reserved, 0);

                list.push({
                    key: `${item.id}-${variant?.label ?? 'one'}`,
                    productId: item.id,
                    name: item.name,
                    image: item.image,
                    sku: variant?.sku ?? item.sku,
                    variation: variant?.label ?? '—',
                    total: share,
                    reserved,
                    available,
                    threshold: variant
                        ? Math.max(1, Math.round(threshold * variant.share))
                        : threshold,
                    state: stockState(
                        available,
                        variant
                            ? Math.max(1, Math.round(threshold * variant.share))
                            : threshold,
                    ),
                    updated,
                    promoted,
                });
            });
        }

        return list;
    }, [deltas, thresholds]);

    const totals = useMemo(() => {
        const value = stockValue();

        return {
            units: rows.reduce((sum, row) => sum + row.total, 0),
            available: rows.reduce((sum, row) => sum + row.available, 0),
            reserved: rows.reduce((sum, row) => sum + row.reserved, 0),
            low: rows.filter((row) => row.state === 'low').length,
            out: rows.filter((row) => row.state === 'out').length,
            ...value,
        };
    }, [rows]);

    const filtered = rows.filter((row) => {
        const item = productById[row.productId];
        const needle = search.trim().toLowerCase();

        return (
            (!needle ||
                `${row.name} ${row.sku} ${row.variation}`
                    .toLowerCase()
                    .includes(needle)) &&
            (category === 'all' || item.category === category) &&
            (status === 'all' || row.state === status) &&
            (broker === 'all' ||
                (broker === 'promoted' ? row.promoted > 0 : row.promoted === 0))
        );
    });
    const more = useMore(filtered, 12);

    const movements = [...session, ...sampleMovements].filter(
        (entry) => moveType === 'all' || entry.type === moveType,
    );
    const movementsMore = useMore(movements, 15);

    const period = periodFor('30d');
    const month = productStats(ordersIn(period), 30);
    const fast = month
        .filter((row) => row.units > 0)
        .sort((a, b) => b.units - a.units)
        .slice(0, 4);
    const slow = month
        .filter(
            (row) =>
                productById[row.id].status === 'active' &&
                productById[row.id].onHand > 0,
        )
        .sort((a, b) => a.units - b.units)
        .slice(0, 4);
    const restockNeeded = rows
        .filter((row) => row.state !== 'ok')
        .sort((a, b) => a.available - b.available);
    const restocked = sampleMovements
        .filter((entry) => entry.type === 'Restock')
        .slice(0, 5);

    const apply = (
        row: Row,
        type: StockMovementType,
        quantity: number,
        reason: string,
        newThreshold: number,
    ) => {
        const info = adjustmentTypes.find((entry) => entry.value === type)!;
        const change =
            info.sign === 0 ? quantity - row.total : info.sign * quantity;

        setDeltas((current) => ({
            ...current,
            [row.productId]: (current[row.productId] ?? 0) + change,
        }));
        setThresholds((current) => ({
            ...current,
            [row.productId]: newThreshold,
        }));
        setSession((current) => [
            {
                id: `new-${Date.now()}`,
                date: new Date().toISOString(),
                productId: row.productId,
                type,
                qty: change,
                balanceAfter: row.total + change,
                reason,
                by: 'You (this visit)',
            },
            ...current,
        ]);
        toast.success(
            `${row.name}: ${change >= 0 ? '+' : ''}${change} units recorded. This is a preview, so it is not saved.`,
        );
    };

    return (
        <div className="space-y-4">
            <DemoNotice>
                Stock figures are examples. Changes you make here show on this
                page only while it is open, and are not saved. To change real
                stock today, edit the product.
            </DemoNotice>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                <Metric
                    icon={Boxes}
                    label="Total units"
                    value={totals.units.toLocaleString('en-UG')}
                    hint="On your shelves"
                />
                <Metric
                    icon={Warehouse}
                    tone="bg-green-50 text-green-700"
                    label="Available"
                    value={totals.available.toLocaleString('en-UG')}
                    hint="Can still be sold"
                />
                <Metric
                    icon={Clock}
                    tone="bg-sky-50 text-sky-700"
                    label="Reserved"
                    value={totals.reserved}
                    hint="Promised to open orders"
                />
                <Metric
                    icon={AlertTriangle}
                    tone="bg-amber-50 text-amber-700"
                    label="Low stock"
                    value={totals.low}
                    hint="At or below the alert level"
                    onClick={() => {
                        setStatus('low');
                        setTab('stock');
                    }}
                />
                <Metric
                    icon={PackageX}
                    tone="bg-red-50 text-red-700"
                    label="Out of stock"
                    value={totals.out}
                    hint="Nothing left to sell"
                    onClick={() => {
                        setStatus('out');
                        setTab('stock');
                    }}
                />
                <Metric
                    icon={Wallet}
                    tone="bg-indigo-50 text-indigo-700"
                    label="Stock value"
                    value={compactMoney(totals.retail)}
                    hint={`At selling prices. Cost price: ${compactMoney(totals.cost)}.`}
                />
            </div>

            <Tabs
                label="Inventory sections"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'stock', label: 'Stock' },
                    { id: 'movements', label: 'Movement history' },
                    { id: 'shared', label: 'Shared with brokers' },
                    { id: 'insights', label: 'Insights' },
                ]}
            />

            {tab === 'stock' && (
                <div className="space-y-4">
                    <Panel>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <SelectField
                                label="Category"
                                value={category}
                                onChange={setCategory}
                                options={[
                                    { value: 'all', label: 'All categories' },
                                    { value: 'gadget', label: 'Electronics' },
                                    {
                                        value: 'home-living',
                                        label: 'Home & Living',
                                    },
                                    {
                                        value: 'tools-hardware',
                                        label: 'Tools & Hardware',
                                    },
                                ]}
                            />
                            <SelectField
                                label="Stock status"
                                value={status}
                                onChange={setStatus}
                                options={[
                                    { value: 'all', label: 'All' },
                                    { value: 'ok', label: 'In stock' },
                                    { value: 'low', label: 'Low stock' },
                                    { value: 'out', label: 'Out of stock' },
                                ]}
                            />
                            <SelectField
                                label="Brokers"
                                value={broker}
                                onChange={setBroker}
                                options={[
                                    { value: 'all', label: 'All products' },
                                    {
                                        value: 'promoted',
                                        label: 'Promoted by brokers',
                                    },
                                    { value: 'none', label: 'Not promoted' },
                                ]}
                            />
                        </div>
                        <div className="mt-3">
                            <SearchField
                                value={search}
                                onChange={setSearch}
                                placeholder="Search name, SKU or variation"
                                className="sm:max-w-md"
                            />
                        </div>
                    </Panel>

                    {filtered.length === 0 ? (
                        <EmptyPanel icon={Boxes} title="Nothing matches">
                            Try clearing a filter.
                        </EmptyPanel>
                    ) : (
                        <>
                            <div className="hidden overflow-hidden rounded-2xl border border-line bg-white lg:block">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                        <tr>
                                            <th className="px-4 py-3">
                                                Product
                                            </th>
                                            <th className="px-3 py-3">
                                                Variation
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Total
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Reserved
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Available
                                            </th>
                                            <th className="px-3 py-3 text-right">
                                                Alert at
                                            </th>
                                            <th className="px-3 py-3">
                                                Status
                                            </th>
                                            <th className="px-3 py-3">
                                                Updated
                                            </th>
                                            <th className="px-4 py-3">
                                                <span className="sr-only">
                                                    Actions
                                                </span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {more.visible.map((row) => (
                                            <tr
                                                key={row.key}
                                                className="hover:bg-page/50"
                                            >
                                                <td className="px-4 py-2.5">
                                                    <div className="flex items-center gap-3">
                                                        <img
                                                            src={row.image}
                                                            alt=""
                                                            className="h-11 w-11 shrink-0 rounded-lg bg-page object-contain p-1"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="max-w-[15rem] truncate font-medium">
                                                                {row.name}
                                                            </p>
                                                            <p className="text-xs text-muted-ink">
                                                                SKU {row.sku}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {row.variation}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {row.total}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    {row.reserved}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {row.available}
                                                </td>
                                                <td className="px-3 py-2.5 text-right text-muted-ink">
                                                    {row.threshold}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <Pill
                                                        tone={
                                                            stateInfo[row.state]
                                                                .tone
                                                        }
                                                    >
                                                        {
                                                            stateInfo[row.state]
                                                                .label
                                                        }
                                                    </Pill>
                                                </td>
                                                <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted-ink">
                                                    {dateOnly.format(
                                                        row.updated,
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setAdjusting(row)
                                                        }
                                                        className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-light"
                                                    >
                                                        Adjust
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ul className="space-y-3 lg:hidden">
                                {more.visible.map((row) => (
                                    <li
                                        key={row.key}
                                        className="rounded-2xl border border-line bg-white p-3 sm:p-4"
                                    >
                                        <div className="flex items-start gap-3">
                                            <img
                                                src={row.image}
                                                alt=""
                                                className="h-14 w-14 shrink-0 rounded-lg bg-page object-contain p-1"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold">
                                                    {row.name}
                                                </p>
                                                <p className="text-xs text-muted-ink">
                                                    SKU {row.sku}
                                                    {row.variation !== '—' &&
                                                        ` · ${row.variation}`}
                                                </p>
                                                <div className="mt-1">
                                                    <Pill
                                                        tone={
                                                            stateInfo[row.state]
                                                                .tone
                                                        }
                                                    >
                                                        {
                                                            stateInfo[row.state]
                                                                .label
                                                        }
                                                    </Pill>
                                                </div>
                                            </div>
                                        </div>
                                        <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Total
                                                </dt>
                                                <dd className="font-bold">
                                                    {row.total}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Reserved
                                                </dt>
                                                <dd className="font-bold">
                                                    {row.reserved}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Available
                                                </dt>
                                                <dd className="font-bold">
                                                    {row.available}
                                                </dd>
                                            </div>
                                        </dl>
                                        <button
                                            type="button"
                                            onClick={() => setAdjusting(row)}
                                            className={`${outlineButton} mt-3 w-full`}
                                        >
                                            <Replace
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />
                                            Adjust stock
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <MoreButton more={more} />
                        </>
                    )}
                </div>
            )}

            {tab === 'movements' && (
                <div className="space-y-3">
                    <div className="max-w-xs">
                        <SelectField
                            label="Type"
                            value={moveType}
                            onChange={setMoveType}
                            options={[
                                { value: 'all', label: 'All movements' },
                                ...(
                                    [
                                        'Sale',
                                        'Restock',
                                        'Damaged',
                                        'Lost',
                                        'Adjustment',
                                    ] as const
                                ).map((value) => ({ value, label: value })),
                            ]}
                        />
                    </div>
                    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                        {movementsMore.visible.map((entry) => (
                            <li
                                key={entry.id}
                                className="flex items-start gap-3 px-4 py-3"
                            >
                                <span
                                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${entry.qty >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                                >
                                    {entry.qty >= 0 ? (
                                        <TrendingUp
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    ) : (
                                        <TrendingDown
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    )}
                                </span>
                                <div className="min-w-0 flex-1 text-sm">
                                    <p className="font-semibold">
                                        {entry.type}: {entry.qty > 0 ? '+' : ''}
                                        {entry.qty} ·{' '}
                                        {productById[entry.productId].name}
                                    </p>
                                    <p className="text-muted-ink">
                                        {entry.reason}
                                        {entry.reference &&
                                            ` · ${entry.reference}`}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {dateOnly.format(new Date(entry.date))}{' '}
                                        · by {entry.by} · balance{' '}
                                        {entry.balanceAfter}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <MoreButton more={movementsMore} />
                </div>
            )}

            {tab === 'shared' && (
                <div className="space-y-3">
                    <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900">
                        Brokers do not hold their own stock. Everything they
                        sell comes from the same units you see here, so a broker
                        order reserves your stock too.
                    </p>
                    <ul className="space-y-3">
                        {sampleProducts
                            .filter((entry) => entry.status === 'active')
                            .map((item) => {
                                const brokers = sampleBrokers.filter(
                                    (entry) =>
                                        entry.status === 'active' &&
                                        entry.promotes.includes(item.id),
                                );
                                const direct = reservedUnits(
                                    item.id,
                                    undefined,
                                    'direct',
                                );
                                const viaBroker = reservedUnits(
                                    item.id,
                                    undefined,
                                    'broker',
                                );
                                const sold = productStats(
                                    ordersIn(period),
                                    30,
                                ).find((row) => row.id === item.id);
                                const onHand = Math.max(
                                    item.onHand + (deltas[item.id] ?? 0),
                                    0,
                                );

                                return (
                                    <li
                                        key={item.id}
                                        className="rounded-2xl border border-line bg-white p-3 sm:p-4"
                                    >
                                        <div className="flex items-start gap-3">
                                            <img
                                                src={item.image}
                                                alt=""
                                                className="h-12 w-12 shrink-0 rounded-lg bg-page object-contain p-1"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold">
                                                    {item.name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted-ink">
                                                    {brokers.length > 0
                                                        ? `Promoted by ${brokers.length} ${brokers.length === 1 ? 'broker' : 'brokers'}: ${brokers.map((entry) => entry.name.split(' ')[0]).join(', ')}`
                                                        : 'Not promoted by any broker'}
                                                </p>
                                            </div>
                                            {brokers.length > 0 && (
                                                <Pill tone="blue">
                                                    <Handshake
                                                        aria-hidden="true"
                                                        className="mr-1 h-3 w-3"
                                                    />
                                                    Shared
                                                </Pill>
                                            )}
                                        </div>
                                        <dl className="mt-3 grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-5">
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    In stock
                                                </dt>
                                                <dd className="font-bold">
                                                    {onHand}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Reserved (direct)
                                                </dt>
                                                <dd className="font-bold">
                                                    {direct}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Reserved (brokers)
                                                </dt>
                                                <dd className="font-bold">
                                                    {viaBroker}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Remaining
                                                </dt>
                                                <dd className="font-bold">
                                                    {Math.max(
                                                        onHand -
                                                            direct -
                                                            viaBroker,
                                                        0,
                                                    )}
                                                </dd>
                                            </div>
                                            <div className="col-span-2 rounded-lg bg-page py-2 sm:col-span-1">
                                                <dt className="text-xs text-muted-ink">
                                                    Sold, 30 days
                                                </dt>
                                                <dd className="font-bold">
                                                    {sold?.units ?? 0}
                                                    <span className="font-normal text-muted-ink">
                                                        {' '}
                                                        (
                                                        {sold?.brokerUnits ??
                                                            0}{' '}
                                                        via brokers)
                                                    </span>
                                                </dd>
                                            </div>
                                        </dl>
                                    </li>
                                );
                            })}
                    </ul>
                </div>
            )}

            {tab === 'insights' && (
                <div className="grid gap-4 lg:grid-cols-2">
                    <Panel title="Restock needed">
                        {restockNeeded.length === 0 ? (
                            <p className="text-sm text-muted-ink">
                                Everything is well stocked.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line">
                                {restockNeeded.map((row) => (
                                    <li
                                        key={row.key}
                                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                    >
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium">
                                                {row.name}
                                                {row.variation !== '—' &&
                                                    ` · ${row.variation}`}
                                            </span>
                                            <span className="text-xs text-muted-ink">
                                                {row.available} available, alert
                                                at {row.threshold}
                                            </span>
                                        </span>
                                        <Pill tone={stateInfo[row.state].tone}>
                                            {stateInfo[row.state].label}
                                        </Pill>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                    <Panel title="Fast movers, last 30 days">
                        <ul className="divide-y divide-line">
                            {fast.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <img
                                            src={row.image}
                                            alt=""
                                            className="h-9 w-9 rounded-md bg-page object-contain p-0.5"
                                        />
                                        <span className="truncate font-medium">
                                            {row.name}
                                        </span>
                                    </span>
                                    <span className="shrink-0 font-semibold">
                                        {row.units} sold
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                    <Panel title="Slow movers, last 30 days">
                        <ul className="divide-y divide-line">
                            {slow.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <img
                                            src={row.image}
                                            alt=""
                                            className="h-9 w-9 rounded-md bg-page object-contain p-0.5"
                                        />
                                        <span className="truncate font-medium">
                                            {row.name}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-muted-ink">
                                        {row.units} sold ·{' '}
                                        {productById[row.id].onHand} in stock
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                    <Panel title="Recently restocked">
                        <ul className="divide-y divide-line">
                            {restocked.map((entry) => (
                                <li
                                    key={entry.id}
                                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                >
                                    <span className="min-w-0 truncate font-medium">
                                        {productById[entry.productId].name}
                                    </span>
                                    <span className="shrink-0 text-muted-ink">
                                        +{entry.qty} ·{' '}
                                        {dateOnly.format(new Date(entry.date))}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </div>
            )}

            {adjusting && (
                <AdjustDialog
                    row={adjusting}
                    onClose={() => setAdjusting(null)}
                    onApply={apply}
                />
            )}
        </div>
    );
}

function AdjustDialog({
    row,
    onClose,
    onApply,
}: {
    row: Row;
    onClose: () => void;
    onApply: (
        row: Row,
        type: StockMovementType,
        quantity: number,
        reason: string,
        threshold: number,
    ) => void;
}) {
    const [type, setType] = useState<StockMovementType>('Restock');
    const [quantity, setQuantity] = useState('');
    const [reason, setReason] = useState('');
    const [threshold, setThreshold] = useState(
        String(productById[row.productId].threshold),
    );
    const info = adjustmentTypes.find((entry) => entry.value === type)!;
    const qty = Number(quantity);
    const invalid =
        !quantity ||
        qty < 0 ||
        !Number.isInteger(qty) ||
        (info.sign === -1 && qty > row.total) ||
        reason.trim().length < 3;
    const after = info.sign === 0 ? qty : row.total + info.sign * qty;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Adjust stock</DialogTitle>
                    <DialogDescription>
                        {row.name}
                        {row.variation !== '—' && ` · ${row.variation}`}. Now{' '}
                        {row.total} in stock. Every change needs a reason and is
                        kept in the movement history.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                    <label className="block text-sm font-medium">
                        What happened?
                        <select
                            value={type}
                            onChange={(event) =>
                                setType(event.target.value as StockMovementType)
                            }
                            className={`${fieldClass} mt-1`}
                        >
                            {adjustmentTypes.map((entry) => (
                                <option key={entry.value} value={entry.value}>
                                    {entry.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block text-sm font-medium">
                        {info.sign === 0 ? 'Correct count' : 'Number of units'}
                        <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={quantity}
                            onChange={(event) =>
                                setQuantity(event.target.value)
                            }
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Reason
                        <input
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="For example: delivery from the supplier"
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Warn me when available stock reaches
                        <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={threshold}
                            onChange={(event) =>
                                setThreshold(event.target.value)
                            }
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    {quantity && !invalid && (
                        <p className="rounded-lg bg-page px-3 py-2 text-sm">
                            Stock will go from <strong>{row.total}</strong> to{' '}
                            <strong>{after}</strong>.
                        </p>
                    )}
                    {info.sign === -1 && qty > row.total && (
                        <p className="text-sm text-red-700">
                            You cannot remove more than the {row.total} in
                            stock.
                        </p>
                    )}
                </div>
                <DialogFooter className="gap-2 sm:gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className={outlineButton}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={invalid}
                        onClick={() => {
                            onApply(
                                row,
                                type,
                                qty,
                                reason.trim(),
                                Math.max(0, Number(threshold) || 0),
                            );
                            onClose();
                        }}
                        className={`${primaryButton} disabled:opacity-50`}
                    >
                        <Plus aria-hidden="true" className="h-4 w-4" />
                        Record change
                    </button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
