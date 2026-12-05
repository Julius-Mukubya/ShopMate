// Mock product data for design review only. This file can be deleted when live product data covers this page.

export type SampleBrokerProduct = Readonly<{
    id: string;
    name: string;
    supplier: string;
    price: number;
    commissionPct: number;
    stock: number;
    image: string;
    category: string;
    description: string;
    inShop: boolean;
}>;

export const sampleBrokerProducts: SampleBrokerProduct[] = [
    {
        id: 'sample-laptop',
        name: '14" laptop, 8GB RAM',
        supplier: 'Faiza Electronics',
        price: 1_750_000,
        commissionPct: 7,
        stock: 9,
        image: '/images/illustrations/products/laptop.svg',
        category: 'Electronics',
        description:
            'A reliable 14-inch laptop for work, study and everyday use.',
        inShop: false,
    },
    {
        id: 'sample-smartphone',
        name: 'Smartphone 6.5" display, 128GB',
        supplier: 'Faiza Electronics',
        price: 688_000,
        commissionPct: 8,
        stock: 17,
        image: '/images/illustrations/products/phone-blue.svg',
        category: 'Phones',
        description: 'A 128GB smartphone with a bright 6.5-inch display.',
        inShop: true,
    },
    {
        id: 'sample-television',
        name: '43" Full HD television',
        supplier: 'Faiza Electronics',
        price: 900_000,
        commissionPct: 7,
        stock: 6,
        image: '/images/illustrations/products/television.svg',
        category: 'Electronics',
        description: 'A 43-inch Full HD television for clear home viewing.',
        inShop: false,
    },
    {
        id: 'sample-headphones',
        name: 'Wireless over-ear headphones',
        supplier: 'Faiza Electronics',
        price: 135_000,
        commissionPct: 10,
        stock: 4,
        image: '/images/illustrations/products/headphones.svg',
        category: 'Audio',
        description: 'Comfortable wireless headphones for music and calls.',
        inShop: false,
    },
    {
        id: 'sample-earbuds',
        name: 'Wireless earbuds with case',
        supplier: 'Faiza Electronics',
        price: 81_000,
        commissionPct: 10,
        stock: 22,
        image: '/images/illustrations/products/earbuds.svg',
        category: 'Audio',
        description: 'Compact wireless earbuds with a charging case.',
        inShop: true,
    },
    {
        id: 'sample-smartwatch',
        name: 'Smartwatch with fitness tracker',
        supplier: 'Faiza Electronics',
        price: 187_000,
        commissionPct: 10,
        stock: 0,
        image: '/images/illustrations/products/smartwatch.svg',
        category: 'Electronics',
        description:
            'A smartwatch for activity tracking and everyday notifications.',
        inShop: false,
    },
    {
        id: 'sample-air-fryer',
        name: 'Air fryer, 4 litre basket',
        supplier: 'Kampala Home Living',
        price: 243_000,
        commissionPct: 10,
        stock: 14,
        image: '/images/illustrations/products/air-fryer.svg',
        category: 'Kitchen',
        description: 'A four-litre air fryer for quick everyday meals.',
        inShop: false,
    },
    {
        id: 'sample-kettle',
        name: 'Electric kettle, 1.8 litre',
        supplier: 'Kampala Home Living',
        price: 60_000,
        commissionPct: 10,
        stock: 30,
        image: '/images/illustrations/products/kettle.svg',
        category: 'Kitchen',
        description: 'A 1.8-litre electric kettle for home and office use.',
        inShop: false,
    },
    {
        id: 'sample-lamp',
        name: 'Bedside table lamp',
        supplier: 'Kampala Home Living',
        price: 58_500,
        commissionPct: 10,
        stock: 12,
        image: '/images/illustrations/products/lamp.svg',
        category: 'Home',
        description: 'A simple bedside lamp for warm evening light.',
        inShop: false,
    },
];
