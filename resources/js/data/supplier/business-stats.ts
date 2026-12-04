/**
 * SAMPLE figures worked out from the sample business in `business.ts`.
 *
 * Every total here is added up from the same orders, so the overview, orders,
 * stock, finances and analytics pages cannot disagree.
 *
 * What counts as supplier revenue: the supplier's own price for the goods of a
 * paid order that was not cancelled. The broker's markup and the delivery fee
 * belong to other people and are never included.
 */

import {
    addDays,
    createdOf,
    figures,
    NOW,
    productById,
    sampleBrokers,
    sampleOrders,
    sampleProducts,
    startOfDay,
    TODAY,
} from '@/data/supplier/business';
import type { SampleOrder } from '@/data/supplier/business';

export type RangeKey = 'today' | '7d' | '30d' | '90d' | '12m' | 'custom';

export const rangeOptions: { id: RangeKey; label: string; long: string }[] = [
    { id: 'today', label: 'Today', long: 'Today' },
    { id: '7d', label: '7D', long: 'Last 7 days' },
    { id: '30d', label: '30D', long: 'Last 30 days' },
    { id: '90d', label: '90D', long: 'Last 90 days' },
    { id: '12m', label: '12M', long: 'Last 12 months' },
    { id: 'custom', label: 'Custom', long: 'Custom dates' },
];

export type Period = {
    key: RangeKey;
    from: Date;
    /** The first moment after the period. */
    to: Date;
    days: number;
    label: string;
    previousLabel: string;
};

const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const isoDay = iso;

export function periodFor(
    key: RangeKey,
    custom?: { from: string; to: string },
): Period {
    const tomorrow = addDays(TODAY, 1);
    const days = { today: 1, '7d': 7, '30d': 30, '90d': 90, '12m': 365 }[
        key as Exclude<RangeKey, 'custom'>
    ];

    if (key === 'custom' && custom?.from && custom.to) {
        const from = startOfDay(new Date(`${custom.from}T00:00:00`));
        const last = startOfDay(new Date(`${custom.to}T00:00:00`));
        const to = addDays(last < from ? from : last, 1);
        const count = Math.max(
            1,
            Math.round((to.getTime() - from.getTime()) / 86_400_000),
        );

        return {
            key,
            from,
            to,
            days: count,
            label: `${count} selected ${count === 1 ? 'day' : 'days'}`,
            previousLabel: `the ${count} days before`,
        };
    }

    const count = days ?? 30;

    return {
        key,
        from: addDays(tomorrow, -count),
        to: tomorrow,
        days: count,
        label: rangeOptions.find((option) => option.id === key)?.long ?? '',
        previousLabel:
            key === 'today'
                ? 'yesterday'
                : key === '12m'
                  ? 'the year before'
                  : `previous ${count} days`,
    };
}

export const previousOf = (period: Period): Period => ({
    ...period,
    from: addDays(period.from, -period.days),
    to: period.from,
});

export const ordersIn = (period: Pick<Period, 'from' | 'to'>) =>
    sampleOrders.filter((order) => {
        const at = createdOf(order);

        return at >= period.from && at < period.to;
    });

/** A paid order that was not cancelled or refunded: a real sale. */
export const isSale = (order: SampleOrder) =>
    order.payment === 'paid' && order.status !== 'cancelled';

export type Summary = {
    orders: number;
    sales: number;
    units: number;
    revenue: number;
    direct: number;
    broker: number;
    /** Money the supplier keeps after charges and discounts. */
    net: number;
    platformFees: number;
    discounts: number;
    deliveryAdjustments: number;
    refunds: number;
    aov: number;
    cancelled: number;
    brokerOrders: number;
    directOrders: number;
    brokerMarkup: number;
};

