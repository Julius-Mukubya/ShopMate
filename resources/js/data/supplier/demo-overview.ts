/**
 * SAMPLE figures for the Supplier Centre overview. None of this is real.
 *
 * Everything is worked out from the sample business in `business.ts`, so the
 * overview agrees with the orders, stock, finances and analytics pages. When
 * the overview is connected to the backend, replace what `demoOverview(range)`
 * returns with real data of the same shape.
 */

import {
    brokerStats,
    ordersIn,
    percentChange,
    periodFor,
    previousOf,
    productStats,
    seriesFor,
    statusCounts,
    stockOf,
    summarise,
} from '@/data/supplier/business-stats';
import {
    createdOf,
    figures,
    productById,
    sampleBrokers,
    sampleConversations,
    sampleCustomers,
    sampleNotifications,
    sampleOrders,
    sampleProducts,
    shopTotals,
} from '@/data/supplier/business';
import type { SampleOrder } from '@/data/supplier/business';

export type RangeId = '7d' | '30d' | '90d' | '12m';

export const ranges: {
    id: RangeId;
    label: string;
    long: string;
    previous: string;
}[] = [
    { id: '7d', label: '7D', long: 'Last 7 days', previous: 'previous 7 days' },
    {
        id: '30d',
        label: '30D',
        long: 'Last 30 days',
        previous: 'previous 30 days',
    },
    {
        id: '90d',
        label: '90D',
        long: 'Last 90 days',
        previous: 'previous 90 days',
    },
    { id: '12m', label: '12M', long: 'Last 12 months', previous: 'last year' },
];

export type SeriesPoint = { label: string; revenue: number; orders: number };

export type OrderStatusKey =
    | 'pending'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'cancelled';

export type DemoOrder = {
    reference: string;
    customer: string;
    product: string;
    amount: number;
    channel: 'Direct' | 'Broker';
    broker?: string;
    date: string;
    status: OrderStatusKey;
};

export type DemoProduct = {
    name: string;
    image: string;
    units: number;
    revenue: number;
    stock: number;
};

export type DemoBroker = {
    name: string;
    orders: number;
    revenue: number;
};

export type DemoOverview = {
    series: SeriesPoint[];
    revenue: number;
    orders: number;
    activeProducts: number;
    activeBrokers: number;
    growth: {
        revenue: number;
        orders: number;
        products: number;
        brokers: number;
    };
    sparks: { revenue: number[]; orders: number[] };
    orderStatus: Record<OrderStatusKey, number>;
    channels: { direct: number; broker: number };
    topProducts: DemoProduct[];
    brokers: {
        active: number;
        pending: number;
        orders: number;
        revenue: number;
        top: DemoBroker[];
    };
};

const overviewStatus = (order: SampleOrder): OrderStatusKey =>
    ({
        new: 'pending',
        processing: 'processing',
        ready: 'processing',
        attention: 'processing',
        in_transit: 'shipped',
        delivered: 'delivered',
        cancelled: 'cancelled',
    })[order.status] as OrderStatusKey;

export function demoOverview(range: RangeId): DemoOverview {
    const period = periodFor(range);
    const list = ordersIn(period);
    const before = summarise(ordersIn(previousOf(period)));
    const now = summarise(list);
    const series = seriesFor(period);
    const counts = statusCounts(list);
    const brokers = brokerStats(list);
    const joined = sampleBrokers.filter(
        (entry) =>
            entry.status === 'active' && new Date(entry.since) >= period.from,
    ).length;

    return {
        series: series.map((point) => ({
            label: point.label,
            revenue: point.revenue,
            orders: point.orders,
        })),
        revenue: now.revenue,
        orders: now.orders,
        activeProducts: shopTotals.activeProducts,
        activeBrokers: shopTotals.activeBrokers,
        growth: {
            revenue: percentChange(now.revenue, before.revenue),
            orders: percentChange(now.orders, before.orders),
            products: 0,
            brokers: joined,
        },
        sparks: {
            revenue: series.map((point) => point.revenue),
            orders: series.map((point) => point.orders),
        },
        orderStatus: {
            pending: counts.new,
            processing: counts.processing + counts.ready + counts.attention,
            shipped: counts.in_transit,
            delivered: counts.delivered,
            cancelled: counts.cancelled,
        },
        channels: { direct: now.direct, broker: now.broker },
        topProducts: productStats(list, period.days)
            .filter((row) => row.units > 0)
            .slice(0, 5)
            .map((row) => ({
                name: row.name,
                image: row.image,
                units: row.units,
                revenue: row.revenue,
                stock: stockOf(row.id).available,
            })),
        brokers: {
            active: shopTotals.activeBrokers,
            pending: shopTotals.pendingBrokers,
            orders: brokers.reduce((sum, entry) => sum + entry.orders, 0),
            revenue: now.broker,
            top: brokers
                .filter((entry) => entry.orders > 0)
                .slice(0, 4)
                .map((entry) => ({
                    name: entry.name,
                    orders: entry.orders,
                    revenue: entry.revenue,
                })),
        },
    };
}

const customerName = (id: string) =>
    sampleCustomers.find((entry) => entry.id === id)?.name ?? 'Customer';

const hours = new Intl.DateTimeFormat('en-UG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

/** "Today, 10:42", "Yesterday" or "3 days ago". */
function whenText(date: Date) {
    const days = Math.floor(
        (new Date().setHours(0, 0, 0, 0) -
            new Date(date).setHours(0, 0, 0, 0)) /
            86_400_000,
    );

    return days <= 0
        ? `Today, ${hours.format(date)}`
        : days === 1
          ? 'Yesterday'
          : `${days} days ago`;
}

export const demoRecentOrders: DemoOrder[] = sampleOrders
    .slice(0, 7)
    .map((order) => {
        const first = productById[order.items[0].productId];
        const broker = sampleBrokers.find(
            (entry) => entry.id === order.brokerId,
        );

        return {
            reference: order.number,
            customer: customerName(order.customerId),
            product:
                order.items.length > 1
                    ? `${first.name} +${order.items.length - 1} more`
                    : first.name,
            amount: figures(order).customerTotal,
            channel: order.channel === 'broker' ? 'Broker' : 'Direct',
            broker: broker?.name,
            date: whenText(createdOf(order)),
            status: overviewStatus(order),
        };
    });

export const demoAttention = {
    pendingOrders: sampleOrders.filter((order) => order.status === 'new')
        .length,
    lowStock: sampleProducts.filter(
        (item) => item.status === 'active' && stockOf(item.id).state === 'low',
    ).length,
    outOfStock: sampleProducts.filter(
        (item) => item.status === 'active' && stockOf(item.id).state === 'out',
    ).length,
    brokerRequests: shopTotals.pendingBrokers,
    unreadMessages: sampleConversations.reduce(
        (sum, entry) => sum + entry.unread,
        0,
    ),
};

const ago = (minutes: number) =>
    minutes < 60
        ? `${minutes} min ago`
        : minutes < 1440
          ? `${Math.round(minutes / 60)} hours ago`
          : minutes < 2880
            ? 'Yesterday'
            : `${Math.round(minutes / 1440)} days ago`;

export const demoNotifications: { id: number; text: string; when: string }[] =
    sampleNotifications
        .filter((entry) => !entry.read)
        .slice(0, 5)
        .map((entry, index) => ({
            id: index + 1,
            text: entry.text,
            when: ago(entry.minutesAgo),
        }));
