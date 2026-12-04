/**
 * SAMPLE BUSINESS for the Supplier Centre. None of it is real.
 *
 * One small invented electronics and home-appliance shop, from which every
 * sample page is derived: orders, stock, finances, analytics and brokers all
 * read the same data, so an order has the same number, amount, customer and
 * broker wherever it appears.
 *
 * The values are fixed. A seeded generator replaces randomness, so the sample
 * looks the same on every visit. Dates are relative to today.
 *
 * To connect real data later, replace what this file exports with data of the
 * same shapes. Components read these exports and do not generate anything.
 */

const art = (name: string) => `/images/illustrations/products/${name}.svg`;

export type OrderStatus =
    | 'new'
    | 'processing'
    | 'ready'
    | 'in_transit'
    | 'delivered'
    | 'cancelled'
    | 'attention';
export type PaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type Settlement =
    | 'none'
    | 'pending'
    | 'settled'
    | 'paid_out'
    | 'refunded';
export type Channel = 'direct' | 'broker';
export type DeliveryStatus =
    | 'awaiting'
    | 'preparing'
    | 'ready'
    | 'in_transit'
    | 'delivered'
    | 'failed'
    | 'cancelled';

/* ------------------------------------------------------------------ dates */

const DAY = 86_400_000;
export const NOW = new Date();
export const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());
export const addDays = (date: Date, days: number) =>
    new Date(date.getTime() + days * DAY);