export function summarise(list: SampleOrder[]): Summary {
    const result: Summary = {
        orders: list.length,
        sales: 0,
        units: 0,
        revenue: 0,
        direct: 0,
        broker: 0,
        net: 0,
        platformFees: 0,
        discounts: 0,
        deliveryAdjustments: 0,
        refunds: 0,
        aov: 0,
        cancelled: 0,
        brokerOrders: 0,
        directOrders: 0,
        brokerMarkup: 0,
    };

    for (const order of list) {
        const money = figures(order);

        if (order.status === 'cancelled') {
            result.cancelled++;
        }

        if (order.payment === 'refunded') {
            result.refunds += money.base;
        }

        if (!isSale(order)) {
            continue;
        }

        result.sales++;
        result.units += money.units;
        result.revenue += money.base;
        result.net += money.entitlement;
        result.platformFees += money.platformFee;
        result.discounts += order.discount;
        result.brokerMarkup += money.brokerMarkup;

        if (order.channel === 'broker') {
            result.broker += money.base;
            result.brokerOrders++;
        } else {
            result.direct += money.base;
            result.directOrders++;
        }
    }

    result.aov = result.sales ? Math.round(result.revenue / result.sales) : 0;

    return result;
}

export const percentChange = (now: number, before: number) =>
    before === 0 ? 0 : Math.round(((now - before) / before) * 1000) / 10;

export type Bucket = {
    label: string;
    revenue: number;
    orders: number;
    direct: number;
    broker: number;
    net: number;
};

const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];
const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Splits a period into days, weeks or months, whichever reads best. */
export function seriesFor(period: Period): Bucket[] {
    const unit: 'hour' | 'day' | 'week' | 'month' =
        period.days === 1
            ? 'hour'
            : period.days <= 31
              ? 'day'
              : period.days <= 100
                ? 'week'
                : 'month';
    const buckets: { start: Date; end: Date; label: string }[] = [];

    if (unit === 'hour') {
        for (let hour = 0; hour < 24; hour += 3) {
            const start = new Date(period.from.getTime() + hour * 3_600_000);

            buckets.push({
                start,
                end: new Date(start.getTime() + 3 * 3_600_000),
                label: `${String(hour).padStart(2, '0')}:00`,
            });
        }
    } else if (unit === 'day') {
        for (let i = 0; i < period.days; i++) {
            const start = addDays(period.from, i);

            buckets.push({
                start,
                end: addDays(start, 1),
                label:
                    period.days <= 7
                        ? dayNames[start.getDay()]
                        : `${start.getDate()} ${monthNames[start.getMonth()]}`,
            });
        }
    } else if (unit === 'week') {
        for (
            let start = period.from;
            start < period.to;
            start = addDays(start, 7)
        ) {
            buckets.push({
                start,
                end:
                    addDays(start, 7) > period.to
                        ? period.to
                        : addDays(start, 7),
                label: `${start.getDate()} ${monthNames[start.getMonth()]}`,
            });
        }
    } else {
        let cursor = new Date(
            period.from.getFullYear(),
            period.from.getMonth(),
            1,
        );

        while (cursor < period.to) {
            const next = new Date(
                cursor.getFullYear(),
                cursor.getMonth() + 1,
                1,
            );

            buckets.push({
                start: cursor,
                end: next,
                label: monthNames[cursor.getMonth()],
            });
            cursor = next;
        }
    }

    const within = ordersIn(period);

    return buckets.map((bucket) => {
        const list = within.filter((order) => {
            const at = createdOf(order);

            return at >= bucket.start && at < bucket.end;
        });
        const sums = summarise(list);

        return {
            label: bucket.label,
            revenue: sums.revenue,
            orders: list.length,
            direct: sums.direct,
            broker: sums.broker,
            net: sums.net,
        };
    });
}

export type ProductRow = {
    id: string;
    name: string;
    image: string;
    units: number;
    revenue: number;
    orders: number;
    brokerUnits: number;
    views: number;
};

