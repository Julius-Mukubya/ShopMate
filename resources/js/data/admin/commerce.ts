/**
 * SAMPLE trading records for the Super Admin Centre: orders and everything
 * that follows from them (payments, deliveries, settlements, payouts,
 * refunds, returns and disputes), plus buyer requests.
 *
 * Money is worked out once, per order, and every other record adds up from
 * it, so the finance pages reconcile with the orders:
 *
 *   customer pays = goods + broker markup − discount + delivery fee
 *   supplier gets = goods − platform charge + delivery fee (− discount, when
 *                   the supplier funds it)
 *   broker gets   = broker markup
 *   platform gets = platform charge (− discount, when the platform funds it)
 *
 * The platform charge uses SAMPLE_PLATFORM_RATE, which is not an approved rate.
 */

import {
    ago,
    brokerListings,
    DAY,
    daysSince,
    pick,
    productById,
    SAMPLE_HOLDING_DAYS,
    SAMPLE_PLATFORM_RATE,
    sampleBrokers,
    sampleProducts,
    sampleSuppliers,
    sampleUsers,
    seeded,
    shopOfBroker,
    shopOfSupplier,
    supplierById,
    TODAY,
    towns,
} from '@/data/admin/base';

/* ---------------------------------------------------------- the team */

export type AdminRoleId =
    | 'super'
    | 'marketplace'
    | 'finance'
    | 'verification'
    | 'moderator'
    | 'operations'
    | 'support'
    | 'marketing'
    | 'analytics'
    | 'readonly';

export type SampleAdmin = {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: AdminRoleId;
    status: 'active' | 'invited' | 'disabled';
    lastActive: string;
    added: string;
    twoFactor: boolean;
    primary?: boolean;
};

export const sampleAdmins: SampleAdmin[] = [
    {
        id: 'ADM-01',
        name: 'Ruth Nambi',
        email: 'ruth.nambi@example.ug',
        phone: '+256 772 410 220',
        role: 'super',
        status: 'active',
        lastActive: ago(0, 8, 2),
        added: ago(500),
        twoFactor: true,
        primary: true,
    },
    {
        id: 'ADM-02',
        name: 'Peter Kato',
        email: 'peter.kato@example.ug',
        phone: '+256 701 223 914',
        role: 'marketplace',
        status: 'active',
        lastActive: ago(0, 10, 30),
        added: ago(400),
        twoFactor: true,
    },
    {
        id: 'ADM-03',
        name: 'Hellen Achieng',
        email: 'hellen.achieng@example.ug',
        phone: '+256 782 554 101',
        role: 'finance',
        status: 'active',
        lastActive: ago(0, 9, 15),
        added: ago(380),
        twoFactor: true,
    },
    {
        id: 'ADM-04',
        name: 'Moses Tumusiime',
        email: 'moses.tumusiime@example.ug',
        phone: '+256 755 300 812',
        role: 'verification',
        status: 'active',
        lastActive: ago(0, 11),
        added: ago(260),
        twoFactor: false,
    },
    {
        id: 'ADM-05',
        name: 'Esther Nabirye',
        email: 'esther.nabirye@example.ug',
        phone: '+256 774 619 007',
        role: 'moderator',
        status: 'active',
        lastActive: ago(1, 17),
        added: ago(240),
        twoFactor: true,
    },
    {
        id: 'ADM-06',
        name: 'Daniel Ochieng',
        email: 'daniel.ochieng@example.ug',
        phone: '+256 703 118 452',
        role: 'operations',
        status: 'active',
        lastActive: ago(0, 7, 40),
        added: ago(220),
        twoFactor: true,
    },
    {
        id: 'ADM-07',
        name: 'Joan Auma',
        email: 'joan.auma@example.ug',
        phone: '+256 789 902 336',
        role: 'support',
        status: 'active',
        lastActive: ago(0, 12, 5),
        added: ago(180),
        twoFactor: false,
    },
    {
        id: 'ADM-08',
        name: 'Kenneth Byaruhanga',
        email: 'kenneth.byaruhanga@example.ug',
        phone: '+256 706 775 140',
        role: 'marketing',
        status: 'active',
        lastActive: ago(2, 14),
        added: ago(150),
        twoFactor: true,
    },
    {
        id: 'ADM-09',
        name: 'Lydia Kyomugisha',
        email: 'lydia.kyomugisha@example.ug',
        phone: '+256 751 680 223',
        role: 'analytics',
        status: 'invited',
        lastActive: ago(3),
        added: ago(3),
        twoFactor: false,
    },
    {
        id: 'ADM-10',
        name: 'External auditor',
        email: 'audit@example.ug',
        phone: '—',
        role: 'readonly',
        status: 'disabled',
        lastActive: ago(45, 10),
        added: ago(120),
        twoFactor: true,
    },
];

export const adminById = (id: string) =>
    sampleAdmins.find((admin) => admin.id === id);
export const nameOfAdmin = (id?: string) =>
    (id && adminById(id)?.name) || 'Unassigned';

/* ------------------------------------------------------------- orders */

export type OrderStatus =
    | 'new'
    | 'processing'
    | 'awaiting_dispatch'
    | 'in_transit'
    | 'delivered'
    | 'cancelled'
    | 'returned'
    | 'disputed';
export type PaymentStatus =
    | 'unpaid'
    | 'paid'
    | 'failed'
    | 'refunded'
    | 'partially_refunded';
export type DeliveryStatus =
    | 'not_started'
    | 'awaiting_dispatch'
    | 'assigned'
    | 'in_transit'
    | 'delivered'
    | 'failed'
    | 'returned'
    | 'cancelled';
export type SettlementStatus =
    | 'not_due'
    | 'pending'
    | 'awaiting_eligibility'
    | 'available'
    | 'paid_out'
    | 'on_hold'
    | 'reversed'
    | 'failed';

export type OrderItem = {
    productId: string;
    variant?: string;
    qty: number;
    /** The supplier's price per unit. */
    unitPrice: number;
    /** The broker's markup per unit; 0 for a direct sale. */
    unitMarkup: number;
};

export type TimelineEvent = {
    at: string;
    text: string;
    by: string;
    from?: string;
    to?: string;
    note?: string;
};

