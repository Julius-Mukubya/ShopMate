/**
 * SAMPLE figures for the Super Admin Centre, added up from the sample orders
 * and people, so charts and summaries always agree with the records.
 */

import {
    DAY,
    sampleBrokers,
    sampleShops,
    sampleSuppliers,
    sampleUsers,
    TODAY,
    townByName,
    towns,
} from '@/data/admin/base';
import { sampleOrders } from '@/data/admin/commerce';
import type { SampleOrder } from '@/data/admin/commerce';

export type Range = '7d' | '30d' | '90d';

export const ranges: { id: Range; label: string; days: number }[] = [
    { id: '7d', label: '7 days', days: 7 },
    { id: '30d', label: '30 days', days: 30 },
    { id: '90d', label: '90 days', days: 90 },
];

export const daysOf = (range: Range) =>
    ranges.find((row) => row.id === range)?.days ?? 30;

const paid = (order: SampleOrder) =>
    ['paid', 'refunded', 'partially_refunded'].includes(order.payment);

const inWindow = (iso: string, fromDaysAgo: number, toDaysAgo: number) => {
    const time = new Date(iso).getTime();

    return (
        time >= TODAY - (fromDaysAgo - 1) * DAY &&
        time < TODAY - (toDaysAgo - 1) * DAY
    );
};

export const ordersBetween = (fromDaysAgo: number, toDaysAgo = 0) =>
    sampleOrders.filter((order) =>
        inWindow(order.placed, fromDaysAgo, toDaysAgo),
    );

export type Totals = {
    orders: number;
    paidOrders: number;
    gmv: number;
    revenue: number;
    direct: number;
    broker: number;
    delivered: number;
    cancelled: number;
    refunded: number;
    disputed: number;
    customers: number;
    aov: number;
};

export function totals(list: SampleOrder[]): Totals {
    const sold = list.filter(paid);
    const gmv = sold.reduce(
        (sum, order) => sum + order.goods + order.markup - order.discount,
        0,
    );

    return {
        orders: list.length,
        paidOrders: sold.length,
        gmv,
        revenue: sold.reduce(
            (sum, order) =>
                sum + order.platformShare - order.refundSplit.platform,
            0,
        ),
        direct: sold
            .filter((order) => order.channel === 'direct')
            .reduce((sum, order) => sum + order.goods - order.discount, 0),
        broker: sold
            .filter((order) => order.channel === 'broker')
            .reduce(
                (sum, order) =>
                    sum + order.goods + order.markup - order.discount,
                0,
            ),
        delivered: list.filter((order) => order.status === 'delivered').length,
        cancelled: list.filter((order) => order.status === 'cancelled').length,
        refunded: list.filter((order) => order.refunded > 0).length,
        disputed: list.filter((order) => order.status === 'disputed').length,
        customers: new Set(sold.map((order) => order.customerId)).size,
        aov: sold.length > 0 ? Math.round(gmv / sold.length) : 0,
    };
}

/** This period and the one before it. */
export function compare(range: Range) {
    const days = daysOf(range);

    return {
        now: totals(ordersBetween(days)),
        before: totals(ordersBetween(days * 2, days)),
    };
}

export const change = (now: number, before: number) =>
    before === 0
        ? now > 0
            ? 100
            : 0
        : Math.round(((now - before) / before) * 100);

export type Point = {
    label: string;
    gmv: number;
    revenue: number;
    orders: number;
    direct: number;
    broker: number;
    signups: number;
    completed: number;
    failed: number;
};

/** One point per day (7 or 30 days) or per week (90 days). */
export function series(range: Range): Point[] {
    const days = daysOf(range);
    const step = days > 30 ? 7 : 1;
    const points: Point[] = [];
    const format = new Intl.DateTimeFormat('en-UG', {
        day: 'numeric',
        month: 'short',
    });

    for (let start = days; start > 0; start -= step) {
        const end = Math.max(start - step, 0);
        const list = ordersBetween(start, end);
        const sums = totals(list);
        points.push({
            label: format.format(new Date(TODAY - (start - 1) * DAY)),
            gmv: sums.gmv,
            revenue: sums.revenue,
            orders: sums.orders,
            direct: sums.direct,
            broker: sums.broker,
            signups: sampleUsers.filter((user) =>
                inWindow(user.joined, start, end),
            ).length,
            completed: sums.delivered,
            failed: sums.cancelled + sums.disputed,
        });
    }

    return points;
}

/** How many suppliers and brokers there were at the end of each month. */
export function growth() {
    const format = new Intl.DateTimeFormat('en-UG', { month: 'short' });

    return Array.from({ length: 6 }, (_, index) => {
        const end = TODAY - (5 - index) * 30 * DAY;

        return {
            label: format.format(new Date(end)),
            a: sampleSuppliers.filter(
                (row) => new Date(row.since).getTime() <= end,
            ).length,
            b: sampleBrokers.filter(
                (row) => new Date(row.since).getTime() <= end,
            ).length,
        };
    });
}

/** Activity per region and town, counted, never per person. */
export function geography() {
    const regions = ['Central', 'Eastern', 'Northern', 'Western'] as const;
    const recent = ordersBetween(30);
    const before = ordersBetween(60, 30);

    const byTown = towns.map((town) => {
        const orders = recent.filter((order) => order.town === town.name);
        const earlier = before.filter((order) => order.town === town.name);

        return {
            town,
            customers: sampleUsers.filter(
                (user) =>
                    user.town === town.name && user.roles.includes('customer'),
            ).length,
            suppliers: sampleSuppliers.filter((row) => row.town === town.name)
                .length,
            brokers: sampleBrokers.filter((row) => row.town === town.name)
                .length,
            orders: orders.length,
            gmv: totals(orders).gmv,
            growth: change(orders.length, earlier.length),
        };
    });

    return {
        byTown: byTown.sort((a, b) => b.orders - a.orders),
        byRegion: regions.map((region) => {
            const rows = byTown.filter((row) => row.town.region === region);

            return {
                region,
                customers: rows.reduce((sum, row) => sum + row.customers, 0),
                suppliers: rows.reduce((sum, row) => sum + row.suppliers, 0),
                brokers: rows.reduce((sum, row) => sum + row.brokers, 0),
                orders: rows.reduce((sum, row) => sum + row.orders, 0),
                gmv: rows.reduce((sum, row) => sum + row.gmv, 0),
            };
        }),
    };
}

export const regionOf = (townName: string) => townByName(townName).region;

/** Counts for the summary cards. */
export function headcount() {
    const thirty = TODAY - 30 * DAY;
    const buyersLately = new Set(
        sampleOrders
            .filter((order) => new Date(order.placed).getTime() >= thirty)
            .map((order) => order.customerId),
    );

    return {
        users: sampleUsers.length,
        activeCustomers: buyersLately.size,
        activeSuppliers: sampleSuppliers.filter(
            (row) => row.status === 'active',
        ).length,
        activeBrokers: sampleBrokers.filter((row) => row.status === 'active')
            .length,
        activeShops: sampleShops.filter(
            (shop) => shop.status === 'active' && shop.visibility === 'public',
        ).length,
    };
}
