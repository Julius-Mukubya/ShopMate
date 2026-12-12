export const exampleShop = {
    name: 'Naalya Home Finds',
    supplier: 'Namanve Kitchen Supply',
    product: 'Everyday cookware set',
    image: '/images/product-detail/cookware-1.jpg',
    location: 'Wakiso',
    order: 'DEMO-1042',
    supplierPrice: 50_000,
    buyerPrice: 65_000,
    gross: 15_000,
} as const;

export const exampleThreads = [
    {
        id: 'supplier',
        group: 'Suppliers',
        name: exampleShop.supplier,
        message: `We’re preparing the cookware set for order ${exampleShop.order}.`,
        time: 'Example · 10:20 AM',
    },
    {
        id: 'customer',
        group: 'Customers',
        name: 'Amina N.',
        message: 'Does the cookware set come with lids?',
        time: 'Example · 9:15 AM',
    },
    {
        id: 'owner',
        group: 'Business owners',
        name: 'Grace K.',
        message: 'Could you help update the two products we discussed?',
        time: 'Example · Yesterday',
    },
    {
        id: 'support',
        group: 'Aire Support',
        name: 'Aire Support',
        message:
            'If this order is delayed, share the order number so we can help.',
        time: 'Example · Yesterday',
    },
] as const;

export const exampleRequests = [
    {
        id: 'DEMO-BR-31',
        name: 'Cookware set with lids',
        category: 'Kitchen',
        quantity: 1,
        budget: 70_000,
        location: 'Wakiso',
        posted: 'Today',
        expires: 'In 3 days',
        note: 'A set suitable for family meals with at least two pots and lids.',
    },
    {
        id: 'DEMO-BR-32',
        name: 'Two rechargeable desk lamps',
        category: 'Electronics',
        quantity: 2,
        budget: 45_000,
        location: 'Kampala',
        posted: 'Yesterday',
        expires: 'In 5 days',
        note: 'Warm or neutral light. Please include the charging cable.',
    },
] as const;

export const exampleBusinesses = [
    {
        id: 'home',
        name: exampleShop.supplier,
        owner: 'Grace K.',
        category: 'Kitchen and home',
        location: 'Namanve',
        permissions: [
            'Add and edit products',
            'Update shop information',
            'Promote products',
        ],
        status: 'Authorized in this example',
    },
    {
        id: 'craft',
        name: 'Kireka Craft House',
        owner: 'Sarah N.',
        category: 'Handmade goods',
        location: 'Kireka',
        permissions: [],
        status: 'Awaiting owner approval',
    },
] as const;