export type SampleOrder = {
    id: string;
    placed: string;
    customerId: string;
    shopId: string;
    supplierId: string;
    brokerId?: string;
    channel: 'direct' | 'broker';
    items: OrderItem[];
    method: 'MTN Mobile Money' | 'Airtel Money' | 'Card';
    town: string;
    status: OrderStatus;
    payment: PaymentStatus;
    delivery: DeliveryStatus;
    settlement: SettlementStatus;
    discount: number;
    discountFundedBy: 'supplier' | 'platform' | null;
    promoCode?: string;
    deliveryFee: number;
    deliveredAt?: string;
    /** Should have arrived by now but has not. */
    overdue: boolean;
    goods: number;
    markup: number;
    total: number;
    platformCharge: number;
    supplierShare: number;
    brokerShare: number;
    platformShare: number;
    /** Money given back to the customer. */
    refunded: number;
    /** How the refund is taken back from each party. */
    refundSplit: { supplier: number; broker: number; platform: number };
    events: TimelineEvent[];
    notes: string[];
};

const methods = ['MTN Mobile Money', 'Airtel Money', 'Card'] as const;
const sellable = sampleProducts.filter(
    (product) => product.moderation === 'approved' && product.published,
);
const customers = sampleUsers.filter((user) => user.roles.includes('customer'));

const time = (iso: string, plusHours: number) =>
    new Date(new Date(iso).getTime() + plusHours * 3_600_000)
        .toISOString()
        .slice(0, 19);

function money(
    order: Omit<
        SampleOrder,
        | 'goods'
        | 'markup'
        | 'total'
        | 'platformCharge'
        | 'supplierShare'
        | 'brokerShare'
        | 'platformShare'
        | 'refunded'
        | 'refundSplit'
    >,
): SampleOrder {
    const goods = order.items.reduce(
        (sum, item) => sum + item.unitPrice * item.qty,
        0,
    );
    const markup = order.items.reduce(
        (sum, item) => sum + item.unitMarkup * item.qty,
        0,
    );
    const total = goods + markup - order.discount + order.deliveryFee;
    const platformCharge = Math.round(goods * SAMPLE_PLATFORM_RATE);
    const supplierShare =
        goods -
        platformCharge +
        order.deliveryFee -
        (order.discountFundedBy === 'supplier' ? order.discount : 0);
    const platformShare =
        platformCharge -
        (order.discountFundedBy === 'platform' ? order.discount : 0);
    let refundSplit = { supplier: 0, broker: 0, platform: 0 };

    if (order.payment === 'refunded') {
        refundSplit = {
            supplier: supplierShare,
            broker: markup,
            platform: platformShare,
        };
    } else if (order.payment === 'partially_refunded') {
        const item = order.items[0];
        const charge = Math.round(item.unitPrice * SAMPLE_PLATFORM_RATE);
        refundSplit = {
            supplier: item.unitPrice - charge,
            broker: item.unitMarkup,
            platform: charge,
        };
    }

    return {
        ...order,
        goods,
        markup,
        total,
        platformCharge,
        supplierShare,
        brokerShare: markup,
        platformShare,
        refunded:
            refundSplit.supplier + refundSplit.broker + refundSplit.platform,
        refundSplit,
    };
}

export const sampleOrders: SampleOrder[] = (() => {
    const random = seeded(2024);
    const list: SampleOrder[] = [];
    const count = 190;

    for (let index = 0; index < count; index++) {
        // More orders lately: the marketplace is growing.
        const age = Math.floor(Math.pow(random(), 1.6) * 120);
        const hour = 7 + Math.floor(random() * 14);
        const placed = ago(age, hour, Math.floor(random() * 60));
        let product = pick(sellable, random);
        let supplier = supplierById(product.supplierId)!;

        // A suspended supplier only has orders from before the suspension.
        if (supplier.status === 'suspended' && age < 14) {
            product = sellable[index % 6];
            supplier = supplierById(product.supplierId)!;
        }

        const listings = brokerListings.filter(
            (listing) =>
                listing.productId === product.id &&
                (listing.status === 'active' || age > 40),
        );
        const listing =
            listings.length > 0 && random() < 0.45
                ? pick(listings, random)
                : undefined;
        const qty =
            product.price > 1_000_000 ? 1 : 1 + Math.floor(random() * 2.4);
        const variant =
            product.variants.length > 0
                ? pick(product.variants, random).label
                : undefined;
        const customer = pick(customers, random);
        const promo = random() < 0.12;
        const discount = promo
            ? Math.round((product.price * qty * 0.05) / 1000) * 1000
            : 0;
        const deliveryFee = [0, 5_000, 8_000, 10_000, 15_000][
            Math.floor(random() * 5)
        ];

        // How far the order has got, by its age.
        const roll = random();
        let status: OrderStatus = 'delivered';
        let payment: PaymentStatus = 'paid';
        let delivery: DeliveryStatus = 'delivered';
        let deliveredAt: string | undefined;
        let overdue = false;

        if (age === 0) {
            if (roll < 0.3) {
                status = 'new';
                payment = 'unpaid';
                delivery = 'not_started';
            } else if (roll < 0.38) {
                status = 'new';
                payment = 'failed';
                delivery = 'not_started';
            } else {
                status = 'processing';
                delivery = 'not_started';
            }
        } else if (roll < 0.06) {
            status = 'cancelled';
            payment = 'unpaid';
            delivery = 'cancelled';
        } else if (roll < 0.09) {
            status = 'cancelled';
            payment = 'failed';
            delivery = 'cancelled';
        } else if (age <= 1) {
            status = roll < 0.5 ? 'processing' : 'awaiting_dispatch';
            delivery = roll < 0.5 ? 'not_started' : 'awaiting_dispatch';
        } else if (age <= 4) {
            status = roll < 0.25 ? 'awaiting_dispatch' : 'in_transit';
            delivery = roll < 0.25 ? 'assigned' : 'in_transit';
        } else if (roll < 0.14 && age < 12) {
            status = 'in_transit';
            delivery = 'in_transit';
            overdue = true;
        } else if (roll < 0.19) {
            status = 'disputed';
            delivery = roll < 0.165 ? 'delivered' : 'failed';
            deliveredAt =
                delivery === 'delivered' ? time(placed, 60) : undefined;
        } else if (roll < 0.23) {
            status = 'returned';
            payment = 'refunded';
            delivery = 'returned';
            deliveredAt = time(placed, 54);
        } else if (roll < 0.26) {
            status = 'cancelled';
            payment = 'refunded';
            delivery = 'cancelled';
        } else {
            deliveredAt = time(placed, 30 + Math.floor(random() * 60));
            if (roll > 0.95 && qty > 1) {
                payment = 'partially_refunded';
            }
        }

        if (supplier.status === 'suspended' && status === 'in_transit') {
            overdue = true;
        }

        const brokerId = listing?.brokerId;
        const base = {
            id: `ORD-${100231 + index}`,
            placed,
            customerId: customer.id,
            shopId: brokerId
                ? shopOfBroker(brokerId)!.id
                : shopOfSupplier(product.supplierId)!.id,
            supplierId: product.supplierId,
            brokerId,
            channel: brokerId ? ('broker' as const) : ('direct' as const),
            items: [
                {
                    productId: product.id,
                    variant,
                    qty,
                    unitPrice: product.price,
                    unitMarkup: listing?.markup ?? 0,
                },
            ],
            method: pick(methods, random),
            town: customer.town,
            status,
            payment,
            delivery,
            settlement: 'not_due' as SettlementStatus,
            discount,
            discountFundedBy: promo
                ? random() < 0.5
                    ? ('supplier' as const)
                    : ('platform' as const)
                : null,
            promoCode: promo
                ? pick(['SOKO10', 'BACK2SCHOOL', 'NEWSHOP'], random)
                : undefined,
            deliveryFee,
            deliveredAt,
            overdue,
            events: [],
            notes: [],
        };
        list.push(money(base));
    }

    // Two orders made by hand for the cases an admin must handle.
    const phone = productById('PRD-5001')!;
    list.push(
        money({
            id: 'ORD-100500',
            placed: ago(3, 14, 12),
            customerId: 'USR-1104',
            shopId: shopOfBroker('BRK-301')!.id,
            supplierId: 'SUP-201',
            brokerId: 'BRK-301',
            channel: 'broker',
            items: [
                {
                    productId: phone.id,
                    variant: 'Blue',
                    qty: 1,
                    unitPrice: phone.price,
                    unitMarkup: 60_000,
                },
            ],
            method: 'MTN Mobile Money',
            town: 'Ntinda',
            status: 'processing',
            payment: 'paid',
            delivery: 'not_started',
            settlement: 'not_due',
            discount: 0,
            discountFundedBy: null,
            deliveryFee: 10_000,
            overdue: false,
            events: [],
            notes: [
                'The customer was charged twice. The second payment must be refunded once the provider confirms it.',
            ],
        }),
    );

    return list.sort((a, b) => b.placed.localeCompare(a.placed));
})();

