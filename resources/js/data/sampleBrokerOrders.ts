// Mock data for design review only. This file can be deleted when live order data is available.

export type SampleBrokerOrder = Readonly<{
    id: string;
    customer: string;
    product: string;
    supplier: string;
    amount: number;
    commission: number;
    date: string;
    sortDate: string;
    status:
        | 'new'
        | 'preparing'
        | 'on_the_way'
        | 'delivered'
        | 'needs_attention';
    attentionReason?: string;
}>;

export const sampleBrokerOrders: SampleBrokerOrder[] = [
    {
        id: 'AIR-20261204-0004',
        customer: 'Daniel Nalubega',
        product: 'Smartwatch with fitness tracker',
        supplier: 'Faiza Electronics',
        amount: 187000,
        commission: 18700,
        date: 'Today, 18:39',
        sortDate: '2026-12-04T18:39:00+03:00',
        status: 'new',
    },
    {
        id: 'AIR-20261204-0003',
        customer: 'Collins Nansubuga',
        product: 'Wireless earbuds with case',
        supplier: 'Faiza Electronics',
        amount: 81000,
        commission: 8100,
        date: 'Today, 18:36',
        sortDate: '2026-12-04T18:36:00+03:00',
        status: 'new',
    },
    {
        id: 'AIR-20261204-0002',
        customer: 'Samuel Nantongo',
        product: 'Smartphone 6.5" display, 128GB',
        supplier: 'Faiza Electronics',
        amount: 688000,
        commission: 55040,
        date: 'Today, 15:37',
        sortDate: '2026-12-04T15:37:00+03:00',
        status: 'preparing',
    },
    {
        id: 'AIR-20261203-0003',
        customer: 'Moses Nabirye',
        product: 'Wireless earbuds with case',
        supplier: 'Faiza Electronics',
        amount: 83500,
        commission: 8350,
        date: 'Yesterday',
        sortDate: '2026-12-03T18:36:00+03:00',
        status: 'preparing',
    },
    {
        id: 'AIR-20261203-0002',
        customer: 'Irene Atim',
        product: 'Bedside table lamp',
        supplier: 'Kampala Home Living',
        amount: 58500,
        commission: 5850,
        date: 'Yesterday',
        sortDate: '2026-12-03T15:37:00+03:00',
        status: 'preparing',
    },
    {
        id: 'AIR-20261203-0001',
        customer: 'Ruth Ssentamu',
        product: 'Electric kettle, 1.8 litre',
        supplier: 'Kampala Home Living',
        amount: 60000,
        commission: 6000,
        date: 'Yesterday',
        sortDate: '2026-12-03T12:00:00+03:00',
        status: 'on_the_way',
    },
    {
        id: 'AIR-20261202-0003',
        customer: 'Winnie Wasswa',
        product: 'Air fryer, 4 litre basket',
        supplier: 'Kampala Home Living',
        amount: 243000,
        commission: 24300,
        date: '2 days ago',
        sortDate: '2026-12-02T12:00:00+03:00',
        status: 'on_the_way',
    },
    {
        id: 'AIR-20261201-0002',
        customer: 'Brian Kato',
        product: '14" laptop, 8GB RAM',
        supplier: 'Faiza Electronics',
        amount: 1750000,
        commission: 122500,
        date: '3 days ago',
        sortDate: '2026-12-01T12:00:00+03:00',
        status: 'delivered',
    },
    {
        id: 'AIR-20261130-0004',
        customer: 'Patricia Namatovu',
        product: '43" Full HD television',
        supplier: 'Faiza Electronics',
        amount: 900000,
        commission: 63000,
        date: '4 days ago',
        sortDate: '2026-11-30T12:00:00+03:00',
        status: 'delivered',
    },
    {
        id: 'AIR-20261129-0001',
        customer: 'Joseph Okello',
        product: 'Wireless over-ear headphones',
        supplier: 'Faiza Electronics',
        amount: 135000,
        commission: 13500,
        date: '29 Nov',
        sortDate: '2026-11-29T12:00:00+03:00',
        status: 'delivered',
    },
    {
        id: 'AIR-20261127-0002',
        customer: 'Sarah Namuli',
        product: 'Smartphone 6.5" display, 128GB',
        supplier: 'Faiza Electronics',
        amount: 688000,
        commission: 55040,
        date: '27 Nov',
        sortDate: '2026-11-27T12:00:00+03:00',
        status: 'delivered',
    },
    {
        id: 'AIR-20261126-0001',
        customer: 'Allan Mugisha',
        product: 'Air fryer, 4 litre basket',
        supplier: 'Kampala Home Living',
        amount: 243000,
        commission: 24300,
        date: '26 Nov',
        sortDate: '2026-11-26T12:00:00+03:00',
        status: 'needs_attention',
        attentionReason: 'Delivery attempt failed. Customer unreachable.',
    },
];