export const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const dayKey = (date: Date) =>
    `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

/** A seeded random generator, so the sample never changes. */
function seeded(seed: number) {
    let state = seed;

    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* --------------------------------------------------------------- products */

export type SampleVariant = { label: string; sku: string; share: number };

export type SampleProduct = {
    id: string;
    sku: string;
    name: string;
    image: string;
    brand: string;
    category: string;
    categoryLabel: string;
    subcategory: string;
    price: number;
    promoPrice?: number;
    wholesalePrice?: number;
    moq: number;
    cost: number;
    onHand: number;
    threshold: number;
    status: 'active' | 'draft' | 'review' | 'archived';
    brokerAvailable: boolean;
    brokerApproval: boolean;
    markupLimit: number;
    updatedDaysAgo: number;
    variants: SampleVariant[];
    /** How popular it is: used to spread the sample orders. */
    weight: number;
    /** Product views in 30 days. */
    views: number;
};

const product = (
    id: string,
    sku: string,
    name: string,
    image: string,
    category: string,
    subcategory: string,
    price: number,
    cost: number,
    onHand: number,
    threshold: number,
    weight: number,
    views: number,
    extra: Partial<SampleProduct> = {},
): SampleProduct => ({
    id,
    sku,
    name,
    image: art(image),
    brand: 'Nile Tech',
    category,
    categoryLabel:
        category === 'gadget'
            ? 'Electronics'
            : category === 'home-living'
              ? 'Home & Living'
              : 'Tools & Hardware',
    subcategory,
    price,
    moq: 1,
    cost,
    onHand,
    threshold,
    status: 'active',
    brokerAvailable: true,
    brokerApproval: true,
    markupLimit: 15,
    updatedDaysAgo: 2 + (weight % 9),
    variants: [],
    weight,
    views,
    ...extra,
});

export const sampleProducts: SampleProduct[] = [
    product(
        'p-phone-x65',
        'PH-X65-128',
        'Smartphone 6.5" display, 128GB',
        'phone-blue',
        'gadget',
        'Phones',
        620_000,
        520_000,
        18,
        6,
        9,
        940,
        {
            variants: [
                { label: 'Blue', sku: 'PH-X65-128-BLU', share: 0.6 },
                { label: 'Black', sku: 'PH-X65-128-BLK', share: 0.4 },
            ],
            wholesalePrice: 585_000,
            moq: 1,
        },
    ),
    product(
        'p-headphones',
        'HP-OE-01',
        'Wireless over-ear headphones',
        'headphones',
        'gadget',
        'Audio',
        145_000,
        98_000,
        4,
        8,
        14,
        1320,
        { promoPrice: 129_000 },
    ),
    product(
        'p-watch',
        'SW-FT-01',
        'Smartwatch with fitness tracking',
        'smartwatch',
        'gadget',
        'Accessories',
        180_000,
        125_000,
        33,
        8,
        9,
        870,
        {
            variants: [
                { label: 'Black', sku: 'SW-FT-01-BLK', share: 0.55 },
                { label: 'Silver', sku: 'SW-FT-01-SLV', share: 0.45 },
            ],
        },
    ),
    product(
        'p-earbuds',
        'EB-WL-01',
        'Wireless earbuds with case',
        'earbuds',
        'gadget',
        'Audio',
        65_000,
        42_000,
        0,
        10,
        16,
        1510,
    ),
    product(
        'p-laptop',
        'LT-14-8G',
        '14" laptop, 8GB RAM',
        'laptop',
        'gadget',
        'Laptops & computers',
        1_750_000,
        1_480_000,
        9,
        3,
        3,
        460,
        { markupLimit: 8 },
    ),
    product(
        'p-phone-dc',
        'PH-DC-64',
        'Smartphone dual camera, 64GB',
        'phone-coral',
        'gadget',
        'Phones',
        430_000,
        355_000,
        12,
        5,
        6,
        610,
        {
            variants: [
                { label: 'Coral', sku: 'PH-DC-64-CRL', share: 0.5 },
                { label: 'Graphite', sku: 'PH-DC-64-GRP', share: 0.5 },
            ],
        },
    ),
    product(
        'p-tv',
        'TV-43-FHD',
        '43" Full HD television',
        'television',
        'gadget',
        'TVs',
        890_000,
        760_000,
        6,
        3,
        3,
        520,
        { markupLimit: 8 },
    ),
    product(
        'p-airfryer',
        'AF-4L-01',
        'Air fryer, 4 litre basket',
        'air-fryer',
        'home-living',
        'Kitchen',
        235_000,
        170_000,
        15,
        5,
        6,
        480,
    ),
    product(
        'p-blender',
        'BL-15-01',
        'Kitchen blender, 1.5 litre',
        'blender',
        'home-living',
        'Kitchen',
        98_000,
        66_000,
        3,
        6,
        5,
        350,
    ),
    product(
        'p-kettle',
        'KT-18-01',
        'Electric kettle, 1.8 litre',
        'kettle',
        'home-living',
        'Kitchen',
        52_000,
        34_000,
        40,
        10,
        8,
        390,
    ),
    product(
        'p-lamp',
        'LM-BT-01',
        'Bedside table lamp',
        'lamp',
        'home-living',
        'Lighting',
        45_000,
        28_000,
        60,
        12,
        4,
        210,
    ),
    product(
        'p-drill',
        'DR-CL-01',
        'Cordless power drill',
        'drill',
        'tools-hardware',
        'Power tools',
        210_000,
        150_000,
        14,
        4,
        0,
        0,
        { status: 'draft', brokerAvailable: false },
    ),
    product(
        'p-toolbox',
        'TB-HH-01',
        'Household toolbox set',
        'toolbox',
        'tools-hardware',
        'Hand tools',
        125_000,
        82_000,
        20,
        5,
        0,
        0,
        { status: 'review' },
    ),
    product(
        'p-chair',
        'CH-AC-01',
        'Padded accent chair',
        'chair',
        'home-living',
        'Furniture',
        260_000,
        190_000,
        0,
        2,
        0,
        0,
        { status: 'archived' },
    ),
];

export const productById = Object.fromEntries(
    sampleProducts.map((item) => [item.id, item]),
) as Record<string, SampleProduct>;

/* ---------------------------------------------------------------- brokers */

export type SampleBroker = {
    id: string;
    ref: string;
    name: string;
    shop: string;
    status: 'active' | 'pending' | 'revoked' | 'rejected';
    since: string;
    markup: number;
    promotes: string[];
    weight: number;
    note?: string;
    phone: string;
};

const brokerDay = (days: number) => addDays(TODAY, -days).toISOString();

export const sampleBrokers: SampleBroker[] = [
    {
        id: 'b-grace',
        ref: 'BRK-1021',
        name: 'Grace Nakato',
        shop: "Grace's Gadget Corner",
        status: 'active',
        since: brokerDay(410),
        markup: 12,
        promotes: [
            'p-phone-x65',
            'p-headphones',
            'p-watch',
            'p-earbuds',
            'p-phone-dc',
        ],
        weight: 8,
        phone: '+256 772 100 411',
    },
    {
        id: 'b-moses',
        ref: 'BRK-1034',
        name: 'Moses Ochieng',
        shop: 'Ochieng Tech Deals',
        status: 'active',
        since: brokerDay(340),
        markup: 10,
        promotes: ['p-headphones', 'p-earbuds', 'p-laptop', 'p-tv'],
        weight: 6,
        phone: '+256 701 220 982',
    },
    {
        id: 'b-sarah',
        ref: 'BRK-1047',
        name: 'Sarah Namuli',
        shop: 'Namuli Home & Style',
        status: 'active',
        since: brokerDay(280),
        markup: 14,
        promotes: ['p-airfryer', 'p-blender', 'p-kettle', 'p-lamp'],
        weight: 5,
        phone: '+256 783 554 018',
    },
    {
        id: 'b-david',
        ref: 'BRK-1052',
        name: 'David Kizza',
        shop: 'Kizza Electronics Hub',
        status: 'active',
        since: brokerDay(231),
        markup: 9,
        promotes: ['p-phone-x65', 'p-laptop', 'p-tv', 'p-watch'],
        weight: 4,
        phone: '+256 756 310 877',
    },
    {
        id: 'b-irene',
        ref: 'BRK-1068',
        name: 'Irene Nabukenya',
        shop: 'Irene Online Store',
        status: 'active',
        since: brokerDay(160),
        markup: 12,
        promotes: ['p-watch', 'p-earbuds', 'p-lamp'],
        weight: 3,
        phone: '+256 774 902 266',
    },
    {
        id: 'b-joseph',
        ref: 'BRK-1075',
        name: 'Joseph Kasozi',
        shop: 'Kasozi Gadgets',
        status: 'active',
        since: brokerDay(120),
        markup: 10,
        promotes: ['p-phone-dc', 'p-headphones', 'p-tv'],
        weight: 3,
        phone: '+256 703 441 190',
    },
    {
        id: 'b-faith',
        ref: 'BRK-1081',
        name: 'Faith Atuhaire',
        shop: 'Faith Home Deals',
        status: 'active',
        since: brokerDay(74),
        markup: 15,
        promotes: ['p-airfryer', 'p-kettle'],
        weight: 2,
        phone: '+256 782 665 304',
    },
    {
        id: 'b-henry',
        ref: 'BRK-1090',
        name: 'Henry Mwesigwa',
        shop: 'Mwesigwa Mobile Shop',
        status: 'active',
        since: brokerDay(41),
        markup: 10,
        promotes: ['p-phone-x65', 'p-phone-dc'],
        weight: 2,
        phone: '+256 759 118 732',
    },
    {
        id: 'b-mercy',
        ref: 'BRK-1103',
        name: 'Mercy Achieng',
        shop: 'Mercy Deals Kampala',
        status: 'pending',
        since: brokerDay(2),
        markup: 12,
        promotes: [],
        weight: 0,
        note: 'I sell electronics to offices around Nakawa and would like to resell your phones and laptops.',
        phone: '+256 771 330 645',
    },
    {
        id: 'b-isaac',
        ref: 'BRK-1106',
        name: 'Isaac Mutebi',
        shop: 'Mutebi Home Needs',
        status: 'pending',
        since: brokerDay(5),
        markup: 12,
        promotes: [],
        weight: 0,
        note: 'I run a home appliances stall in Masaka and want to offer your kitchen products.',
        phone: '+256 706 872 519',
    },
    {
        id: 'b-patrick',
        ref: 'BRK-0988',
        name: 'Patrick Ssebugwawo',
        shop: 'Patrick Phones',
        status: 'revoked',
        since: brokerDay(520),
        markup: 10,
        promotes: [],
        weight: 0,
        note: 'Relationship ended after repeated late order updates.',
        phone: '+256 700 123 884',
    },
    {
        id: 'b-joan',
        ref: 'BRK-1099',
        name: 'Joan Akello',
        shop: 'Joan Gadget Hub',
        status: 'rejected',
        since: brokerDay(58),
        markup: 10,
        promotes: [],
        weight: 0,
        note: 'Application rejected: shop details were incomplete.',
        phone: '+256 772 019 450',
    },
];

export const brokerById = Object.fromEntries(
    sampleBrokers.map((item) => [item.id, item]),
) as Record<string, SampleBroker>;
const activeBrokers = sampleBrokers.filter((item) => item.status === 'active');

/* -------------------------------------------------------------- customers */

export type SamplePlace = {
    district: string;
    area: string;
    street: string;
    landmark: string;
    pin: { lat: number; lng: number } | null;
};

export type SampleCustomer = {
    id: string;
    name: string;
    phone: string;
    place: SamplePlace;
    recipient?: { name: string; phone: string };
    returning: boolean;
};

const places: Omit<SamplePlace, 'pin'>[] & { lat: number; lng: number }[] = [
    {
        district: 'Kampala',
        area: 'Ntinda',
        street: 'Ntinda Road, Plot 14',
        landmark: 'Near the shopping centre taxi stage',
        lat: 0.3541,
        lng: 32.6155,
    },
    {
        district: 'Kampala',
        area: 'Kololo',
        street: 'Prince Charles Drive',
        landmark: 'Opposite the pharmacy',
        lat: 0.3322,
        lng: 32.5877,
    },
    {
        district: 'Kampala',
        area: 'Nakawa',
        street: 'Jinja Road, Plot 88',
        landmark: 'Behind the fuel station',
        lat: 0.3318,
        lng: 32.6155,
    },
    {
        district: 'Kampala',
        area: 'Bukoto',
        street: 'Bukoto Street',
        landmark: 'Next to the church gate',
        lat: 0.3467,
        lng: 32.5985,
    },
    {
        district: 'Kampala',
        area: 'Kisaasi',
        street: 'Kisaasi Road',
        landmark: 'Close to the trading centre',
        lat: 0.3721,
        lng: 32.6102,
    },
    {
        district: 'Wakiso',
        area: 'Kira',
        street: 'Kira Road, Plot 5',
        landmark: 'Near the market entrance',
        lat: 0.3989,
        lng: 32.6407,
    },
    {
        district: 'Wakiso',
        area: 'Namugongo',
        street: 'Namugongo Road',
        landmark: 'Beside the primary school',
        lat: 0.3724,
        lng: 32.6689,
    },
    {
        district: 'Mukono',
        area: 'Seeta',
        street: 'Seeta Main Road',
        landmark: 'Opposite the boda stage',
        lat: 0.3869,
        lng: 32.6957,
    },
    {
        district: 'Entebbe',
        area: 'Kitoro',
        street: 'Kitoro Road',
        landmark: 'Near the lakeside junction',
        lat: 0.0627,
        lng: 32.4603,
    },
    {
        district: 'Jinja',
        area: 'Walukuba',
        street: 'Walukuba Avenue',
        landmark: 'Next to the health centre',
        lat: 0.4452,
        lng: 33.2058,
    },
    {
        district: 'Mbarara',
        area: 'Kakoba',
        street: 'Kakoba Road',
        landmark: 'Behind the bus park',
        lat: -0.6131,
        lng: 30.6571,
    },
    {
        district: 'Gulu',
        area: 'Layibi',
        street: 'Layibi Road',
        landmark: 'Near the roundabout',
        lat: 2.7672,
        lng: 32.3069,
    },
];

const firstNames = [
    'Aisha',
    'Peter',
    'Ruth',
    'Brian',
    'Josephine',
    'Daniel',
    'Esther',
    'Moses',
    'Harriet',
    'Samuel',
    'Patricia',
    'Isaac',
    'Winnie',
    'Collins',
    'Sharon',
    'Ronald',
    'Mary',
    'Charles',
    'Betty',
    'Joel',
    'Linda',
    'Andrew',
    'Gloria',
    'Emmanuel',
];
const lastNames = [
    'Namukasa',
    'Okello',
    'Atim',
    'Mugisha',
    'Nabirye',
    'Ssemwogerere',
    'Akello',
    'Kato',
    'Nambi',
    'Opio',
    'Nakimera',
    'Byaruhanga',
    'Auma',
    'Tumusiime',
    'Nalubega',
    'Wasswa',
    'Namatovu',
    'Ssentamu',
    'Nantongo',
    'Odongo',
    'Kyomuhendo',
    'Musoke',
    'Nansubuga',
    'Lubega',
];

const randomForCustomers = seeded(77);
export const sampleCustomers: SampleCustomer[] = firstNames.map(
    (first, index) => {
        const place = places[index % places.length];
        const phone = `+256 7${Math.floor(randomForCustomers() * 90 + 10)} ${Math.floor(randomForCustomers() * 900 + 100)} ${Math.floor(randomForCustomers() * 900 + 100)}`;

        return {
            id: `c-${index + 1}`,
            name: `${first} ${lastNames[(index * 7 + 3) % lastNames.length]}`,
            phone,
            // A few buyers did not share a location pin.
            place: {
                district: place.district,
                area: place.area,
                street: place.street,
                landmark: place.landmark,
                pin:
                    index % 5 === 4 ? null : { lat: place.lat, lng: place.lng },
            },
            recipient:
                index % 6 === 2
                    ? {
                          name: `${firstNames[(index + 5) % firstNames.length]} ${lastNames[(index + 9) % lastNames.length]}`,
                          phone: '+256 772 884 106',
                      }
                    : undefined,
            returning: index % 3 !== 0,
        };
    },
);

export const customerById = Object.fromEntries(
    sampleCustomers.map((item) => [item.id, item]),
) as Record<string, SampleCustomer>;

export type Rider = { name: string; phone: string; kind: string };
export const riders: Rider[] = [
    { name: 'Kato Ronald', phone: '+256 701 556 302', kind: 'Boda rider' },
    { name: 'Ssempala Joseph', phone: '+256 772 640 118', kind: 'Boda rider' },
    { name: 'Mukasa Denis', phone: '+256 758 201 947', kind: 'Boda rider' },
    {
        name: 'Upcountry courier desk',
        phone: '+256 414 000 000',
        kind: 'Courier',
    },
];

/* ----------------------------------------------------------------- orders */

export type SampleItem = {
    productId: string;
    variant?: string;
    qty: number;
    /** What the customer pays for one. */
    unitPrice: number;
    /** What the supplier is paid for one, before charges. */
    basePrice: number;
};

export type SampleOrder = {
    number: string;
    createdAt: string;
    customerId: string;
    items: SampleItem[];
    channel: Channel;
    brokerId?: string;
    status: OrderStatus;
    payment: PaymentStatus;
    paymentMethod: string;
    paymentRef: string;
    deliveryFee: number;
    /** A discount the supplier funds. */
    discount: number;
    discountNote?: string;
    rider?: Rider;
    fulfilment: 'Boda rider' | 'Courier' | 'Supplier delivery';
};

export const PLATFORM_FEE_RATE = 0.05;

const orderRandom = seeded(20261204);
const pick = <T>(random: () => number, list: T[]): T =>
    list[Math.min(list.length - 1, Math.floor(random() * list.length))];
const weighted = <T>(
    random: () => number,
    list: T[],
    weight: (item: T) => number,
): T => {
    const total = list.reduce((sum, item) => sum + weight(item), 0);
    let at = random() * total;

    for (const item of list) {
        at -= weight(item);

        if (at <= 0) {
            return item;
        }
    }

    return list[list.length - 1];
};

const sellable = sampleProducts.filter((item) => item.weight > 0);
const roundTo = (value: number, step: number) =>
    Math.round(value / step) * step;

function feeFor(place: SamplePlace) {
    if (place.district === 'Kampala') {
        return 8_000;
    }

    return ['Wakiso', 'Mukono', 'Entebbe', 'Jinja'].includes(place.district)
        ? 12_000
        : 20_000;
}

function buildOrders(): SampleOrder[] {
    const random = orderRandom;
    const result: SampleOrder[] = [];
    const days = 365;

    for (let back = days - 1; back >= 0; back--) {
        const day = addDays(TODAY, -back);
        const growth = 1.7 + ((days - back) / days) * 0.9;
        const weekly = [-0.4, 0.2, 0.3, 0, 0.1, 0.4, 0.7][day.getDay()];
        const count = Math.max(
            0,
            Math.min(6, Math.round(growth + weekly + (random() - 0.5) * 1.6)),
        );
        let serial = 0;

        for (let n = 0; n < count; n++) {
            const hour =
                back === 0
                    ? Math.min(NOW.getHours(), 7 + Math.floor(random() * 14))
                    : 7 + Math.floor(random() * 14);
            const created = new Date(
                day.getTime() +
                    hour * 3_600_000 +
                    Math.floor(random() * 3_600_000),
            );

            if (created > NOW) {
                continue;
            }

            serial++;
            const customer = pick(random, sampleCustomers);
            const brokered = random() < 0.34;
            const broker = brokered
                ? weighted(random, activeBrokers, (item) => item.weight)
                : undefined;
            const lines = random() < 0.18 ? 2 : 1;
            const items: SampleItem[] = [];

            for (let l = 0; l < lines; l++) {
                const options = broker
                    ? sellable.filter((item) =>
                          broker.promotes.includes(item.id),
                      )
                    : sellable;
                const chosen = weighted(
                    random,
                    options.length ? options : sellable,
                    (item) => item.weight,
                );

                if (
                    items.some((existing) => existing.productId === chosen.id)
                ) {
                    continue;
                }

                const base =
                    chosen.promoPrice && back < 20
                        ? chosen.promoPrice
                        : chosen.price;
                const variant = chosen.variants.length
                    ? pick(random, chosen.variants).label
                    : undefined;

                items.push({
                    productId: chosen.id,
                    variant,
                    qty: random() < 0.15 ? 2 : 1,
                    basePrice: base,
                    unitPrice: broker
                        ? roundTo(base * (1 + broker.markup / 100), 500)
                        : base,
                });
            }

            const age = back;
            const roll = random();
            let status: OrderStatus;

            if (age >= 7) {
                status = roll < 0.91 ? 'delivered' : 'cancelled';
            } else if (age >= 3) {
                status =
                    roll < 0.7
                        ? 'delivered'
                        : roll < 0.85
                          ? 'in_transit'
                          : roll < 0.93
                            ? 'cancelled'
                            : 'attention';
            } else if (age >= 1) {
                status =
                    roll < 0.25
                        ? 'processing'
                        : roll < 0.45
                          ? 'ready'
                          : roll < 0.8
                            ? 'in_transit'
                            : roll < 0.95
                              ? 'delivered'
                              : 'cancelled';
            } else {
                status =
                    roll < 0.55 ? 'new' : roll < 0.85 ? 'processing' : 'ready';
            }

            let payment: PaymentStatus = 'paid';

            if (status === 'cancelled') {
                payment =
                    random() < 0.45
                        ? 'refunded'
                        : random() < 0.6
                          ? 'failed'
                          : 'pending';
            } else if (status === 'new' && random() < 0.2) {
                payment = 'pending';
            }

            const rider = pick(random, riders.slice(0, 3));
            const upcountry = ![
                'Kampala',
                'Wakiso',
                'Mukono',
                'Entebbe',
                'Jinja',
            ].includes(customer.place.district);

            result.push({
                number: `AIR-${dayKey(day)}-${String(serial).padStart(4, '0')}`,
                createdAt: created.toISOString(),
                customerId: customer.id,
                items,
                channel: broker ? 'broker' : 'direct',
                brokerId: broker?.id,
                status,
                payment,
                paymentMethod: pick(random, [
                    'MTN Mobile Money',
                    'MTN Mobile Money',
                    'Airtel Money',
                    'Airtel Money',
                    'Visa / Mastercard',
                ]),
                paymentRef: `FLW-${Math.floor(random() * 9_000_000 + 1_000_000)}`,
                deliveryFee: feeFor(customer.place),
                discount:
                    !broker && random() < 0.08
                        ? pick(random, [5_000, 10_000, 15_000])
                        : 0,
                discountNote: 'Welcome offer funded by the shop',
                rider: ['ready', 'in_transit', 'delivered'].includes(status)
                    ? upcountry
                        ? riders[3]
                        : rider
                    : undefined,
                fulfilment: upcountry ? 'Courier' : 'Boda rider',
            });
        }
    }

    return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const sampleOrders: SampleOrder[] = buildOrders();
export const orderByNumber = Object.fromEntries(
    sampleOrders.map((order) => [order.number, order]),
) as Record<string, SampleOrder>;

/** Every amount for an order. Customer money, supplier money and broker money are kept apart. */
export function figures(order: SampleOrder) {
    const products = order.items.reduce(
        (sum, item) => sum + item.unitPrice * item.qty,
        0,
    );
    const base = order.items.reduce(
        (sum, item) => sum + item.basePrice * item.qty,
        0,
    );
    const brokerMarkup = products - base;
    const platformFee = roundTo(
        (base - order.discount) * PLATFORM_FEE_RATE,
        100,
    );
    const entitlement = base - order.discount - platformFee;
    const customerTotal = products - order.discount + order.deliveryFee;
    const units = order.items.reduce((sum, item) => sum + item.qty, 0);

    return {
        products,
        base,
        brokerMarkup,
        platformFee,
        entitlement,
        customerTotal,
        units,
    };
}

export const createdOf = (order: SampleOrder) => new Date(order.createdAt);

export function deliveryStatusOf(order: SampleOrder): DeliveryStatus {
    switch (order.status) {
        case 'new':
            return 'awaiting';
        case 'processing':
            return 'preparing';
        case 'ready':
            return 'ready';
        case 'in_transit':
            return 'in_transit';
        case 'delivered':
            return 'delivered';
        case 'attention':
            return 'failed';
        default:
            return 'cancelled';
    }
}

/** When a delivered order becomes money the supplier can withdraw. */
export const SETTLEMENT_DAYS = 2;

const deliveredAtOf = (order: SampleOrder) =>
    new Date(
        createdOf(order).getTime() + (1 + (order.items.length % 2)) * DAY * 0.9,
    );

export const dispatchedAtOf = (order: SampleOrder) =>
    new Date(createdOf(order).getTime() + 0.45 * DAY);

export { deliveredAtOf };

/* ------------------------------------------------------------ settlements */

export type SamplePayout = {
    ref: string;
    amount: number;
    destination: string;
    requestedAt: string;
    completedAt: string;
    status: 'completed';
    orders: number;
};

export const payoutDestination = 'MTN Mobile Money · 0772 ••• 411';

const paidOrders = sampleOrders
    .filter((order) => order.payment === 'paid' && order.status === 'delivered')
    .sort((a, b) => deliveredAtOf(a).getTime() - deliveredAtOf(b).getTime());

function lastFridays(count: number) {
    const dates: Date[] = [];
    let cursor = new Date(TODAY);

    while (cursor.getDay() !== 5) {
        cursor = addDays(cursor, -1);
    }

    // A payout runs on Fridays, once the day's money has settled.
    if (cursor > NOW) {
        cursor = addDays(cursor, -7);
    }

    for (let i = 0; i < count; i++) {
        dates.push(addDays(cursor, -7 * i));
    }

    return dates.reverse();
}

const settledAt = (order: SampleOrder) =>
    new Date(deliveredAtOf(order).getTime() + SETTLEMENT_DAYS * DAY);

const paidOutOrders = new Set<string>();
export const samplePayouts: SamplePayout[] = [];

lastFridays(52).forEach((friday, index) => {
    const batch = paidOrders.filter(
        (order) =>
            !paidOutOrders.has(order.number) && settledAt(order) <= friday,
    );
    const amount = batch.reduce(
        (sum, order) => sum + figures(order).entitlement,
        0,
    );

    if (amount <= 0) {
        return;
    }

    batch.forEach((order) => paidOutOrders.add(order.number));
    samplePayouts.push({
        ref: `PAY-${friday.getFullYear()}-${String(index + 1).padStart(4, '0')}`,
        amount,
        destination: payoutDestination,
        requestedAt: addDays(friday, -1).toISOString(),
        completedAt: addDays(friday, 0).toISOString(),
        status: 'completed',
        orders: batch.length,
    });
});
samplePayouts.reverse();

export function settlementOf(order: SampleOrder): Settlement {
    if (order.payment === 'refunded') {
        return 'refunded';
    }

    if (order.payment !== 'paid' || order.status === 'cancelled') {
        return 'none';
    }

    if (paidOutOrders.has(order.number)) {
        return 'paid_out';
    }

    return order.status === 'delivered' && settledAt(order) <= NOW
        ? 'settled'
        : 'pending';
}

export const balances = (() => {
    let available = 0;
    let pending = 0;

    for (const order of sampleOrders) {
        const settlement = settlementOf(order);
        const net = figures(order).entitlement;

        if (settlement === 'settled') {
            available += net;
        } else if (settlement === 'pending') {
            pending += net;
        }
    }

    return {
        available,
        pending,
        paidOut: samplePayouts.reduce((sum, payout) => sum + payout.amount, 0),
    };
})();

/* ----------------------------------------------------------- transactions */

export type TransactionType = 'Sale' | 'Refund' | 'Payout';

export type SampleTransaction = {
    ref: string;
    orderNumber?: string;
    date: string;
    type: TransactionType;
    channel?: Channel;
    gross: number;
    deductions: number;
    net: number;
    payment: PaymentStatus | 'completed';
    settlement: Settlement | 'completed';
};

export const sampleTransactions: SampleTransaction[] = (() => {
    const list: SampleTransaction[] = [];

    for (const order of sampleOrders) {
        if (order.payment !== 'paid' && order.payment !== 'refunded') {
            continue;
        }

        const money = figures(order);
        const base = {
            orderNumber: order.number,
            channel: order.channel,
            date: new Date(createdOf(order).getTime() + 180_000).toISOString(),
        };

        list.push({
            ...base,
            ref: `TXN-${order.number.slice(4, 12)}-${order.number.slice(-4)}S`,
            type: 'Sale',
            gross: money.base,
            deductions: money.platformFee + order.discount,
            net: money.entitlement,
            payment: 'paid',
            settlement: settlementOf(order),
        });

        if (order.payment === 'refunded') {
            list.push({
                ...base,
                ref: `TXN-${order.number.slice(4, 12)}-${order.number.slice(-4)}R`,
                date: new Date(
                    createdOf(order).getTime() + 0.6 * DAY,
                ).toISOString(),
                type: 'Refund',
                gross: -money.base,
                deductions: -(money.platformFee + order.discount),
                net: -money.entitlement,
                payment: 'refunded',
                settlement: 'refunded',
            });
        }
    }

    for (const payout of samplePayouts) {
        list.push({
            ref: payout.ref,
            date: payout.completedAt,
            type: 'Payout',
            gross: -payout.amount,
            deductions: 0,
            net: -payout.amount,
            payment: 'completed',
            settlement: 'completed',
        });
    }

    return list.sort((a, b) => b.date.localeCompare(a.date));
})();

/* ------------------------------------------------------------------ stock */

export type StockMovementType =
    | 'Sale'
    | 'Restock'
    | 'Damaged'
    | 'Lost'
    | 'Adjustment';

export type SampleMovement = {
    id: string;
    date: string;
    productId: string;
    type: StockMovementType;
    qty: number;
    balanceAfter: number;
    reason: string;
    by: string;
    reference?: string;
};

const OPEN = new Set<OrderStatus>(['new', 'processing', 'ready']);

export const reservedFor = (productId: string, channel?: Channel) =>
    sampleOrders
        .filter(
            (order) =>
                OPEN.has(order.status) &&
                order.payment !== 'failed' &&
                (!channel || order.channel === channel),
        )
        .reduce(
            (sum, order) =>
                sum +
                order.items
                    .filter((item) => item.productId === productId)
                    .reduce((qty, item) => qty + item.qty, 0),
            0,
        );

export const sampleMovements: SampleMovement[] = (() => {
    const WINDOW = 45;
    const random = seeded(909);
    const result: SampleMovement[] = [];

    for (const item of sampleProducts.filter((entry) => entry.weight > 0)) {
        // Sales leave when an order is sent out.
        const sales = sampleOrders
            .filter(
                (order) =>
                    (order.status === 'in_transit' ||
                        order.status === 'delivered') &&
                    order.payment === 'paid' &&
                    createdOf(order) > addDays(TODAY, -WINDOW),
            )
            .flatMap((order) =>
                order.items
                    .filter((line) => line.productId === item.id)
                    .map((line) => ({
                        order,
                        qty: line.qty,
                        at: dispatchedAtOf(order),
                    })),
            )
            .sort((a, b) => b.at.getTime() - a.at.getTime());
        const extras = [
            ...(item.weight % 3 === 0
                ? [
                      {
                          type: 'Damaged' as const,
                          qty: 1,
                          at: addDays(NOW, -(9 + (item.weight % 5))),
                          reason: 'Screen scratched in storage',
                      },
                  ]
                : []),
            ...(item.weight % 7 === 0
                ? [
                      {
                          type: 'Lost' as const,
                          qty: 1,
                          at: addDays(NOW, -(18 + (item.weight % 4))),
                          reason: 'Missing after stock count',
                      },
                  ]
                : []),
        ];
        const restockAt = addDays(NOW, -(10 + Math.floor(random() * 20)));
        const events = [
            ...sales.map((sale) => ({
                kind: 'sale' as const,
                at: sale.at,
                qty: -sale.qty,
                order: sale.order,
            })),
            ...extras.map((extra) => ({
                kind: 'extra' as const,
                at: extra.at,
                qty: -extra.qty,
                type: extra.type,
                reason: extra.reason,
            })),
            { kind: 'restock' as const, at: restockAt, qty: 0 },
        ].sort((a, b) => b.at.getTime() - a.at.getTime());

        let running = item.onHand;

        for (const event of events) {
            if (event.kind === 'restock') {
                // The restock brought the shelf up from a few units.
                const before = 2 + Math.floor(random() * 4);
                const quantity = running - before;

                if (quantity >= 12) {
                    result.push({
                        id: `${item.id}-restock`,
                        date: event.at.toISOString(),
                        productId: item.id,
                        type: 'Restock',
                        qty: quantity,
                        balanceAfter: running,
                        reason: 'Supplier delivery received',
                        by: 'You',
                    });
                    running = before;
                }

                continue;
            }

            const movement: SampleMovement = {
                id: `${item.id}-${event.at.getTime()}`,
                date: event.at.toISOString(),
                productId: item.id,
                type: event.kind === 'sale' ? 'Sale' : event.type,
                qty: event.qty,
                balanceAfter: running,
                reason:
                    event.kind === 'sale'
                        ? 'Sent out with an order'
                        : event.reason,
                by: event.kind === 'sale' ? 'System' : 'You',
                reference:
                    event.kind === 'sale' ? event.order.number : undefined,
            };

            result.push(movement);
            running -= event.qty;
        }
    }

    return result.sort((a, b) => b.date.localeCompare(a.date));
})();

export const lastRestock = (productId: string) =>
    sampleMovements.find(
        (movement) =>
            movement.productId === productId && movement.type === 'Restock',
    );

/* --------------------------------------------------------------- requests */

export type SampleRequest = {
    id: string;
    title: string;
    requirements: string;
    quantity: number;
    budget: string | null;
    area: string;
    postedDaysAgo: number;
    expiresInDays: number;
    status: 'open' | 'offered' | 'accepted' | 'closed';
    offers: number;
    myOffer?: { price: number; delivery: string };
};

export const sampleRequests: SampleRequest[] = [
    {
        id: 'r-1',
        title: '30 office desktop computers',
        requirements:
            'Core i5 or similar, 8GB RAM, 256GB SSD, 21-inch monitor. Warranty required.',
        quantity: 30,
        budget: 'UGX 1,200,000 – 1,500,000 each',
        area: 'Kampala, Nakawa',
        postedDaysAgo: 1,
        expiresInDays: 6,
        status: 'open',
        offers: 2,
    },
    {
        id: 'r-2',
        title: 'Solar-ready LED televisions for a guest house',
        requirements:
            '43-inch Full HD, wall bracket included, 12 months warranty.',
        quantity: 12,
        budget: 'UGX 800,000 – 950,000 each',
        area: 'Entebbe',
        postedDaysAgo: 2,
        expiresInDays: 5,
        status: 'open',
        offers: 1,
    },
    {
        id: 'r-3',
        title: 'Air fryers for a catering business',
        requirements: '4 to 5 litre, digital panel. Delivery to Jinja town.',
        quantity: 6,
        budget: null,
        area: 'Jinja',
        postedDaysAgo: 3,
        expiresInDays: 4,
        status: 'open',
        offers: 3,
    },
    {
        id: 'r-4',
        title: 'Wireless headphones for a school radio club',
        requirements: 'Over-ear, durable. Samples welcome.',
        quantity: 15,
        budget: 'UGX 100,000 – 140,000 each',
        area: 'Mbarara',
        postedDaysAgo: 4,
        expiresInDays: 3,
        status: 'offered',
        offers: 4,
        myOffer: { price: 132_000, delivery: 'Within 4 days' },
    },
    {
        id: 'r-5',
        title: 'Laptops for a training centre',
        requirements: '14-inch, 8GB RAM, at least 256GB storage.',
        quantity: 8,
        budget: 'UGX 1,600,000 – 1,900,000 each',
        area: 'Gulu',
        postedDaysAgo: 6,
        expiresInDays: 2,
        status: 'offered',
        offers: 5,
        myOffer: { price: 1_720_000, delivery: 'Within a week' },
    },
    {
        id: 'r-6',
        title: 'Smartphones for a delivery team',
        requirements: 'Dual SIM, 64GB, strong battery.',
        quantity: 10,
        budget: 'UGX 400,000 – 450,000 each',
        area: 'Kampala, Kololo',
        postedDaysAgo: 9,
        expiresInDays: 0,
        status: 'accepted',
        offers: 3,
        myOffer: { price: 430_000, delivery: 'Within 3 days' },
    },
    {
        id: 'r-7',
        title: 'Kitchen blenders for a juice bar',
        requirements: '1.5 litre, strong motor.',
        quantity: 4,
        budget: 'UGX 90,000 – 110,000 each',
        area: 'Wakiso, Kira',
        postedDaysAgo: 14,
        expiresInDays: 0,
        status: 'closed',
        offers: 2,
    },
    {
        id: 'r-8',
        title: 'Bedside lamps for a small hotel',
        requirements: 'Warm light, simple design.',
        quantity: 20,
        budget: 'UGX 40,000 – 50,000 each',
        area: 'Masaka',
        postedDaysAgo: 20,
        expiresInDays: 0,
        status: 'closed',
        offers: 6,
    },
];

/* ---------------------------------------------------------------- reviews */

export type SampleReview = {
    id: string;
    productId: string;
    author: string;
    rating: number;
    comment: string;
    daysAgo: number;
    reply?: string;
};

export const sampleReviews: SampleReview[] = [
    {
        id: 'rv-1',
        productId: 'p-headphones',
        author: 'Esther Akello',
        rating: 5,
        comment:
            'Clear sound and the battery lasts all day. Delivered the same afternoon.',
        daysAgo: 2,
        reply: 'Thank you Esther, we are glad you enjoy them!',
    },
    {
        id: 'rv-2',
        productId: 'p-phone-x65',
        author: 'Brian Mugisha',
        rating: 4,
        comment: 'Good phone for the price. The charger could be better.',
        daysAgo: 4,
    },
    {
        id: 'rv-3',
        productId: 'p-earbuds',
        author: 'Ruth Atim',
        rating: 5,
        comment: 'Very good, connected immediately.',
        daysAgo: 5,
    },
    {
        id: 'rv-4',
        productId: 'p-watch',
        author: 'Daniel Ssemwogerere',
        rating: 3,
        comment: 'Works well but the strap feels cheap.',
        daysAgo: 8,
    },
    {
        id: 'rv-5',
        productId: 'p-airfryer',
        author: 'Josephine Nabirye',
        rating: 5,
        comment: 'Cooks evenly and easy to clean.',
        daysAgo: 9,
        reply: 'Thanks Josephine! Enjoy the chips.',
    },
    {
        id: 'rv-6',
        productId: 'p-kettle',
        author: 'Moses Kato',
        rating: 4,
        comment: 'Boils fast. Arrived well packed.',
        daysAgo: 12,
    },
    {
        id: 'rv-7',
        productId: 'p-laptop',
        author: 'Harriet Nambi',
        rating: 5,
        comment: 'Fast and the screen is bright. Great for my office work.',
        daysAgo: 15,
    },
    {
        id: 'rv-8',
        productId: 'p-headphones',
        author: 'Samuel Opio',
        rating: 2,
        comment: 'Left ear stopped working after two weeks.',
        daysAgo: 18,
        reply: 'Sorry about this Samuel. Please send us a message and we will replace them.',
    },
    {
        id: 'rv-9',
        productId: 'p-blender',
        author: 'Patricia Nakimera',
        rating: 4,
        comment: 'Strong motor. A bit noisy.',
        daysAgo: 21,
    },
    {
        id: 'rv-10',
        productId: 'p-tv',
        author: 'Isaac Byaruhanga',
        rating: 5,
        comment: 'Picture is sharp and setup was easy.',
        daysAgo: 26,
    },
    {
        id: 'rv-11',
        productId: 'p-earbuds',
        author: 'Winnie Auma',
        rating: 4,
        comment: 'Comfortable and the case charges fast.',
        daysAgo: 30,
    },
    {
        id: 'rv-12',
        productId: 'p-phone-dc',
        author: 'Collins Tumusiime',
        rating: 5,
        comment: 'The cameras are very good for this price.',
        daysAgo: 34,
    },
];

/* ---------------------------------------------------------- conversations */

export type SampleMessage = {
    from: 'them' | 'me';
    text: string;
    minutesAgo: number;
};

export type SampleConversation = {
    id: string;
    kind: 'Customer' | 'Broker' | 'Platform';
    name: string;
    reference?: { label: string; orderNumber?: string; productId?: string };
    unread: number;
    messages: SampleMessage[];
};

const latest = (predicate: (order: SampleOrder) => boolean) =>
    sampleOrders.find(predicate);
const recentDirect = latest(
    (order) =>
        order.channel === 'direct' &&
        order.status !== 'delivered' &&
        order.status !== 'cancelled',
);
const recentBroker = latest(
    (order) => order.channel === 'broker' && order.status !== 'cancelled',
);

export const sampleConversations: SampleConversation[] = [
    {
        id: 'm-1',
        kind: 'Customer',
        name: customerById[recentDirect?.customerId ?? 'c-1'].name,
        reference: {
            label: recentDirect?.number ?? 'Order',
            orderNumber: recentDirect?.number,
        },
        unread: 2,
        messages: [
            {
                from: 'them',
                text: 'Hello, is my order ready for delivery today?',
                minutesAgo: 55,
            },
            {
                from: 'me',
                text: 'Good afternoon. It is being packed now and goes out within two hours.',
                minutesAgo: 40,
            },
            {
                from: 'them',
                text: 'Please call me when the rider is near the gate.',
                minutesAgo: 12,
            },
            {
                from: 'them',
                text: 'The gate is blue, next to the church.',
                minutesAgo: 11,
            },
        ],
    },
    {
        id: 'm-2',
        kind: 'Broker',
        name: 'Grace Nakato',
        reference: {
            label: recentBroker?.number ?? 'Order',
            orderNumber: recentBroker?.number,
        },
        unread: 1,
        messages: [
            {
                from: 'them',
                text: 'My customer says the delivery rider has not called yet.',
                minutesAgo: 140,
            },
            {
                from: 'me',
                text: 'The rider left an hour ago. I will send you the delivery details.',
                minutesAgo: 120,
            },
            {
                from: 'them',
                text: 'Thank you. Can I promote the new smartwatch colours too?',
                minutesAgo: 30,
            },
        ],
    },
    {
        id: 'm-3',
        kind: 'Customer',
        name: 'Esther Akello',
        reference: {
            label: 'Wireless over-ear headphones',
            productId: 'p-headphones',
        },
        unread: 1,
        messages: [
            {
                from: 'them',
                text: 'Do you have the headphones in white?',
                minutesAgo: 300,
            },
            {
                from: 'me',
                text: 'Only black at the moment. A white batch arrives next week.',
                minutesAgo: 270,
            },
        ],
    },
    {
        id: 'm-4',
        kind: 'Broker',
        name: 'Mercy Achieng',
        reference: { label: 'Broker application BRK-1103' },
        unread: 0,
        messages: [
            {
                from: 'them',
                text: 'Hello, I applied to resell your products. Please let me know if you need more details.',
                minutesAgo: 2000,
            },
        ],
    },
    {
        id: 'm-5',
        kind: 'Platform',
        name: 'Platform announcements',
        unread: 0,
        messages: [
            {
                from: 'them',
                text: 'Weekly payouts now run every Friday. Make sure your payout details are up to date.',
                minutesAgo: 4300,
            },
        ],
    },
];

/* ---------------------------------------------------------- notifications */

export type SampleNotification = {
    id: string;
    group:
        | 'Orders'
        | 'Payments'
        | 'Delivery'
        | 'Stock'
        | 'Brokers'
        | 'Messages'
        | 'Settlements'
        | 'Platform';
    text: string;
    minutesAgo: number;
    read: boolean;
    to: string;
};

const todays = sampleOrders.filter(
    (order) => order.status === 'new' || order.status === 'processing',
);

export const sampleNotifications: SampleNotification[] = [
    {
        id: 'n-1',
        group: 'Orders',
        text: `New order ${todays[0]?.number ?? 'AIR-00000000-0001'} is waiting to be accepted.`,
        minutesAgo: 8,
        read: false,
        to: 'orders',
    },
    {
        id: 'n-2',
        group: 'Payments',
        text: `Payment confirmed for ${todays[1]?.number ?? 'a recent order'}.`,
        minutesAgo: 25,
        read: false,
        to: 'orders',
    },
    {
        id: 'n-3',
        group: 'Stock',
        text: 'Wireless earbuds with case is out of stock.',
        minutesAgo: 95,
        read: false,
        to: 'inventory',
    },
    {
        id: 'n-4',
        group: 'Brokers',
        text: 'Mercy Achieng applied to resell your products.',
        minutesAgo: 190,
        read: false,
        to: 'brokers',
    },
    {
        id: 'n-5',
        group: 'Delivery',
        text: 'Kato Ronald marked an order as delivered.',
        minutesAgo: 320,
        read: true,
        to: 'orders',
    },
    {
        id: 'n-6',
        group: 'Messages',
        text: 'Grace Nakato sent you a message.',
        minutesAgo: 400,
        read: true,
        to: 'messages',
    },
    {
        id: 'n-7',
        group: 'Stock',
        text: 'Kitchen blender, 1.5 litre is running low (3 left).',
        minutesAgo: 1500,
        read: true,
        to: 'inventory',
    },
    {
        id: 'n-8',
        group: 'Settlements',
        text: 'Your Friday payout was sent to MTN Mobile Money.',
        minutesAgo: 3200,
        read: true,
        to: 'finances',
    },
    {
        id: 'n-9',
        group: 'Platform',
        text: 'Weekly payouts now run every Friday.',
        minutesAgo: 4300,
        read: true,
        to: 'help',
    },
];

/* ----------------------------------------------------------------- shared */

export const shopTotals = {
    activeProducts: sampleProducts.filter((item) => item.status === 'active')
        .length,
    activeBrokers: activeBrokers.length,
    pendingBrokers: sampleBrokers.filter((item) => item.status === 'pending')
        .length,
};