export const orderById = (id: string) =>
    sampleOrders.find((order) => order.id === id);

/* -------------------------------------------------------- settlements */

export type Settlement = {
    id: string;
    orderId: string;
    beneficiary: { kind: 'supplier' | 'broker'; id: string };
    gross: number;
    deductions: number;
    amount: number;
    status: SettlementStatus;
    eligibleOn?: string;
    payoutId?: string;
    created: string;
};

export type Payout = {
    id: string;
    beneficiary: { kind: 'supplier' | 'broker'; id: string };
    amount: number;
    /** What the beneficiary could take when they asked. */
    eligible: number;
    destination: string;
    status:
        | 'awaiting_review'
        | 'approved'
        | 'rejected'
        | 'processing'
        | 'completed'
        | 'failed';
    requested: string;
    settlementIds: string[];
    history: TimelineEvent[];
    providerRef?: string;
};

const eligibleDay = (order: SampleOrder) =>
    order.deliveredAt
        ? new Date(order.deliveredAt).getTime() + SAMPLE_HOLDING_DAYS * DAY
        : null;

function settlementStatusOf(order: SampleOrder): SettlementStatus {
    if (order.payment === 'unpaid' || order.payment === 'failed') {
        return 'not_due';
    }

    if (order.payment === 'refunded') {
        return 'reversed';
    }

    if (order.status === 'disputed') {
        return 'on_hold';
    }

    if (order.status !== 'delivered') {
        return 'pending';
    }

    return (eligibleDay(order) ?? Infinity) > TODAY
        ? 'awaiting_eligibility'
        : 'available';
}

export const settlements: Settlement[] = [];
export const payouts: Payout[] = [];

const destinationFor = (id: string, index: number) =>
    index % 3 === 0
        ? `Stanbic Bank •••• ${String(4000 + ((id.charCodeAt(4) * 37) % 6000))}`
        : `${index % 3 === 1 ? 'MTN' : 'Airtel'} •••• ${String(1000 + ((id.charCodeAt(5) * 91) % 9000))}`;

