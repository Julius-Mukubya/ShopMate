/**
 * SAMPLE records for the Super Admin Centre: people, shops, products and the
 * links between them. Nothing here is a real person, shop or figure.
 *
 * Every other admin sample file builds on these records, so the same shop,
 * product or person carries the same reference on every page.
 */

/* ------------------------------------------------------------ helpers */

/** A small seeded random generator, so the sample is the same on every load. */
export function seeded(seed: number) {
    let state = seed >>> 0;

    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

export const DAY = 86_400_000;
export const NOW = new Date();
export const TODAY = new Date(
    NOW.getFullYear(),
    NOW.getMonth(),
    NOW.getDate(),
).getTime();

/** An ISO time some days (and hours) ago. */
export const ago = (days: number, hour = 10, minute = 0) =>
    new Date(TODAY - days * DAY + hour * 3_600_000 + minute * 60_000)
        .toISOString()
        .slice(0, 19);

export const daysSince = (iso: string) =>
    Math.floor((TODAY - new Date(iso).getTime()) / DAY);

export const pick = <T>(list: readonly T[], random: () => number): T =>
    list[Math.floor(random() * list.length)];

/** The platform charge used by the SAMPLE only. It is not an approved rate. */
export const SAMPLE_PLATFORM_RATE = 0.05;
/** Days after delivery before a sample settlement can be paid out. Sample only. */
export const SAMPLE_HOLDING_DAYS = 7;

/* ------------------------------------------------------------- places */

export type Town = {
    name: string;
    district: string;
    region: 'Central' | 'Eastern' | 'Northern' | 'Western';
    lat: number;
    lng: number;
};

export const towns: Town[] = [
    {
        name: 'Kampala Central',
        district: 'Kampala',
        region: 'Central',
        lat: 0.3136,
        lng: 32.5811,
    },
    {
        name: 'Ntinda',
        district: 'Kampala',
        region: 'Central',
        lat: 0.354,
        lng: 32.614,
    },
    {
        name: 'Nakawa',
        district: 'Kampala',
        region: 'Central',
        lat: 0.3326,
        lng: 32.615,
    },
    {
        name: 'Makindye',
        district: 'Kampala',
        region: 'Central',
        lat: 0.283,
        lng: 32.598,
    },
    {
        name: 'Kawempe',
        district: 'Kampala',
        region: 'Central',
        lat: 0.38,
        lng: 32.56,
    },
    {
        name: 'Wakiso',
        district: 'Wakiso',
        region: 'Central',
        lat: 0.4044,
        lng: 32.4594,
    },
    {
        name: 'Entebbe',
        district: 'Wakiso',
        region: 'Central',
        lat: 0.0512,
        lng: 32.4637,
    },
    {
        name: 'Mukono',
        district: 'Mukono',
        region: 'Central',
        lat: 0.3533,
        lng: 32.7553,
    },
    {
        name: 'Masaka',
        district: 'Masaka',
        region: 'Central',
        lat: -0.3338,
        lng: 31.7341,
    },
    {
        name: 'Jinja',
        district: 'Jinja',
        region: 'Eastern',
        lat: 0.4244,
        lng: 33.2042,
    },
    {
        name: 'Mbale',
        district: 'Mbale',
        region: 'Eastern',
        lat: 1.0827,
        lng: 34.175,
    },
    {
        name: 'Gulu',
        district: 'Gulu',
        region: 'Northern',
        lat: 2.7724,
        lng: 32.2881,
    },
    {
        name: 'Lira',
        district: 'Lira',
        region: 'Northern',
        lat: 2.2499,
        lng: 32.8999,
    },
    {
        name: 'Arua',
        district: 'Arua',
        region: 'Northern',
        lat: 3.0201,
        lng: 30.9111,
    },
    {
        name: 'Mbarara',
        district: 'Mbarara',
        region: 'Western',
        lat: -0.6072,
        lng: 30.6545,
    },
    {
        name: 'Fort Portal',
        district: 'Kabarole',
        region: 'Western',
        lat: 0.671,
        lng: 30.275,
    },
    {
        name: 'Hoima',
        district: 'Hoima',
        region: 'Western',
        lat: 1.4331,
        lng: 31.3524,
    },
];

export const townByName = (name: string) =>
    towns.find((town) => town.name === name) ?? towns[0];

/* ------------------------------------------------------------- people */

export type Verification =
    | 'verified'
    | 'pending'
    | 'unverified'
    | 'rejected'
    | 'more_info';
export type AccountStatus =
    | 'active'
    | 'restricted'
    | 'suspended'
    | 'deletion_requested';
export type Role = 'customer' | 'supplier' | 'broker';

export type SampleUser = {
    id: string;
    name: string;
    email: string;
    phone: string;
    town: string;
    roles: Role[];
    verification: Verification;
    status: AccountStatus;
    joined: string;
    lastActive: string;
    statusReason?: string;
    notes: string[];
};

export type SampleSupplier = {
    id: string;
    userId: string;
    business: string;
    town: string;
    category: string;
    verification: Verification;
    status: 'active' | 'restricted' | 'suspended' | 'applied';
    since: string;
    /** Registered company or individual trader. */
    entity: 'registered_business' | 'individual_trader';
    /** Days taken on average to hand an order to delivery. */
    processingHours: number;
};

export type SampleBroker = {
    id: string;
    userId: string;
    shopName: string;
    town: string;
    verification: Verification;
    status: 'active' | 'restricted' | 'suspended' | 'applied';
    since: string;
};

const firstNames = [
    'Aisha',
    'Brian',
    'Christine',
    'Daniel',
    'Esther',
    'Fred',
    'Grace',
    'Henry',
    'Irene',
    'Joseph',
    'Kevin',
    'Lydia',
    'Moses',
    'Night',
    'Oscar',
    'Patience',
    'Ronald',
    'Sarah',
    'Timothy',
    'Winnie',
    'Allan',
    'Brenda',
    'Collins',
    'Doreen',
    'Edgar',
    'Faith',
    'Gerald',
    'Hadijah',
    'Isaac',
    'Juliet',
];
const lastNames = [
    'Nakato',
    'Ssekandi',
    'Achieng',
    'Okello',
    'Nabirye',
    'Mugisha',
    'Atim',
    'Kato',
    'Namuli',
    'Wanyama',
    'Akello',
    'Tumusiime',
    'Kyomugisha',
    'Ochieng',
    'Nambi',
    'Byaruhanga',
    'Auma',
    'Lubega',
    'Nantongo',
    'Opio',
];

const slug = (name: string) =>
    name
        .toLowerCase()
        .replace(/[^a-z]+/g, '.')
        .replace(/(^\.|\.$)/g, '');

const phoneFor = (index: number) =>
    `+256 7${['7', '0', '5', '8', '4'][index % 5]}${String((index * 7919) % 10)} ${String(100 + ((index * 37) % 900))} ${String(100 + ((index * 53) % 900))}`;

/** The people behind the sample shops, written by hand. */
const keyPeople: Omit<SampleUser, 'email' | 'phone' | 'notes'>[] = [
    {
        id: 'USR-1001',
        name: 'Andrew Ssemakula',
        town: 'Kampala Central',
        roles: ['supplier', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(420),
        lastActive: ago(0, 9, 12),
    },
    {
        id: 'USR-1002',
        name: 'Ruth Kemigisha',
        town: 'Mbarara',
        roles: ['supplier'],
        verification: 'verified',
        status: 'active',
        joined: ago(380),
        lastActive: ago(1, 18),
    },
    {
        id: 'USR-1003',
        name: 'Rose Nalwanga',
        town: 'Kampala Central',
        roles: ['supplier', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(300),
        lastActive: ago(0, 11, 40),
    },
    {
        id: 'USR-1004',
        name: 'Isaac Waiswa',
        town: 'Jinja',
        roles: ['supplier'],
        verification: 'verified',
        status: 'active',
        joined: ago(260),
        lastActive: ago(0, 8, 5),
    },
    {
        id: 'USR-1005',
        name: 'Santo Oryem',
        town: 'Gulu',
        roles: ['supplier'],
        verification: 'pending',
        status: 'active',
        joined: ago(40),
        lastActive: ago(2, 15),
    },
    {
        id: 'USR-1006',
        name: 'Pearl Namaganda',
        town: 'Ntinda',
        roles: ['supplier', 'customer'],
        verification: 'verified',
        status: 'restricted',
        statusReason:
            'Two skincare listings restricted while ingredient labels are checked.',
        joined: ago(210),
        lastActive: ago(0, 7, 30),
    },
    {
        id: 'USR-1007',
        name: 'Hassan Kizito',
        town: 'Mukono',
        roles: ['supplier'],
        verification: 'verified',
        status: 'active',
        joined: ago(190),
        lastActive: ago(3, 12),
    },
    {
        id: 'USR-1008',
        name: 'Agnes Nansubuga',
        town: 'Entebbe',
        roles: ['supplier'],
        verification: 'more_info',
        status: 'active',
        joined: ago(75),
        lastActive: ago(1, 10),
    },
    {
        id: 'USR-1009',
        name: 'Simon Wekesa',
        town: 'Mbale',
        roles: ['supplier'],
        verification: 'verified',
        status: 'suspended',
        statusReason:
            'Suspended after repeated orders were marked sent without delivery.',
        joined: ago(330),
        lastActive: ago(12, 16),
    },
    {
        id: 'USR-1010',
        name: 'Beatrice Kabasinguzi',
        town: 'Fort Portal',
        roles: ['supplier'],
        verification: 'unverified',
        status: 'active',
        joined: ago(18),
        lastActive: ago(0, 13),
    },
    {
        id: 'USR-1011',
        name: 'Brian Ssekandi',
        town: 'Kawempe',
        roles: ['broker', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(290),
        lastActive: ago(0, 10, 20),
    },
    {
        id: 'USR-1012',
        name: 'Aisha Nakato',
        town: 'Makindye',
        roles: ['broker', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(240),
        lastActive: ago(0, 14, 2),
    },
    {
        id: 'USR-1013',
        name: 'David Okello',
        town: 'Lira',
        roles: ['supplier', 'broker', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(350),
        lastActive: ago(0, 6, 45),
    },
    {
        id: 'USR-1014',
        name: 'Grace Atim',
        town: 'Gulu',
        roles: ['broker'],
        verification: 'verified',
        status: 'active',
        joined: ago(150),
        lastActive: ago(1, 20),
    },
    {
        id: 'USR-1015',
        name: 'Ivan Mugisha',
        town: 'Mbarara',
        roles: ['broker', 'customer'],
        verification: 'verified',
        status: 'active',
        joined: ago(120),
        lastActive: ago(0, 9),
    },
    {
        id: 'USR-1016',
        name: 'Sarah Namuli',
        town: 'Wakiso',
        roles: ['broker'],
        verification: 'verified',
        status: 'active',
        joined: ago(95),
        lastActive: ago(0, 12, 10),
    },
    {
        id: 'USR-1017',
        name: 'Joseph Wanyama',
        town: 'Mbale',
        roles: ['broker'],
        verification: 'pending',
        status: 'active',
        joined: ago(9),
        lastActive: ago(0, 16),
    },
    {
        id: 'USR-1018',
        name: 'Patience Akello',
        town: 'Lira',
        roles: ['broker'],
        verification: 'verified',
        status: 'suspended',
        statusReason:
            'Suspended while markup above the agreed limit on three listings is reviewed.',
        joined: ago(200),
        lastActive: ago(6, 11),
    },
];

/** Shoppers, made from name lists so the sample has enough of them. */
const shoppers: Omit<SampleUser, 'email' | 'phone' | 'notes'>[] = (() => {
    const random = seeded(41);
    const list: Omit<SampleUser, 'email' | 'phone' | 'notes'>[] = [];

    for (let index = 0; index < 64; index++) {
        const name = `${firstNames[index % firstNames.length]} ${lastNames[(index * 7 + 3) % lastNames.length]}`;
        const joinedDays = Math.floor(random() * 360);
        const roll = random();
        list.push({
            id: `USR-${1100 + index}`,
            name,
            town: pick(towns, random).name,
            roles: ['customer'],
            verification: roll < 0.55 ? 'verified' : 'unverified',
            status:
                index === 17
                    ? 'suspended'
                    : index === 31
                      ? 'deletion_requested'
                      : index === 44
                        ? 'restricted'
                        : 'active',
            statusReason:
                index === 17
                    ? 'Several accounts used the same phone number to claim one promotion.'
                    : index === 31
                      ? 'Asked for the account to be deleted.'
                      : index === 44
                        ? 'Reviews paused after three reviews were reported as abusive.'
                        : undefined,
            joined: ago(joinedDays, 8 + Math.floor(random() * 12)),
            lastActive: ago(
                Math.min(joinedDays, Math.floor(random() * 20)),
                9 + Math.floor(random() * 10),
            ),
        });
    }

    return list;
})();

export const sampleUsers: SampleUser[] = [...keyPeople, ...shoppers].map(
    (person, index) => ({
        ...person,
        email: `${slug(person.name)}@example.ug`,
        phone: phoneFor(index + 3),
        notes:
            person.id === 'USR-1013'
                ? [
                      'Sells his own sneakers and promotes Nile Tech and Jinja Home Living products. Keep both roles.',
                  ]
                : person.id === 'USR-1009'
                  ? ['Asked for a call before any decision on reinstatement.']
                  : [],
    }),
);

export const userById = (id: string) =>
    sampleUsers.find((user) => user.id === id);

export const sampleSuppliers: SampleSupplier[] = [
    {
        id: 'SUP-201',
        userId: 'USR-1001',
        business: 'Nile Tech Supplies',
        town: 'Kampala Central',
        category: 'gadget',
        verification: 'verified',
        status: 'active',
        since: ago(420),
        entity: 'registered_business',
        processingHours: 14,
    },
    {
        id: 'SUP-202',
        userId: 'USR-1002',
        business: 'Ankole Dairy & Foods',
        town: 'Mbarara',
        category: 'groceries',
        verification: 'verified',
        status: 'active',
        since: ago(380),
        entity: 'registered_business',
        processingHours: 20,
    },
    {
        id: 'SUP-203',
        userId: 'USR-1003',
        business: 'Mama Rose Fabrics',
        town: 'Kampala Central',
        category: 'fashion',
        verification: 'verified',
        status: 'active',
        since: ago(300),
        entity: 'individual_trader',
        processingHours: 9,
    },
    {
        id: 'SUP-204',
        userId: 'USR-1004',
        business: 'Jinja Home Living',
        town: 'Jinja',
        category: 'home-living',
        verification: 'verified',
        status: 'active',
        since: ago(260),
        entity: 'registered_business',
        processingHours: 26,
    },
    {
        id: 'SUP-205',
        userId: 'USR-1005',
        business: 'Gulu Agro Inputs',
        town: 'Gulu',
        category: 'agri-farm',
        verification: 'pending',
        status: 'applied',
        since: ago(40),
        entity: 'registered_business',
        processingHours: 30,
    },
    {
        id: 'SUP-206',
        userId: 'USR-1006',
        business: 'Pearl Beauty House',
        town: 'Ntinda',
        category: 'skincare',
        verification: 'verified',
        status: 'restricted',
        since: ago(210),
        entity: 'individual_trader',
        processingHours: 11,
    },
    {
        id: 'SUP-207',
        userId: 'USR-1007',
        business: 'Mukono Hardware Centre',
        town: 'Mukono',
        category: 'tools-hardware',
        verification: 'verified',
        status: 'active',
        since: ago(190),
        entity: 'registered_business',
        processingHours: 18,
    },
    {
        id: 'SUP-208',
        userId: 'USR-1008',
        business: 'Entebbe Kids Corner',
        town: 'Entebbe',
        category: 'baby-kids',
        verification: 'more_info',
        status: 'active',
        since: ago(75),
        entity: 'individual_trader',
        processingHours: 16,
    },
    {
        id: 'SUP-209',
        userId: 'USR-1009',
        business: 'Elgon Coffee Traders',
        town: 'Mbale',
        category: 'groceries',
        verification: 'verified',
        status: 'suspended',
        since: ago(330),
        entity: 'registered_business',
        processingHours: 52,
    },
    {
        id: 'SUP-210',
        userId: 'USR-1010',
        business: 'Rwenzori Crafts',
        town: 'Fort Portal',
        category: 'home-living',
        verification: 'unverified',
        status: 'applied',
        since: ago(18),
        entity: 'individual_trader',
        processingHours: 0,
    },
    {
        id: 'SUP-211',
        userId: 'USR-1013',
        business: 'Okello Traders',
        town: 'Lira',
        category: 'fashion',
        verification: 'verified',
        status: 'active',
        since: ago(350),
        entity: 'individual_trader',
        processingHours: 12,
    },
];

export const sampleBrokers: SampleBroker[] = [
    {
        id: 'BRK-301',
        userId: 'USR-1011',
        shopName: 'Brian Deals UG',
        town: 'Kawempe',
        verification: 'verified',
        status: 'active',
        since: ago(290),
    },
    {
        id: 'BRK-302',
        userId: 'USR-1012',
        shopName: "Aisha's Picks",
        town: 'Makindye',
        verification: 'verified',
        status: 'active',
        since: ago(240),
    },
    {
        id: 'BRK-303',
        userId: 'USR-1013',
        shopName: 'Okello Traders',
        town: 'Lira',
        verification: 'verified',
        status: 'active',
        since: ago(340),
    },
    {
        id: 'BRK-304',
        userId: 'USR-1014',
        shopName: 'Gulu Market Link',
        town: 'Gulu',
        verification: 'verified',
        status: 'active',
        since: ago(150),
    },
    {
        id: 'BRK-305',
        userId: 'USR-1015',
        shopName: 'Mbarara Smart Buys',
        town: 'Mbarara',
        verification: 'verified',
        status: 'active',
        since: ago(120),
    },
    {
        id: 'BRK-306',
        userId: 'USR-1016',
        shopName: 'Beauty by Sarah',
        town: 'Wakiso',
        verification: 'verified',
        status: 'active',
        since: ago(95),
    },
    {
        id: 'BRK-307',
        userId: 'USR-1017',
        shopName: 'Mbale Online Shop',
        town: 'Mbale',
        verification: 'pending',
        status: 'applied',
        since: ago(9),
    },
    {
        id: 'BRK-308',
        userId: 'USR-1018',
        shopName: 'Quick Mart Lira',
        town: 'Lira',
        verification: 'verified',
        status: 'suspended',
        since: ago(200),
    },
];

export const supplierById = (id: string) =>
    sampleSuppliers.find((supplier) => supplier.id === id);
export const brokerById = (id: string) =>
    sampleBrokers.find((broker) => broker.id === id);

/* -------------------------------------------------------------- shops */

export type SampleShop = {
    id: string;
    name: string;
    ownerUserId: string;
    managerUserIds: string[];
    /** Whose shop it is: a supplier's, a broker's, or a trader's mixed shop. */
    kind: 'supplier' | 'broker' | 'trader';
    supplierId?: string;
    brokerId?: string;
    category: string;
    town: string;
    followers: number;
    rating: number;
    reviews: number;
    verification: Verification;
    visibility: 'public' | 'hidden';
    status: 'active' | 'restricted' | 'under_review' | 'suspended';
    featured: boolean;
    opened: string;
    /** Visits in the last 30 days. */
    visits: number;
    tagline: string;
    pendingName?: string;
};

export const sampleShops: SampleShop[] = [
    ...sampleSuppliers
        .filter((supplier) => supplier.id !== 'SUP-211')
        .map((supplier, index): SampleShop => {
            const random = seeded(500 + index);

            return {
                id: `SHP-${401 + index}`,
                name: supplier.business,
                ownerUserId: supplier.userId,
                managerUserIds:
                    supplier.id === 'SUP-204'
                        ? ['USR-1013']
                        : supplier.id === 'SUP-202'
                          ? ['USR-1015']
                          : [],
                kind: 'supplier',
                supplierId: supplier.id,
                category: supplier.category,
                town: supplier.town,
                followers: Math.floor(40 + random() * 1800),
                rating:
                    supplier.status === 'applied'
                        ? 0
                        : Math.round((3.6 + random() * 1.3) * 10) / 10,
                reviews:
                    supplier.status === 'applied'
                        ? 0
                        : Math.floor(8 + random() * 220),
                verification: supplier.verification,
                visibility:
                    supplier.status === 'suspended' ||
                    supplier.status === 'applied'
                        ? 'hidden'
                        : 'public',
                status:
                    supplier.status === 'applied'
                        ? 'under_review'
                        : supplier.status,
                featured: ['SUP-201', 'SUP-203', 'SUP-204'].includes(
                    supplier.id,
                ),
                opened: supplier.since,
                visits: Math.floor(300 + random() * 9000),
                tagline: {
                    gadget: 'Phones, audio and laptops with local warranty.',
                    groceries: 'Fresh staples from farms near you.',
                    fashion: 'Kitenge, gomesi and everyday wear.',
                    'home-living': 'Furniture and kitchen goods for the home.',
                    'agri-farm': 'Seed, tools and inputs for farmers.',
                    skincare: 'Skincare and beauty sets.',
                    'tools-hardware': 'Tools and building hardware.',
                    'baby-kids': 'Baby care, clothes and school bags.',
                }[supplier.category] as string,
                pendingName:
                    supplier.id === 'SUP-207'
                        ? 'Mukono Hardware & Building Supplies'
                        : undefined,
            };
        }),
    ...sampleBrokers.map((broker, index): SampleShop => {
        const random = seeded(700 + index);
        const trader = broker.id === 'BRK-303';

        return {
            id: `SHP-${450 + index}`,
            name: broker.shopName,
            ownerUserId: broker.userId,
            managerUserIds: [],
            kind: trader ? 'trader' : 'broker',
            brokerId: broker.id,
            supplierId: trader ? 'SUP-211' : undefined,
            category: trader
                ? 'fashion'
                : broker.id === 'BRK-306'
                  ? 'skincare'
                  : 'gadget',
            town: broker.town,
            followers: Math.floor(20 + random() * 1400),
            rating:
                broker.status === 'applied'
                    ? 0
                    : Math.round((3.8 + random() * 1.1) * 10) / 10,
            reviews:
                broker.status === 'applied'
                    ? 0
                    : Math.floor(5 + random() * 120),
            verification: broker.verification,
            visibility: broker.status === 'active' ? 'public' : 'hidden',
            status:
                broker.status === 'applied' ? 'under_review' : broker.status,
            featured: broker.id === 'BRK-302',
            opened: broker.since,
            visits: Math.floor(200 + random() * 7000),
            tagline: trader
                ? 'My own sneakers, plus phones and home goods from partner suppliers.'
                : 'Hand-picked deals from verified suppliers.',
        };
    }),
];

export const shopById = (id: string) =>
    sampleShops.find((shop) => shop.id === id);
export const shopOfSupplier = (supplierId: string) =>
    sampleShops.find(
        (shop) => shop.supplierId === supplierId && shop.kind === 'supplier',
    ) ?? sampleShops.find((shop) => shop.supplierId === supplierId);
export const shopOfBroker = (brokerId: string) =>
    sampleShops.find((shop) => shop.brokerId === brokerId);

/* ---------------------------------------------------------- catalogue */

export const categoryNames: Record<string, string> = {
    gadget: 'Electronics',
    groceries: 'Groceries',
    fashion: 'Fashion',
    'home-living': 'Home & Living',
    'agri-farm': 'Agriculture & Farming',
    skincare: 'Beauty & Skincare',
    'tools-hardware': 'Tools & Hardware',
    'baby-kids': 'Baby & Kids',
    'health-wellness': 'Health & Wellness',
    'sports-fitness': 'Sports & Fitness',
    'books-stationery': 'Books & Stationery',
    automotive: 'Automotive',
};

export type Moderation =
    | 'approved'
    | 'pending'
    | 'changes_requested'
    | 'restricted'
    | 'removed';

export type SampleProduct = {
    id: string;
    sku: string;
    name: string;
    image: string;
    category: string;
    subcategory: string;
    supplierId: string;
    /** The supplier's own price. Brokers add their markup on top. */
    price: number;
    stock: number;
    variants: { label: string; sku: string; stock: number }[];
    moderation: Moderation;
    visibility: 'visible' | 'hidden';
    published: string | null;
    updated: string;
    views: number;
    reports: number;
    brokerAllowed: boolean;
    /** The most a broker may add, as a share of the supplier price. */
    maxMarkup: number;
    description: string;
    specs: [string, string][];
    dimensions: string;
    /** Which of the guided photos the supplier has added. */
    photos: string[];
};

const art = (name: string) => `/images/illustrations/products/${name}.svg`;

const productRows: [
    string,
    string,
    string,
    string,
    string,
    string,
    number,
    number,
    Partial<SampleProduct>?,
][] = [
    [
        'SUP-201',
        'Smartphone 6.5" display, 128GB',
        'phone-blue',
        'gadget',
        'Phones',
        'PH-X65',
        620_000,
        18,
        {
            variants: [
                { label: 'Blue', sku: 'PH-X65-BLU', stock: 11 },
                { label: 'Black', sku: 'PH-X65-BLK', stock: 7 },
            ],
        },
    ],
    [
        'SUP-201',
        'Smartphone 6.1" display, 64GB',
        'phone-coral',
        'gadget',
        'Phones',
        'PH-X61',
        410_000,
        24,
    ],
    [
        'SUP-201',
        'Wireless earbuds with charging case',
        'earbuds',
        'gadget',
        'Audio',
        'AU-EB2',
        85_000,
        3,
    ],
    [
        'SUP-201',
        'Wireless over-ear headphones',
        'headphones',
        'gadget',
        'Audio',
        'AU-OE1',
        145_000,
        0,
    ],
    [
        'SUP-201',
        'Laptop 14", 8GB RAM, 256GB SSD',
        'laptop',
        'gadget',
        'Computers',
        'PC-L14',
        1_850_000,
        6,
    ],
    [
        'SUP-201',
        'Smartwatch with heart-rate sensor',
        'smartwatch',
        'gadget',
        'Wearables',
        'WR-SW3',
        165_000,
        12,
    ],
    [
        'SUP-201',
        'Smart TV 43", full HD',
        'television',
        'gadget',
        'TV & Video',
        'TV-43F',
        1_150_000,
        4,
        { moderation: 'pending', published: null, visibility: 'hidden' },
    ],
    [
        'SUP-202',
        'Sunflower cooking oil, 5 litres',
        'rice-oil',
        'groceries',
        'Cooking oil',
        'GR-OIL5',
        52_000,
        140,
    ],
    [
        'SUP-202',
        'Weekly grocery basket (family)',
        'grocery-basket',
        'groceries',
        'Baskets',
        'GR-BSK',
        95_000,
        30,
    ],
    [
        'SUP-203',
        'Kitenge wrap dress',
        'dress',
        'fashion',
        'Dresses',
        'FA-KDR',
        75_000,
        26,
        {
            variants: [
                { label: 'Size M', sku: 'FA-KDR-M', stock: 10 },
                { label: 'Size L', sku: 'FA-KDR-L', stock: 9 },
                { label: 'Size XL', sku: 'FA-KDR-XL', stock: 7 },
            ],
        },
    ],
    [
        'SUP-203',
        'Printed cotton T-shirt',
        'tshirt',
        'fashion',
        'Tops',
        'FA-TSH',
        30_000,
        60,
    ],
    [
        'SUP-203',
        'Leather handbag',
        'handbag',
        'fashion',
        'Bags',
        'FA-HBG',
        120_000,
        8,
    ],
    [
        'SUP-204',
        'Three-seater fabric sofa',
        'sofa',
        'home-living',
        'Furniture',
        'HM-SF3',
        2_400_000,
        3,
    ],
    [
        'SUP-204',
        'Wooden dining chair',
        'chair',
        'home-living',
        'Furniture',
        'HM-CHR',
        180_000,
        22,
    ],
    [
        'SUP-204',
        'Bedside lamp',
        'lamp',
        'home-living',
        'Lighting',
        'HM-LMP',
        65_000,
        15,
    ],
    [
        'SUP-204',
        'Electric kettle 1.7L',
        'kettle',
        'home-living',
        'Kitchen',
        'HM-KTL',
        68_000,
        34,
    ],
    [
        'SUP-204',
        'Blender 1.5L',
        'blender',
        'home-living',
        'Kitchen',
        'HM-BLD',
        155_000,
        9,
    ],
    [
        'SUP-204',
        'Air fryer 4L',
        'air-fryer',
        'home-living',
        'Kitchen',
        'HM-AFR',
        320_000,
        2,
    ],
    [
        'SUP-205',
        'Sesame (simsim) seed, 5kg',
        'grocery-basket',
        'agri-farm',
        'Seed',
        'AG-SIM',
        60_000,
        80,
        { moderation: 'pending', published: null, visibility: 'hidden' },
    ],
    [
        'SUP-206',
        'Shea butter body lotion',
        'lotion',
        'skincare',
        'Body care',
        'SK-SHB',
        38_000,
        45,
        { moderation: 'restricted', visibility: 'hidden', reports: 3 },
    ],
    [
        'SUP-206',
        'Five-step skincare set',
        'skincare-set',
        'skincare',
        'Sets',
        'SK-SET',
        210_000,
        14,
        { moderation: 'changes_requested', reports: 1 },
    ],
    [
        'SUP-207',
        'Cordless drill with two batteries',
        'drill',
        'tools-hardware',
        'Power tools',
        'TL-DRL',
        280_000,
        11,
    ],
    [
        'SUP-207',
        'Steel toolbox, 3 trays',
        'toolbox',
        'tools-hardware',
        'Storage',
        'TL-BOX',
        95_000,
        19,
    ],
    [
        'SUP-208',
        'Anti-colic baby bottle set',
        'baby-bottle',
        'baby-kids',
        'Feeding',
        'BB-BTL',
        45_000,
        38,
    ],
    [
        'SUP-208',
        'Cotton baby onesie, pack of 3',
        'baby-onesie',
        'baby-kids',
        'Clothing',
        'BB-ONS',
        42_000,
        0,
    ],
    [
        'SUP-208',
        'School backpack',
        'backpack',
        'baby-kids',
        'School',
        'BB-BPK',
        58_000,
        25,
    ],
    [
        'SUP-209',
        'Elgon Arabica coffee, 1kg',
        'grocery-basket',
        'groceries',
        'Coffee & tea',
        'GR-COF',
        48_000,
        70,
        { visibility: 'hidden' },
    ],
    [
        'SUP-210',
        'Clay vase with plant',
        'vase-plant',
        'home-living',
        'Decor',
        'HM-VSE',
        55_000,
        12,
        { moderation: 'pending', published: null, visibility: 'hidden' },
    ],
    [
        'SUP-211',
        'Canvas sneakers, red',
        'sneakers-red',
        'fashion',
        'Shoes',
        'FA-SNR',
        95_000,
        16,
        {
            variants: [
                { label: 'Size 40', sku: 'FA-SNR-40', stock: 5 },
                { label: 'Size 42', sku: 'FA-SNR-42', stock: 6 },
                { label: 'Size 44', sku: 'FA-SNR-44', stock: 5 },
            ],
        },
    ],
    [
        'SUP-211',
        'Canvas sneakers, white',
        'sneakers-white',
        'fashion',
        'Shoes',
        'FA-SNW',
        95_000,
        4,
        { reports: 2 },
    ],
];

const photoSets = [
    ['front', 'back', 'left', 'right', 'top', 'bottom', 'detail'],
    ['front', 'back', 'left', 'right', 'detail'],
    ['front', 'back', 'detail'],
    ['front'],
];

export const sampleProducts: SampleProduct[] = productRows.map(
    (
        [
            supplierId,
            name,
            image,
            category,
            subcategory,
            sku,
            price,
            stock,
            extra,
        ],
        index,
    ) => {
        const random = seeded(900 + index);
        const supplier = supplierById(supplierId);
        const blocked =
            supplier?.status === 'suspended' || supplier?.status === 'applied';

        return {
            id: `PRD-${5001 + index}`,
            sku,
            name,
            image: art(image),
            category,
            subcategory,
            supplierId,
            price,
            stock,
            variants: [],
            moderation: 'approved',
            visibility: blocked ? 'hidden' : 'visible',
            published: ago(Math.floor(20 + random() * 200)),
            updated: ago(Math.floor(random() * 15), 9 + (index % 8)),
            views: Math.floor(120 + random() * 2600),
            reports: 0,
            brokerAllowed: !['SUP-205', 'SUP-210'].includes(supplierId),
            maxMarkup: [0.1, 0.15, 0.2][index % 3],
            description: `${name}. Sold by ${supplier?.business ?? 'a supplier'} and sent from ${supplier?.town ?? 'Kampala'}.`,
            specs: [
                ['Brand', supplier?.business.split(' ')[0] ?? 'Generic'],
                ['Condition', 'New'],
                ['Warranty', category === 'gadget' ? '12 months' : 'None'],
                ['Origin', index % 2 ? 'Imported' : 'Made in Uganda'],
            ],
            dimensions:
                category === 'home-living'
                    ? '80 × 60 × 45 cm, 12 kg'
                    : '20 × 12 × 8 cm, 0.6 kg',
            photos: photoSets[index % photoSets.length],
            ...extra,
        };
    },
);

export const productById = (id: string) =>
    sampleProducts.find((product) => product.id === id);

/** Reserved units are held for unpaid or unsent orders. Worked out in commerce. */

/* ------------------------------------------------- broker partnerships */

export type Partnership = {
    id: string;
    supplierId: string;
    brokerId: string;
    status: 'pending' | 'active' | 'rejected' | 'suspended' | 'terminated';
    /** The most the broker may add on the supplier price. */
    maxMarkup: number;
    started: string;
    ended?: string;
    note?: string;
};

export const partnerships: Partnership[] = [
    ['SUP-201', 'BRK-301', 'active', 0.15, 250],
    ['SUP-201', 'BRK-302', 'active', 0.15, 200],
    ['SUP-201', 'BRK-303', 'active', 0.12, 300],
    ['SUP-201', 'BRK-305', 'active', 0.15, 100],
    ['SUP-203', 'BRK-302', 'active', 0.2, 180],
    ['SUP-203', 'BRK-304', 'active', 0.2, 120],
    ['SUP-204', 'BRK-303', 'active', 0.15, 240],
    ['SUP-204', 'BRK-301', 'active', 0.1, 90],
    ['SUP-202', 'BRK-305', 'active', 0.1, 110],
    ['SUP-206', 'BRK-306', 'suspended', 0.2, 80],
    ['SUP-207', 'BRK-301', 'active', 0.12, 60],
    ['SUP-208', 'BRK-302', 'pending', 0.15, 3],
    ['SUP-207', 'BRK-304', 'pending', 0.12, 1],
    ['SUP-201', 'BRK-308', 'terminated', 0.15, 190],
    ['SUP-209', 'BRK-304', 'terminated', 0.1, 150],
    ['SUP-204', 'BRK-307', 'rejected', 0.15, 6],
].map(([supplierId, brokerId, status, maxMarkup, days], index) => ({
    id: `REL-${701 + index}`,
    supplierId: supplierId as string,
    brokerId: brokerId as string,
    status: status as Partnership['status'],
    maxMarkup: maxMarkup as number,
    started: ago(days as number),
    ended:
        status === 'terminated'
            ? ago(Math.floor((days as number) / 3))
            : undefined,
    note:
        brokerId === 'BRK-308'
            ? 'Ended by the supplier after markup went above the agreed 15%.'
            : status === 'suspended'
              ? 'Paused while the supplier’s skincare listings are reviewed.'
              : status === 'rejected'
                ? 'The supplier declined: the broker is not yet verified.'
                : undefined,
}));

export type BrokerListing = {
    id: string;
    productId: string;
    brokerId: string;
    /** The broker's markup in UGX per unit. */
    markup: number;
    status: 'active' | 'paused' | 'removed';
    since: string;
    /** Above the partnership limit: a markup violation. */
    violation?: boolean;
};

export const brokerListings: BrokerListing[] = (() => {
    const list: BrokerListing[] = [];
    let next = 6001;

    partnerships
        .filter((link) =>
            ['active', 'suspended', 'terminated'].includes(link.status),
        )
        .forEach((link, linkIndex) => {
            sampleProducts
                .filter(
                    (product) =>
                        product.supplierId === link.supplierId &&
                        product.moderation === 'approved' &&
                        product.brokerAllowed,
                )
                .slice(0, 4)
                .forEach((product, index) => {
                    const share =
                        link.maxMarkup * (0.5 + ((linkIndex + index) % 4) / 8);
                    const violation = link.brokerId === 'BRK-308' && index < 3;
                    list.push({
                        id: `LST-${next++}`,
                        productId: product.id,
                        brokerId: link.brokerId,
                        markup:
                            Math.round(
                                (product.price *
                                    (violation
                                        ? link.maxMarkup + 0.1
                                        : share)) /
                                    1000,
                            ) * 1000,
                        status:
                            link.status === 'active'
                                ? index === 3 && linkIndex % 3 === 0
                                    ? 'paused'
                                    : 'active'
                                : 'removed',
                        since: ago(
                            Math.max(
                                daysSince(link.started) - 5 - index * 3,
                                1,
                            ),
                        ),
                        violation,
                    });
                });
        });

    return list;
})();

export const listingById = (id: string) =>
    brokerListings.find((listing) => listing.id === id);

export type Delegation = {
    id: string;
    supplierId: string;
    /** The person helping to run the business. */
    managerUserId: string;
    permissions: string[];
    status: 'active' | 'pending' | 'revoked';
    granted: string;
    revoked?: string;
    lastAction: string;
};

export const delegations: Delegation[] = [
    {
        id: 'DLG-801',
        supplierId: 'SUP-204',
        managerUserId: 'USR-1013',
        permissions: [
            'Add and edit products',
            'Update stock',
            'Reply to buyers',
        ],
        status: 'active',
        granted: ago(120),
        lastAction: ago(1, 15),
    },
    {
        id: 'DLG-802',
        supplierId: 'SUP-202',
        managerUserId: 'USR-1015',
        permissions: ['Add and edit products', 'Process orders'],
        status: 'active',
        granted: ago(60),
        lastAction: ago(0, 9),
    },
    {
        id: 'DLG-803',
        supplierId: 'SUP-208',
        managerUserId: 'USR-1012',
        permissions: ['Add and edit products'],
        status: 'pending',
        granted: ago(2),
        lastAction: ago(2),
    },
    {
        id: 'DLG-804',
        supplierId: 'SUP-209',
        managerUserId: 'USR-1014',
        permissions: [
            'Add and edit products',
            'Process orders',
            'Update stock',
        ],
        status: 'revoked',
        granted: ago(200),
        revoked: ago(30),
        lastAction: ago(31),
    },
];

/* --------------------------------------------------------------- names */

export const nameOfUser = (id?: string) =>
    (id && userById(id)?.name) || 'Unknown';
export const nameOfSupplier = (id?: string) =>
    (id && supplierById(id)?.business) || '—';
export const nameOfBroker = (id?: string) =>
    (id && brokerById(id)?.shopName) || '—';
export const nameOfShop = (id?: string) => (id && shopById(id)?.name) || '—';
