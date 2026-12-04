import { Pill } from '@/components/supplier/kit';
import type { Tone } from '@/components/workspace/ui';
import {
    brokerById,
    customerById,
    deliveryStatusOf,
    figures,
    productById,
} from '@/data/supplier/business';
import type {
    DeliveryStatus,
    OrderStatus,
    PaymentStatus,
    SampleOrder,
} from '@/data/supplier/business';

export const statusInfo: Record<OrderStatus, { label: string; tone: Tone }> = {
    new: { label: 'New', tone: 'amber' },
    processing: { label: 'Awaiting processing', tone: 'blue' },
    ready: { label: 'Ready for dispatch', tone: 'blue' },
    in_transit: { label: 'In transit', tone: 'blue' },
    delivered: { label: 'Delivered', tone: 'green' },
    cancelled: { label: 'Cancelled', tone: 'grey' },
    attention: { label: 'Needs attention', tone: 'red' },
};

export const paymentInfo: Record<PaymentStatus, { label: string; tone: Tone }> =
    {
        paid: { label: 'Paid', tone: 'green' },
        pending: { label: 'Awaiting payment', tone: 'amber' },
        failed: { label: 'Payment failed', tone: 'red' },
        refunded: { label: 'Refunded', tone: 'grey' },
    };

export const deliveryInfo: Record<
    DeliveryStatus,
    { label: string; tone: Tone }
> = {
    awaiting: { label: 'Not started', tone: 'grey' },
    preparing: { label: 'Being prepared', tone: 'blue' },
    ready: { label: 'Ready to go', tone: 'blue' },
    in_transit: { label: 'On the way', tone: 'blue' },
    delivered: { label: 'Delivered', tone: 'green' },
    failed: { label: 'Delivery failed', tone: 'red' },
    cancelled: { label: 'Cancelled', tone: 'grey' },
};

export const StatusBadge = ({ status }: { status: OrderStatus }) => (
    <Pill tone={statusInfo[status].tone}>{statusInfo[status].label}</Pill>
);
export const PaymentBadge = ({ status }: { status: PaymentStatus }) => (
    <Pill tone={paymentInfo[status].tone}>{paymentInfo[status].label}</Pill>
);
export const DeliveryBadge = ({ order }: { order: SampleOrder }) => {
    const info = deliveryInfo[deliveryStatusOf(order)];

    return <Pill tone={info.tone}>{info.label}</Pill>;
};
export const ChannelBadge = ({ order }: { order: SampleOrder }) => (
    <Pill tone={order.channel === 'broker' ? 'blue' : 'grey'}>
        {order.channel === 'broker' ? 'Via broker' : 'Direct'}
    </Pill>
);

export const customerOf = (order: SampleOrder) =>
    customerById[order.customerId];
export const brokerOf = (order: SampleOrder) =>
    order.brokerId ? brokerById[order.brokerId] : undefined;

/** "Smartphone 6.5", plus 1 more". */
export function summaryOf(order: SampleOrder) {
    const first = productById[order.items[0].productId].name;

    return order.items.length > 1
        ? `${first} +${order.items.length - 1} more`
        : first;
}

export const totalOf = (order: SampleOrder) => figures(order).customerTotal;