(() => {
    const random = seeded(77);

    sampleOrders.forEach((order) => {
        const status = settlementStatusOf(order);
        order.settlement = status;

        if (status === 'not_due') {
            return;
        }

        const eligible = eligibleDay(order);
        const parts: ['supplier' | 'broker', string, number, number][] = [
            [
                'supplier',
                order.supplierId,
                order.goods + order.deliveryFee,
                order.goods + order.deliveryFee - order.supplierShare,
            ],
        ];

        if (order.brokerId) {
            parts.push(['broker', order.brokerId, order.markup, 0]);
        }

        parts.forEach(([kind, id, gross, deductions]) => {
            const back =
                kind === 'supplier'
                    ? order.refundSplit.supplier
                    : order.refundSplit.broker;
            settlements.push({
                id: `STL-${order.id.slice(4)}-${kind === 'supplier' ? 'S' : 'B'}`,
                orderId: order.id,
                beneficiary: { kind, id },
                gross,
                deductions:
                    deductions +
                    (order.payment === 'partially_refunded' ? back : 0),
                amount:
                    status === 'reversed'
                        ? 0
                        : gross -
                          deductions -
                          (order.payment === 'partially_refunded' ? back : 0),
                status,
                eligibleOn: eligible
                    ? new Date(eligible).toISOString().slice(0, 10)
                    : undefined,
                created: order.placed,
            });
        });
    });

    // Group what can be paid into payouts, per beneficiary.
    const people: { kind: 'supplier' | 'broker'; id: string }[] = [
        ...sampleSuppliers.map((s) => ({
            kind: 'supplier' as const,
            id: s.id,
        })),
        ...sampleBrokers.map((b) => ({ kind: 'broker' as const, id: b.id })),
    ];
    let next = 9001;

    people.forEach((person, personIndex) => {
        const ready = settlements
            .filter(
                (row) =>
                    row.beneficiary.kind === person.kind &&
                    row.beneficiary.id === person.id &&
                    row.status === 'available',
            )
            .sort((a, b) =>
                (a.eligibleOn ?? '').localeCompare(b.eligibleOn ?? ''),
            );

        if (ready.length === 0) {
            return;
        }

        const destination = destinationFor(person.id, personIndex);
        const old = ready.filter((row) => daysSince(row.eligibleOn ?? '') > 10);
        const recent = ready.filter(
            (row) => daysSince(row.eligibleOn ?? '') <= 10,
        );

        // Older money was paid out in batches of about four orders.
        for (let start = 0; start < old.length; start += 4) {
            const batch = old.slice(start, start + 4);
            const amount = batch.reduce((sum, row) => sum + row.amount, 0);
            const requestedDay =
                daysSince(batch[batch.length - 1].eligibleOn ?? '') - 1;
            const id = `PAY-${next++}`;
            batch.forEach((row) => {
                row.status = 'paid_out';
                row.payoutId = id;
            });
            payouts.push({
                id,
                beneficiary: person,
                amount,
                eligible: amount,
                destination,
                status: 'completed',
                requested: ago(Math.max(requestedDay, 1), 9),
                settlementIds: batch.map((row) => row.id),
                providerRef: `PO${String(700000 + next * 13)}`,
                history: [
                    {
                        at: ago(Math.max(requestedDay, 1), 9),
                        text: 'Payout requested',
                        by: 'Beneficiary',
                    },
                    {
                        at: ago(Math.max(requestedDay - 1, 0), 11),
                        text: 'Approved',
                        by: 'Hellen Achieng',
                        from: 'Awaiting review',
                        to: 'Approved',
                    },
                    {
                        at: ago(Math.max(requestedDay - 1, 0), 15),
                        text: 'Paid to the destination account',
                        by: 'Payment provider',
                        to: 'Completed',
                    },
                ],
            });
        }

        // Recent money: an open request for some, the rest stays available.
        if (recent.length > 0 && random() < 0.75) {
            const amount = recent.reduce((sum, row) => sum + row.amount, 0);
            const eligibleTotal = amount;
            const status = (
                [
                    'awaiting_review',
                    'awaiting_review',
                    'approved',
                    'processing',
                    'failed',
                    'rejected',
                ] as const
            )[personIndex % 6];
            const id = `PAY-${next++}`;
            const requested = ago(personIndex % 3, 8 + (personIndex % 9));
            recent.forEach((row) => {
                row.payoutId = id;
                if (status === 'failed') {
                    row.status = 'failed';
                }
            });
            const history: TimelineEvent[] = [
                { at: requested, text: 'Payout requested', by: 'Beneficiary' },
            ];
            if (status !== 'awaiting_review') {
                history.push({
                    at: time(requested, 3),
                    text: status === 'rejected' ? 'Rejected' : 'Approved',
                    by: 'Hellen Achieng',
                    from: 'Awaiting review',
                    to: status === 'rejected' ? 'Rejected' : 'Approved',
                    note:
                        status === 'rejected'
                            ? 'The destination name does not match the account holder.'
                            : undefined,
                });
            }
            if (status === 'processing' || status === 'failed') {
                history.push({
                    at: time(requested, 5),
                    text:
                        status === 'failed'
                            ? 'Provider declined the transfer'
                            : 'Sent to the payment provider',
                    by: 'Payment provider',
                    to: status === 'failed' ? 'Failed' : 'Processing',
                    note:
                        status === 'failed'
                            ? 'Recipient wallet not registered.'
                            : undefined,
                });
            }
            payouts.push({
                id,
                beneficiary: person,
                amount,
                eligible: eligibleTotal,
                destination,
                status,
                requested,
                settlementIds: recent.map((row) => row.id),
                history,
            });
        }
    });

    payouts.sort((a, b) => b.requested.localeCompare(a.requested));
})();

export const payoutById = (id: string) =>
    payouts.find((payout) => payout.id === id);
export const settlementById = (id: string) =>
    settlements.find((row) => row.id === id);

/* ------------------------------------------------------- transactions */

export type Transaction = {
    id: string;
    orderId?: string;
    kind: 'payment' | 'refund';
    method: SampleOrder['method'];
    providerRef: string;
    gross: number;
    charges: number;
    net: number;
    status: 'successful' | 'failed' | 'pending' | 'reversed';
    at: string;
    /** For reconciliation. */
    flag?: 'duplicate' | 'unmatched' | 'amount_mismatch';
};

const providerPrefix = {
    'MTN Mobile Money': 'MP',
    'Airtel Money': 'AM',
    Card: 'CD',
};

export const transactions: Transaction[] = (() => {
    const list: Transaction[] = [];
    let next = 30001;

    [...sampleOrders].reverse().forEach((order, index) => {
        if (order.payment === 'unpaid') {
            return;
        }

        const ref = `${providerPrefix[order.method]}${String(5_200_000_000 + index * 7_919)}`;
        list.push({
            id: `TXN-${next++}`,
            orderId: order.id,
            kind: 'payment',
            method: order.method,
            providerRef: ref,
            gross: order.total,
            charges: order.platformShare,
            net: order.total - order.platformShare,
            status: order.payment === 'failed' ? 'failed' : 'successful',
            at: time(order.placed, 0.1),
            flag:
                index % 61 === 17 && order.payment === 'paid'
                    ? 'amount_mismatch'
                    : undefined,
        });

        if (order.id === 'ORD-100500') {
            list.push({
                id: `TXN-${next++}`,
                orderId: order.id,
                kind: 'payment',
                method: order.method,
                providerRef: `${ref}-2`,
                gross: order.total,
                charges: 0,
                net: order.total,
                status: 'successful',
                at: time(order.placed, 0.2),
                flag: 'duplicate',
            });
        }

        if (order.refunded > 0) {
            list.push({
                id: `TXN-${next++}`,
                orderId: order.id,
                kind: 'refund',
                method: order.method,
                providerRef: `RF${ref.slice(2)}`,
                gross: -order.refunded,
                charges: -order.refundSplit.platform,
                net: -(order.refunded - order.refundSplit.platform),
                status: 'successful',
                at: time(order.deliveredAt ?? order.placed, 72),
            });
        }
    });

    // A provider payment we cannot match to an order.
    list.push({
        id: `TXN-${next++}`,
        kind: 'payment',
        method: 'Airtel Money',
        providerRef: 'AM5299001842',
        gross: 74_000,
        charges: 0,
        net: 74_000,
        status: 'pending',
        at: ago(1, 19, 4),
        flag: 'unmatched',
    });

    return list.sort((a, b) => b.at.localeCompare(a.at));
})();