export function productStats(list: SampleOrder[], days: number): ProductRow[] {
    const rows: Record<string, ProductRow> = {};

    for (const item of sampleProducts) {
        rows[item.id] = {
            id: item.id,
            name: item.name,
            image: item.image,
            units: 0,
            revenue: 0,
            orders: 0,
            brokerUnits: 0,
            views: Math.round((item.views * days) / 30),
        };
    }

    for (const order of list.filter(isSale)) {
        for (const line of order.items) {
            const row = rows[line.productId];

            row.units += line.qty;
            row.revenue += line.basePrice * line.qty;
            row.orders++;

            if (order.channel === 'broker') {
                row.brokerUnits += line.qty;
            }
        }
    }

    return Object.values(rows).sort((a, b) => b.revenue - a.revenue);
}

export type BrokerRow = {
    id: string;
    name: string;
    shop: string;
    orders: number;
    revenue: number;
    units: number;
    markup: number;
};

export function brokerStats(list: SampleOrder[]): BrokerRow[] {
    const rows: Record<string, BrokerRow> = {};

    for (const broker of sampleBrokers.filter(
        (entry) => entry.status === 'active',
    )) {
        rows[broker.id] = {
            id: broker.id,
            name: broker.name,
            shop: broker.shop,
            orders: 0,
            revenue: 0,
            units: 0,
            markup: broker.markup,
        };
    }

    for (const order of list.filter(isSale)) {
        if (!order.brokerId || !rows[order.brokerId]) {
            continue;
        }

        const money = figures(order);

        rows[order.brokerId].orders++;
        rows[order.brokerId].revenue += money.base;
        rows[order.brokerId].units += money.units;
    }

    return Object.values(rows).sort((a, b) => b.revenue - a.revenue);
}

export function statusCounts(list: SampleOrder[]) {
    const counts = {
        new: 0,
        processing: 0,
        ready: 0,
        in_transit: 0,
        delivered: 0,
        cancelled: 0,
        attention: 0,
    };

    for (const order of list) {
        counts[order.status]++;
    }

    return counts;
}

/** What the shop's pictures and visitors add up to, from the same orders. */
export function traffic(period: Period, sales: number) {
    const views = sampleProducts.reduce(
        (sum, item) => sum + Math.round((item.views * period.days) / 30),
        0,
    );
    const visitors = Math.round(views * 0.41);

    return {
        views,
        visitors,
        conversion: visitors ? Math.round((sales / visitors) * 1000) / 10 : 0,
    };
}

export const stockValue = () =>
    sampleProducts
        .filter((item) => item.status !== 'archived')
        .reduce(
            (sum, item) => ({
                cost: sum.cost + item.onHand * item.cost,
                retail: sum.retail + item.onHand * item.price,
            }),
            { cost: 0, retail: 0 },
        );

export const nameOf = (id: string) => productById[id]?.name ?? 'Product';

export { NOW };

/* ------------------------------------------------------------------ stock */

const OPEN_STATUSES = new Set(['new', 'processing', 'ready']);

/** Units promised to orders that have not left yet. */
export function reservedUnits(
    productId: string,
    variant?: string,
    channel?: 'direct' | 'broker',
) {
    return sampleOrders
        .filter(
            (order) =>
                OPEN_STATUSES.has(order.status) &&
                order.payment !== 'failed' &&
                (!channel || order.channel === channel),
        )
        .flatMap((order) => order.items)
        .filter(
            (item) =>
                item.productId === productId &&
                (variant === undefined || item.variant === variant),
        )
        .reduce((sum, item) => sum + item.qty, 0);
}

export type StockState = 'out' | 'low' | 'ok';

export const stockState = (available: number, threshold: number): StockState =>
    available <= 0 ? 'out' : available <= threshold ? 'low' : 'ok';

/** What is on the shelf, what is promised, and what can still be sold. */
export function stockOf(productId: string) {
    const item = productById[productId];
    const reserved = reservedUnits(productId);
    const available = Math.max(item.onHand - reserved, 0);

    return {
        onHand: item.onHand,
        reserved,
        available,
        state: stockState(available, item.threshold),
    };
}