export const transactionById = (id: string) =>
    transactions.find((row) => row.id === id);

/* --------------------------------------------------------- deliveries */

export type Delivery = {
    id: string;
    orderId: string;
    supplierId: string;
    courier: string;
    destination: string;
    /** Shared by the customer at checkout, rounded for privacy here. */
    pin?: { lat: number; lng: number };
    instructions?: string;
    dispatched?: string;
    expected: string;
    status: DeliveryStatus;
    proof?: string;
    history: TimelineEvent[];
};

const couriers = [
    'Supplier’s own rider',
    'Boda rider arranged by the supplier',
    'Bus parcel service',
    'Customer pick-up at the shop',
];

export const deliveries: Delivery[] = sampleOrders
    .filter(
        (order) =>
            !['not_started', 'cancelled'].includes(order.delivery) ||
            order.status === 'returned',
    )
    .map((order, index) => {
        const town = towns.find((row) => row.name === order.town) ?? towns[0];
        const dispatched =
            order.delivery === 'awaiting_dispatch'
                ? undefined
                : time(order.placed, 20);
        const expected = time(
            order.placed,
            town.region === 'Central' ? 48 : 96,
        );
        const history: TimelineEvent[] = [
            {
                at: time(order.placed, 2),
                text: 'Ready for the supplier to arrange delivery',
                by: 'System',
            },
        ];
        if (dispatched) {
            history.push({
                at: dispatched,
                text: 'Handed to the courier',
                by: supplierById(order.supplierId)?.business ?? 'Supplier',
                to: 'In transit',
            });
        }
        if (order.deliveredAt) {
            history.push({
                at: order.deliveredAt,
                text: 'Customer confirmed receipt with the delivery code',
                by: 'Customer',
                to: 'Delivered',
            });
        }
        if (order.delivery === 'failed') {
            history.push({
                at: time(order.placed, 70),
                text: 'Delivery attempt failed: customer not reachable',
                by: 'Courier',
                to: 'Failed',
            });
        }
        if (order.delivery === 'returned') {
            history.push({
                at: time(order.placed, 90),
                text: 'Item collected back from the customer',
                by: 'Courier',
                to: 'Returned',
            });
        }

        return {
            id: `DLV-${order.id.slice(4)}`,
            orderId: order.id,
            supplierId: order.supplierId,
            courier: couriers[index % couriers.length],
            destination: `${town.name}, ${town.district}`,
            pin:
                index % 5 < 3
                    ? {
                          lat: Math.round(town.lat * 100) / 100,
                          lng: Math.round(town.lng * 100) / 100,
                      }
                    : undefined,
            instructions:
                index % 4 === 0
                    ? 'Call when at the stage; gate is blue.'
                    : undefined,
            dispatched,
            expected,
            status: order.overdue ? 'in_transit' : order.delivery,
            proof: order.deliveredAt
                ? 'Delivery code confirmed by the customer'
                : undefined,
            history,
        };
    });

export const deliveryById = (id: string) =>
    deliveries.find((row) => row.id === id);

/* ------------------------------------------------- refunds and returns */

export type Refund = {
    id: string;
    orderId: string;
    amount: number;
    full: boolean;
    reason: string;
    /** Who bears the cost. */
    responsible: 'Supplier' | 'Broker' | 'Platform' | 'Shared';
    providerRef?: string;
    status: 'requested' | 'approved' | 'processing' | 'completed' | 'rejected';
    requested: string;
    history: TimelineEvent[];
};

const refundReasons = [
    'Item not as described',
    'Damaged on arrival',
    'Order cancelled after payment',
    'Wrong size sent',
    'Item not delivered',
];

export const refunds: Refund[] = (() => {
    const list: Refund[] = sampleOrders
        .filter((order) => order.refunded > 0)
        .map((order, index) => {
            const refundTxn = transactions.find(
                (row) => row.orderId === order.id && row.kind === 'refund',
            );
            const requested = time(order.deliveredAt ?? order.placed, 24);

            return {
                id: `RFD-${order.id.slice(4)}`,
                orderId: order.id,
                amount: order.refunded,
                full: order.payment === 'refunded',
                reason:
                    order.status === 'cancelled'
                        ? 'Order cancelled after payment'
                        : refundReasons[index % refundReasons.length],
                responsible:
                    order.status === 'cancelled'
                        ? 'Supplier'
                        : order.brokerId
                          ? 'Shared'
                          : 'Supplier',
                providerRef: refundTxn?.providerRef,
                status: 'completed' as const,
                requested,
                history: [
                    { at: requested, text: 'Refund requested', by: 'Customer' },
                    {
                        at: time(requested, 20),
                        text: 'Approved',
                        by: 'Hellen Achieng',
                        to: 'Approved',
                    },
                    {
                        at: time(requested, 48),
                        text: 'Returned to the customer’s wallet',
                        by: 'Payment provider',
                        to: 'Completed',
                    },
                ],
            };
        });

    // Open requests, linked to disputes.
    sampleOrders
        .filter((order) => order.status === 'disputed')
        .slice(0, 4)
        .forEach((order, index) => {
            const requested = time(order.placed, 100);
            const status = (
                ['requested', 'approved', 'processing', 'rejected'] as const
            )[index];
            list.push({
                id: `RFD-${order.id.slice(4)}`,
                orderId: order.id,
                amount: order.total,
                full: true,
                reason:
                    order.delivery === 'failed'
                        ? 'Item not delivered'
                        : 'Item not as described',
                responsible: 'Supplier',
                status,
                requested,
                history: [
                    { at: requested, text: 'Refund requested', by: 'Customer' },
                    ...(status !== 'requested'
                        ? [
                              {
                                  at: time(requested, 26),
                                  text:
                                      status === 'rejected'
                                          ? 'Rejected: the delivery code was confirmed'
                                          : 'Approved after review',
                                  by: 'Hellen Achieng',
                                  to:
                                      status === 'rejected'
                                          ? 'Rejected'
                                          : 'Approved',
                              },
                          ]
                        : []),
                ],
            });
        });

    return list.sort((a, b) => b.requested.localeCompare(a.requested));
})();

export type ReturnCase = {
    id: string;
    orderId: string;
    reason: string;
    collection: 'Supplier collects' | 'Customer drops off' | 'Courier collects';
    inspection: 'awaiting_item' | 'inspecting' | 'passed' | 'failed';
    resolution: 'pending' | 'refunded' | 'replaced' | 'declined';
    opened: string;
};

export const returns: ReturnCase[] = sampleOrders
    .filter(
        (order) =>
            order.status === 'returned' ||
            order.payment === 'partially_refunded',
    )
    .map((order, index) => ({
        id: `RTN-${order.id.slice(4)}`,
        orderId: order.id,
        reason: refundReasons[(index + 1) % refundReasons.length],
        collection: (
            [
                'Supplier collects',
                'Customer drops off',
                'Courier collects',
            ] as const
        )[index % 3],
        inspection: 'passed' as const,
        resolution: 'refunded' as const,
        opened: time(order.deliveredAt ?? order.placed, 12),
    }));

// Two returns still in progress.
sampleOrders
    .filter(
        (order) => order.status === 'delivered' && daysSince(order.placed) < 9,
    )
    .slice(0, 2)
    .forEach((order, index) => {
        returns.unshift({
            id: `RTN-${order.id.slice(4)}`,
            orderId: order.id,
            reason: index === 0 ? 'Wrong size sent' : 'Damaged on arrival',
            collection: index === 0 ? 'Courier collects' : 'Customer drops off',
            inspection: index === 0 ? 'awaiting_item' : 'inspecting',
            resolution: 'pending',
            opened: time(order.deliveredAt ?? order.placed, 10),
        });
    });

/* ------------------------------------------------------------ disputes */

export type Dispute = {
    id: string;
    orderId: string;
    category:
        | 'Item not received'
        | 'Item not as described'
        | 'Damaged item'
        | 'Wrong item'
        | 'Refund not received'
        | 'Markup complaint';
    priority: 'low' | 'normal' | 'high' | 'urgent';
    assignee?: string;
    status:
        | 'awaiting_review'
        | 'awaiting_customer'
        | 'awaiting_seller'
        | 'escalated'
        | 'resolved';
    opened: string;
    dueBy: string;
    description: string;
    evidence: string[];
    publicThread: TimelineEvent[];
    internalNotes: TimelineEvent[];
    proposed?: string;
    resolution?: string;
    refundId?: string;
};

export const disputes: Dispute[] = (() => {
    const list: Dispute[] = [];
    const disputed = sampleOrders.filter(
        (order) => order.status === 'disputed',
    );
    const resolvedFrom = sampleOrders.filter(
        (order) => order.status === 'returned',
    );
    const statuses: Dispute['status'][] = [
        'awaiting_review',
        'awaiting_seller',
        'awaiting_customer',
        'escalated',
        'awaiting_review',
        'awaiting_seller',
    ];

    [...disputed, ...resolvedFrom].forEach((order, index) => {
        const open = order.status === 'disputed';
        const opened = time(order.placed, 96);
        const category: Dispute['category'] =
            order.delivery === 'failed'
                ? 'Item not received'
                : (
                      [
                          'Item not as described',
                          'Damaged item',
                          'Wrong item',
                      ] as const
                  )[index % 3];
        const supplier =
            supplierById(order.supplierId)?.business ?? 'The supplier';
        const refund = refunds.find((row) => row.orderId === order.id);

        list.push({
            id: `DSP-${order.id.slice(4)}`,
            orderId: order.id,
            category,
            priority: open
                ? (['high', 'normal', 'urgent', 'normal', 'low'] as const)[
                      index % 5
                  ]
                : 'normal',
            assignee:
                open && index % 4 === 3
                    ? undefined
                    : ['ADM-06', 'ADM-07'][index % 2],
            status: open ? statuses[index % statuses.length] : 'resolved',
            opened,
            dueBy: time(opened, 72),
            description:
                category === 'Item not received'
                    ? `The customer says the order never arrived. ${supplier} says it was handed to a rider.`
                    : category === 'Damaged item'
                      ? 'The item arrived with a cracked casing. Photos were sent within a day of delivery.'
                      : category === 'Wrong item'
                        ? 'A different colour was delivered from the one ordered.'
                        : 'The customer says the item is smaller than the listing showed.',
            evidence:
                category === 'Item not received'
                    ? ['Delivery record', 'Courier call log']
                    : [
                          'Customer photo 1',
                          'Customer photo 2',
                          'Listing photos',
                      ],
            publicThread: [
                { at: opened, text: 'Opened the case', by: 'Customer' },
                {
                    at: time(opened, 8),
                    text: 'Asked the seller to respond within 48 hours',
                    by: 'ShopMate support',
                },
                ...(index % 2 === 0
                    ? [
                          {
                              at: time(opened, 20),
                              text: 'Replied with the dispatch photo',
                              by: supplier,
                          },
                      ]
                    : []),
            ],
            internalNotes: [
                {
                    at: time(opened, 9),
                    text:
                        index % 2 === 0
                            ? 'Seller has two similar cases this quarter.'
                            : 'Check the delivery code was not shared.',
                    by: index % 2 === 0 ? 'Daniel Ochieng' : 'Joan Auma',
                },
            ],
            proposed:
                open && index % 3 === 1
                    ? 'Full refund, supplier bears the cost'
                    : undefined,
            resolution: open
                ? undefined
                : 'Item returned and the customer refunded in full.',
            refundId: refund?.id,
        });
    });

    // A markup complaint about a suspended broker.
    const brokerOrder = sampleOrders.find(
        (order) => order.brokerId === 'BRK-308',
    );
    if (brokerOrder) {
        list.push({
            id: 'DSP-900001',
            orderId: brokerOrder.id,
            category: 'Markup complaint',
            priority: 'high',
            assignee: 'ADM-02',
            status: 'escalated',
            opened: ago(6, 13),
            dueBy: ago(3, 13),
            description:
                'Nile Tech Supplies reports that Quick Mart Lira sold its products above the agreed 15% markup.',
            evidence: ['Listing price history', 'Partnership terms'],
            publicThread: [
                {
                    at: ago(6, 13),
                    text: 'Opened the case',
                    by: 'Nile Tech Supplies',
                },
            ],
            internalNotes: [
                {
                    at: ago(5, 10),
                    text: 'Broker suspended while this is reviewed. Three listings above the limit.',
                    by: 'Peter Kato',
                },
            ],
        });
    }

    return list.sort((a, b) => b.opened.localeCompare(a.opened));
})();

export const disputeById = (id: string) =>
    disputes.find((row) => row.id === id);

/* ------------------------------------------------------ buyer requests */

export type Offer = {
    id: string;
    from: { kind: 'supplier' | 'broker'; id: string };
    price: number;
    note: string;
    status: 'open' | 'accepted' | 'declined' | 'withdrawn' | 'flagged';
    at: string;
};

export type BuyerRequest = {
    id: string;
    customerId: string;
    title: string;
    category: string;
    qty: number;
    budget: number;
    town: string;
    status: 'open' | 'accepted' | 'expired' | 'closed' | 'reported';
    created: string;
    expires: string;
    details: string;
    offers: Offer[];
    orderId?: string;
    reportReason?: string;
};

const requestRows: [
    string,
    string,
    string,
    number,
    number,
    string,
    BuyerRequest['status'],
    number,
    string?,
][] = [
    [
        'USR-1102',
        '20 school backpacks for a class',
        'baby-kids',
        20,
        1_000_000,
        'Masaka',
        'open',
        2,
    ],
    [
        'USR-1107',
        'Laptop for university, under 2M',
        'gadget',
        1,
        2_000_000,
        'Gulu',
        'open',
        1,
    ],
    [
        'USR-1113',
        'Kitenge fabric for a wedding party, 30 m',
        'fashion',
        30,
        900_000,
        'Kampala Central',
        'accepted',
        9,
    ],
    [
        'USR-1120',
        '5 litre cooking oil, 12 jerrycans',
        'groceries',
        12,
        600_000,
        'Mbarara',
        'accepted',
        14,
    ],
    [
        'USR-1126',
        'Office chairs for a small clinic',
        'home-living',
        6,
        1_100_000,
        'Lira',
        'open',
        4,
    ],
    [
        'USR-1131',
        'Second-hand phone, any brand',
        'gadget',
        1,
        250_000,
        'Arua',
        'expired',
        35,
    ],
    [
        'USR-1135',
        'Fertiliser for 2 acres of maize',
        'agri-farm',
        4,
        480_000,
        'Hoima',
        'open',
        3,
    ],
    [
        'USR-1140',
        'Cheap phones in bulk, cash only, call me',
        'gadget',
        50,
        5_000_000,
        'Kawempe',
        'reported',
        2,
        'Asks buyers to pay outside ShopMate.',
    ],
    [
        'USR-1144',
        'Baby bottles and onesies, gift set',
        'baby-kids',
        2,
        150_000,
        'Entebbe',
        'closed',
        20,
    ],
    [
        'USR-1150',
        'Cordless drill for a workshop',
        'tools-hardware',
        2,
        600_000,
        'Mukono',
        'open',
        5,
    ],
    [
        'USR-1156',
        'Shea butter in bulk for resale',
        'skincare',
        40,
        1_400_000,
        'Jinja',
        'expired',
        40,
    ],
    [
        'USR-1160',
        'Smart TV 43 inch',
        'gadget',
        1,
        1_300_000,
        'Fort Portal',
        'open',
        6,
    ],
];

const offerersFor = (category: string) => {
    const suppliers = sampleSuppliers
        .filter((row) => row.category === category && row.status === 'active')
        .map((row) => ({ kind: 'supplier' as const, id: row.id }));
    const brokers = ['BRK-301', 'BRK-302', 'BRK-303', 'BRK-305'].map((id) => ({
        kind: 'broker' as const,
        id,
    }));

    return [...suppliers, ...brokers];
};

export const buyerRequests: BuyerRequest[] = requestRows.map(
    (
        [
            customerId,
            title,
            category,
            qty,
            budget,
            town,
            status,
            days,
            reportReason,
        ],
        index,
    ) => {
        const random = seeded(3000 + index);
        const offerers = offerersFor(category);
        const offerCount =
            status === 'reported'
                ? 2
                : Math.min(offerers.length, 1 + Math.floor(random() * 4));
        const created = ago(days, 9 + (index % 8));
        const offers: Offer[] = offerers
            .slice(0, offerCount)
            .map((from, offerIndex) => ({
                id: `OFR-${4100 + index * 10 + offerIndex}`,
                from,
                price:
                    Math.round((budget * (0.82 + random() * 0.25)) / 1000) *
                    1000,
                note:
                    offerIndex === 0
                        ? 'In stock now. Can deliver within two days.'
                        : 'Can source this week; price includes delivery to your town.',
                status:
                    status === 'accepted' && offerIndex === 0
                        ? 'accepted'
                        : status === 'accepted' || status === 'closed'
                          ? 'declined'
                          : status === 'reported' && offerIndex === 1
                            ? 'flagged'
                            : 'open',
                at: time(created, 3 + offerIndex * 5),
            }));
        const order =
            status === 'accepted'
                ? sampleOrders.find(
                      (row) =>
                          row.status === 'delivered' &&
                          productById(row.items[0].productId)?.category ===
                              category,
                  )
                : undefined;

        return {
            id: `REQ-${2201 + index}`,
            customerId,
            title,
            category,
            qty,
            budget,
            town,
            status,
            created,
            expires: ago(days - 14),
            details: `${title}. Delivery to ${town}. Budget about UGX ${budget.toLocaleString('en-UG')}.`,
            offers,
            orderId: order?.id,
            reportReason,
        };
    },
);

export const requestById = (id: string) =>
    buyerRequests.find((row) => row.id === id);

/* ------------------------------------------------------- inventory */

const holding: OrderStatus[] = ['new', 'processing', 'awaiting_dispatch'];

/** Units held for orders that are not yet sent, per product. */
export const reservedOf = (productId: string) =>
    sampleOrders
        .filter(
            (order) =>
                holding.includes(order.status) &&
                order.payment !== 'failed' &&
                order.items.some((item) => item.productId === productId),
        )
        .reduce(
            (sum, order) =>
                sum +
                order.items
                    .filter((item) => item.productId === productId)
                    .reduce((count, item) => count + item.qty, 0),
            0,
        );

export type StockMovement = {
    id: string;
    productId: string;
    at: string;
    change: number;
    reason: string;
    by: string;
};

export const stockMovements: StockMovement[] = sampleProducts.flatMap(
    (product, index) => [
        {
            id: `MOV-${7000 + index * 3}`,
            productId: product.id,
            at: ago(20 + (index % 10), 9),
            change: product.stock + 10,
            reason: 'Stock count',
            by: supplierById(product.supplierId)?.business ?? 'Supplier',
        },
        {
            id: `MOV-${7001 + index * 3}`,
            productId: product.id,
            at: ago(5 + (index % 4), 15),
            change: -10,
            reason: 'Sold (orders sent)',
            by: 'System',
        },
        ...(index % 7 === 2
            ? [
                  {
                      id: `MOV-${7002 + index * 3}`,
                      productId: product.id,
                      at: ago(2, 11),
                      change: -2,
                      reason: 'Adjusted: count did not match shelf',
                      by:
                          supplierById(product.supplierId)?.business ??
                          'Supplier',
                  },
              ]
            : []),
    ],
);

/* ------------------------------------------------- reconciliation */

export type ReconciliationItem = {
    id: string;
    kind:
        | 'duplicate'
        | 'unmatched'
        | 'amount_mismatch'
        | 'missing_transaction'
        | 'payout_mismatch';
    summary: string;
    amount: number;
    orderId?: string;
    transactionId?: string;
    payoutId?: string;
    status: 'open' | 'investigating' | 'resolved';
    found: string;
};

export const reconciliation: ReconciliationItem[] = (() => {
    const list: ReconciliationItem[] = [];
    let next = 1;

    transactions
        .filter((row) => row.flag)
        .forEach((row) => {
            list.push({
                id: `REC-${String(next++).padStart(3, '0')}`,
                kind: row.flag!,
                summary:
                    row.flag === 'duplicate'
                        ? `Two successful payments for ${row.orderId}`
                        : row.flag === 'unmatched'
                          ? `Provider payment ${row.providerRef} has no order`
                          : `Provider amount differs from ${row.orderId} by UGX 1,000`,
                amount: row.flag === 'amount_mismatch' ? 1_000 : row.gross,
                orderId: row.orderId,
                transactionId: row.id,
                status:
                    row.flag === 'amount_mismatch' ? 'investigating' : 'open',
                found: row.at,
            });
        });

    const failedPayout = payouts.find((row) => row.status === 'failed');
    if (failedPayout) {
        list.push({
            id: `REC-${String(next++).padStart(3, '0')}`,
            kind: 'payout_mismatch',
            summary: `${failedPayout.id} failed at the provider; its settlements are not yet released`,
            amount: failedPayout.amount,
            payoutId: failedPayout.id,
            status: 'open',
            found: failedPayout.requested,
        });
    }

    const paidWithoutRecord = sampleOrders.find(
        (order) => order.payment === 'paid' && order.status === 'processing',
    );
    if (paidWithoutRecord) {
        list.push({
            id: `REC-${String(next++).padStart(3, '0')}`,
            kind: 'missing_transaction',
            summary: `${paidWithoutRecord.id} is paid here but missing from the provider’s daily statement`,
            amount: paidWithoutRecord.total,
            orderId: paidWithoutRecord.id,
            status: 'open',
            found: ago(0, 6),
        });
    }

    list.push({
        id: `REC-${String(next++).padStart(3, '0')}`,
        kind: 'duplicate',
        summary:
            'Provider reference AM5288110093 appears on two statement lines',
        amount: 135_000,
        status: 'resolved',
        found: ago(16, 8),
    });

    return list;
})();

/* ----------------------------------------------------- finance totals */

export const financeTotals = (() => {
    const paid = sampleOrders.filter((order) =>
        ['paid', 'refunded', 'partially_refunded'].includes(order.payment),
    );
    const sum = (rows: number[]) =>
        rows.reduce((total, value) => total + value, 0);

    return {
        gmv: sum(
            paid.map((order) => order.goods + order.markup - order.discount),
        ),
        customerPayments: sum(paid.map((order) => order.total)),
        platformRevenue: sum(
            paid.map(
                (order) => order.platformShare - order.refundSplit.platform,
            ),
        ),
        supplierEntitlements: sum(
            paid.map(
                (order) => order.supplierShare - order.refundSplit.supplier,
            ),
        ),
        brokerEarnings: sum(
            paid.map((order) => order.brokerShare - order.refundSplit.broker),
        ),
        pendingSettlements: sum(
            settlements
                .filter((row) =>
                    ['pending', 'awaiting_eligibility', 'on_hold'].includes(
                        row.status,
                    ),
                )
                .map((row) => row.amount),
        ),
        available: sum(
            settlements
                .filter((row) => row.status === 'available' && !row.payoutId)
                .map((row) => row.amount),
        ),
        completedPayouts: sum(
            payouts
                .filter((row) => row.status === 'completed')
                .map((row) => row.amount),
        ),
        refunds: sum(paid.map((order) => order.refunded)),
        failedTransactions: transactions.filter(
            (row) => row.status === 'failed',
        ).length,
        discrepancies: reconciliation.filter((row) => row.status !== 'resolved')
            .length,
    };
})();

export const allSellableProducts = sellable;
