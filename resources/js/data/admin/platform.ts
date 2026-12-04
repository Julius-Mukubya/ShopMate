/**
 * SAMPLE platform records for the Super Admin Centre: verification,
 * catalogue set-up, support, moderation, growth, communication, the admin
 * team's roles and the audit trail. Nothing here is a real decision, policy
 * or system reading.
 */

import {
    ago,
    brokerListings,
    categoryNames,
    delegations,
    partnerships,
    sampleBrokers,
    sampleProducts,
    sampleShops,
    sampleSuppliers,
    sampleUsers,
} from '@/data/admin/base';
import type { TimelineEvent } from '@/data/admin/commerce';
import {
    disputes,
    payouts,
    sampleAdmins,
    sampleOrders,
} from '@/data/admin/commerce';
import type { AdminRoleId } from '@/data/admin/commerce';

/* ------------------------------------------------------- verification */

export type VerificationDoc = {
    name: string;
    status: 'accepted' | 'submitted' | 'missing' | 'rejected' | 'expired';
    expires?: string;
};

export type VerificationApplication = {
    id: string;
    applicant: { kind: 'supplier' | 'broker' | 'shop' | 'user'; id: string };
    type:
        | 'Supplier'
        | 'Broker'
        | 'Business owner'
        | 'Individual trader'
        | 'Registered business';
    status:
        | 'pending'
        | 'under_review'
        | 'approved'
        | 'rejected'
        | 'more_info'
        | 'expired';
    submitted: string;
    reviewer?: string;
    docs: VerificationDoc[];
    notes: string[];
    history: TimelineEvent[];
};

const docsFor = (
    type: VerificationApplication['type'],
    state: VerificationApplication['status'],
): VerificationDoc[] => {
    const base: VerificationDoc[] =
        type === 'Registered business'
            ? [
                  { name: 'Certificate of incorporation', status: 'accepted' },
                  { name: 'TIN certificate', status: 'accepted' },
                  { name: 'Director’s National ID', status: 'accepted' },
                  {
                      name: 'Trading licence',
                      status: 'accepted',
                      expires: ago(-200),
                  },
              ]
            : type === 'Broker'
              ? [
                    { name: 'National ID', status: 'accepted' },
                    { name: 'Selfie holding ID', status: 'accepted' },
                    { name: 'Mobile money name match', status: 'accepted' },
                ]
              : [
                    { name: 'National ID', status: 'accepted' },
                    {
                        name: 'Trading licence',
                        status: 'accepted',
                        expires: ago(-120),
                    },
                    { name: 'Shop photo', status: 'accepted' },
                ];

    if (state === 'pending' || state === 'under_review') {
        return base.map((doc, index) =>
            index === 0 ? doc : { ...doc, status: 'submitted' },
        );
    }
    if (state === 'more_info') {
        return base.map((doc, index) =>
            index === base.length - 1 ? { ...doc, status: 'missing' } : doc,
        );
    }
    if (state === 'rejected') {
        return base.map((doc, index) =>
            index === 0 ? { ...doc, status: 'rejected' } : doc,
        );
    }
    if (state === 'expired') {
        return base.map((doc, index) =>
            index === base.length - 1
                ? { ...doc, status: 'expired', expires: ago(12) }
                : doc,
        );
    }

    return base;
};

const applicationRows: [
    VerificationApplication['applicant'],
    VerificationApplication['type'],
    VerificationApplication['status'],
    number,
    string?,
][] = [
    [{ kind: 'supplier', id: 'SUP-205' }, 'Registered business', 'pending', 3],
    [{ kind: 'supplier', id: 'SUP-210' }, 'Individual trader', 'pending', 1],
    [{ kind: 'broker', id: 'BRK-307' }, 'Broker', 'under_review', 2, 'ADM-04'],
    [
        { kind: 'supplier', id: 'SUP-208' },
        'Individual trader',
        'more_info',
        12,
        'ADM-04',
    ],
    [
        { kind: 'supplier', id: 'SUP-209' },
        'Registered business',
        'expired',
        330,
        'ADM-04',
    ],
    [
        { kind: 'supplier', id: 'SUP-201' },
        'Registered business',
        'approved',
        410,
        'ADM-04',
    ],
    [
        { kind: 'supplier', id: 'SUP-203' },
        'Individual trader',
        'approved',
        290,
        'ADM-04',
    ],
    [{ kind: 'broker', id: 'BRK-301' }, 'Broker', 'approved', 280, 'ADM-04'],
    [{ kind: 'broker', id: 'BRK-302' }, 'Broker', 'approved', 230, 'ADM-04'],
    [
        { kind: 'supplier', id: 'SUP-211' },
        'Individual trader',
        'approved',
        340,
        'ADM-04',
    ],
    [
        { kind: 'user', id: 'USR-1152' },
        'Business owner',
        'rejected',
        25,
        'ADM-04',
    ],
    [{ kind: 'broker', id: 'BRK-306' }, 'Broker', 'approved', 90, 'ADM-04'],
];

export const verificationApplications: VerificationApplication[] =
    applicationRows.map(([applicant, type, status, days, reviewer], index) => {
        const submitted = ago(days, 10 + (index % 6));
        const history: TimelineEvent[] = [
            { at: submitted, text: 'Application submitted', by: 'Applicant' },
        ];
        if (reviewer && status !== 'pending') {
            history.push({
                at: ago(Math.max(days - 1, 0), 14),
                text:
                    status === 'under_review'
                        ? 'Review started'
                        : status === 'more_info'
                          ? 'Asked for the trading licence'
                          : status === 'rejected'
                            ? 'Rejected: the ID photo does not match the selfie'
                            : status === 'expired'
                              ? 'Trading licence expired'
                              : 'Approved',
                by: 'Moses Tumusiime',
                to: status,
            });
        }

        return {
            id: `VER-${3101 + index}`,
            applicant,
            type,
            status,
            submitted,
            reviewer,
            docs: docsFor(type, status),
            notes:
                status === 'more_info'
                    ? [
                          'Trading licence photo was cut off; asked for a clear copy.',
                      ]
                    : status === 'rejected'
                      ? ['Applicant may apply again with a clear ID photo.']
                      : [],
            history,
        };
    });

export type Requirement = {
    id: string;
    participant:
        | 'Suppliers'
        | 'Brokers'
        | 'Business owners'
        | 'Individual traders'
        | 'Registered businesses'
        | 'Restricted categories';
    document: string;
    description: string;
    mandatory: boolean;
    expires: boolean;
};

export const verificationRequirements: Requirement[] = [
    [
        'Suppliers',
        'National ID',
        'The owner’s Ugandan National ID or passport.',
        true,
        false,
    ],
    [
        'Suppliers',
        'Trading licence',
        'Issued by the local authority.',
        true,
        true,
    ],
    [
        'Suppliers',
        'Shop photo',
        'A clear photo of the shop or store.',
        false,
        false,
    ],
    [
        'Brokers',
        'National ID',
        'Must match the mobile money name.',
        true,
        false,
    ],
    [
        'Brokers',
        'Selfie holding ID',
        'Taken in the app, not uploaded.',
        true,
        false,
    ],
    [
        'Registered businesses',
        'Certificate of incorporation',
        'From URSB.',
        true,
        false,
    ],
    ['Registered businesses', 'TIN certificate', 'From URA.', true, false],
    [
        'Individual traders',
        'Trading licence',
        'Or a letter from the market chairperson.',
        true,
        true,
    ],
    [
        'Business owners',
        'Proof of address',
        'A utility bill or tenancy letter.',
        false,
        true,
    ],
    [
        'Restricted categories',
        'Product licence',
        'For medicines, seed and agro-chemicals.',
        true,
        true,
    ],
].map(([participant, document, description, mandatory, expires], index) => ({
    id: `REQ-DOC-${index + 1}`,
    participant: participant as Requirement['participant'],
    document: document as string,
    description: description as string,
    mandatory: mandatory as boolean,
    expires: expires as boolean,
}));

export type TrustBadge = {
    id: string;
    name: string;
    criteria: string;
    visible: boolean;
    holders: number;
    status: 'active' | 'draft';
};

export const trustBadges: TrustBadge[] = [
    {
        id: 'BDG-1',
        name: 'Verified seller',
        criteria: 'Identity and trading documents checked by a person.',
        visible: true,
        holders: sampleShops.filter((shop) => shop.verification === 'verified')
            .length,
        status: 'active',
    },
    {
        id: 'BDG-2',
        name: 'Verified broker',
        criteria: 'Identity checked and mobile money name matched.',
        visible: true,
        holders: sampleBrokers.filter((row) => row.verification === 'verified')
            .length,
        status: 'active',
    },
    {
        id: 'BDG-3',
        name: 'Registered business',
        criteria: 'Company documents checked against URSB.',
        visible: false,
        holders: sampleSuppliers.filter(
            (row) =>
                row.entity === 'registered_business' &&
                row.verification === 'verified',
        ).length,
        status: 'draft',
    },
];

/* ---------------------------------------------------------- categories */

export type CategoryNode = {
    id: string;
    name: string;
    description: string;
    image: string;
    visible: boolean;
    featured: boolean;
    order: number;
    restricted: boolean;
    maxImages: number;
    requiredPhotos: string[];
    subcategories: string[];
    attributes: { name: string; required: boolean; values?: string[] }[];
};

const categoryPhoto = (id: string) => `/images/photos/categories/${id}.jpg`;

export const categoryTree: CategoryNode[] = [
    {
        id: 'gadget',
        subcategories: [
            'Phones',
            'Audio',
            'Computers',
            'Wearables',
            'TV & Video',
        ],
        attributes: [
            { name: 'Brand', required: true },
            {
                name: 'Storage capacity',
                required: true,
                values: ['64GB', '128GB', '256GB'],
            },
            { name: 'Colour', required: false },
            {
                name: 'Condition',
                required: true,
                values: ['New', 'Refurbished'],
            },
            { name: 'Warranty', required: false },
        ],
        requiredPhotos: ['front', 'back', 'left', 'right'],
        featured: true,
        restricted: false,
    },
    {
        id: 'fashion',
        subcategories: ['Dresses', 'Tops', 'Bags', 'Shoes'],
        attributes: [
            { name: 'Size', required: true, values: ['S', 'M', 'L', 'XL'] },
            { name: 'Colour', required: true },
            { name: 'Material', required: false },
        ],
        requiredPhotos: ['front', 'back', 'detail'],
        featured: true,
        restricted: false,
    },
    {
        id: 'home-living',
        subcategories: ['Furniture', 'Lighting', 'Kitchen', 'Decor'],
        attributes: [
            { name: 'Dimensions', required: true },
            { name: 'Material', required: true },
            { name: 'Colour', required: false },
        ],
        requiredPhotos: ['front', 'left', 'top', 'detail'],
        featured: true,
        restricted: false,
    },
    {
        id: 'groceries',
        subcategories: ['Cooking oil', 'Baskets', 'Coffee & tea'],
        attributes: [
            { name: 'Weight or volume', required: true },
            { name: 'Expiry date', required: true },
        ],
        requiredPhotos: ['front', 'back'],
        featured: false,
        restricted: false,
    },
    {
        id: 'skincare',
        subcategories: ['Body care', 'Sets', 'Hair'],
        attributes: [
            { name: 'Ingredients', required: true },
            { name: 'Volume', required: true },
            { name: 'Skin type', required: false },
        ],
        requiredPhotos: ['front', 'back'],
        featured: false,
        restricted: false,
    },
    {
        id: 'agri-farm',
        subcategories: ['Seed', 'Fertiliser', 'Tools'],
        attributes: [
            { name: 'Weight', required: true },
            { name: 'Licence number', required: true },
        ],
        requiredPhotos: ['front', 'back'],
        featured: false,
        restricted: true,
    },
    {
        id: 'tools-hardware',
        subcategories: ['Power tools', 'Storage', 'Building'],
        attributes: [
            { name: 'Brand', required: true },
            { name: 'Power source', required: false },
        ],
        requiredPhotos: ['front', 'detail'],
        featured: false,
        restricted: false,
    },
    {
        id: 'baby-kids',
        subcategories: ['Feeding', 'Clothing', 'School'],
        attributes: [
            { name: 'Age range', required: true },
            { name: 'Size', required: false },
        ],
        requiredPhotos: ['front', 'back'],
        featured: true,
        restricted: false,
    },
    {
        id: 'health-wellness',
        subcategories: ['Supplements', 'First aid'],
        attributes: [{ name: 'Licence number', required: true }],
        requiredPhotos: ['front', 'back'],
        featured: false,
        restricted: true,
    },
].map((row, index) => ({
    ...row,
    name: categoryNames[row.id] ?? row.id,
    description: `${categoryNames[row.id]} sold on the marketplace.`,
    image: categoryPhoto(row.id),
    visible: true,
    order: index + 1,
    maxImages: 8,
}));

export const globalAttributes = [
    { name: 'Size', type: 'Choice', usedIn: 3 },
    { name: 'Colour', type: 'Choice', usedIn: 4 },
    { name: 'Material', type: 'Text', usedIn: 2 },
    { name: 'Brand', type: 'Text', usedIn: 3 },
    { name: 'Condition', type: 'Choice', usedIn: 1 },
    { name: 'Storage capacity', type: 'Choice', usedIn: 1 },
    { name: 'Dimensions', type: 'Measurement', usedIn: 1 },
    { name: 'Weight or volume', type: 'Measurement', usedIn: 2 },
];

/* ----------------------------------------------------- support tickets */

export type Ticket = {
    id: string;
    userId: string;
    participant: 'Customer' | 'Supplier' | 'Broker';
    subject: string;
    category:
        | 'Orders'
        | 'Payments'
        | 'Account'
        | 'Delivery'
        | 'Selling'
        | 'Payouts';
    priority: 'low' | 'normal' | 'high' | 'urgent';
    assignee?: string;
    status: 'new' | 'open' | 'assigned' | 'escalated' | 'resolved';
    opened: string;
    orderId?: string;
    overdue: boolean;
    conversation: TimelineEvent[];
    internal: TimelineEvent[];
};

const ticketRows: [
    string,
    Ticket['participant'],
    string,
    Ticket['category'],
    Ticket['priority'],
    Ticket['status'],
    number,
    string?,
][] = [
    [
        'USR-1104',
        'Customer',
        'Charged twice for one phone',
        'Payments',
        'urgent',
        'escalated',
        3,
        'ORD-100500',
    ],
    [
        'USR-1109',
        'Customer',
        'Where is my order?',
        'Delivery',
        'normal',
        'assigned',
        1,
    ],
    [
        'USR-1001',
        'Supplier',
        'Payout has not arrived',
        'Payouts',
        'high',
        'open',
        2,
    ],
    [
        'USR-1112',
        'Customer',
        'Cannot sign in with my phone number',
        'Account',
        'normal',
        'new',
        0,
    ],
    [
        'USR-1017',
        'Broker',
        'When will my verification finish?',
        'Account',
        'low',
        'new',
        0,
    ],
    [
        'USR-1004',
        'Supplier',
        'How do I let a broker sell my sofa?',
        'Selling',
        'low',
        'resolved',
        8,
    ],
    [
        'USR-1118',
        'Customer',
        'Wrong size delivered',
        'Orders',
        'normal',
        'assigned',
        4,
    ],
    [
        'USR-1012',
        'Broker',
        'Markup limit seems too low',
        'Selling',
        'low',
        'open',
        5,
    ],
    [
        'USR-1123',
        'Customer',
        'Refund not received after return',
        'Payments',
        'high',
        'open',
        6,
    ],
    [
        'USR-1009',
        'Supplier',
        'Please review my suspension',
        'Account',
        'normal',
        'escalated',
        10,
    ],
    [
        'USR-1130',
        'Customer',
        'Promo code did not work',
        'Payments',
        'low',
        'resolved',
        12,
    ],
    [
        'USR-1007',
        'Supplier',
        'Change my shop name',
        'Selling',
        'low',
        'assigned',
        2,
    ],
];

export const tickets: Ticket[] = ticketRows.map(
    (
        [
            userId,
            participant,
            subject,
            category,
            priority,
            status,
            days,
            orderId,
        ],
        index,
    ) => {
        const opened = ago(days, 8 + (index % 10), (index * 13) % 60);
        const order =
            orderId ??
            (category === 'Orders' || category === 'Delivery'
                ? sampleOrders.find((row) => row.customerId === userId)?.id
                : undefined);

        return {
            id: `TKT-${5601 + index}`,
            userId,
            participant,
            subject,
            category,
            priority,
            assignee:
                status === 'new'
                    ? undefined
                    : ['ADM-07', 'ADM-06', 'ADM-03'][index % 3],
            status,
            opened,
            orderId: order,
            overdue: status !== 'resolved' && days >= 3,
            conversation: [
                { at: opened, text: subject, by: participant },
                ...(status !== 'new'
                    ? [
                          {
                              at: ago(Math.max(days - 1, 0), 14),
                              text: 'Thanks for writing. We are looking into it and will update you here.',
                              by: 'ShopMate support',
                          },
                      ]
                    : []),
                ...(status === 'resolved'
                    ? [
                          {
                              at: ago(Math.max(days - 2, 0), 10),
                              text: 'This is now sorted. Reply if anything is still wrong.',
                              by: 'ShopMate support',
                          },
                      ]
                    : []),
            ],
            internal:
                status === 'escalated'
                    ? [
                          {
                              at: ago(Math.max(days - 1, 0), 15),
                              text: 'Escalated to finance: needs the provider statement.',
                              by: 'Joan Auma',
                          },
                      ]
                    : [],
        };
    },
);

/* ---------------------------------------------------------- moderation */

export type ModerationCase = {
    id: string;
    kind:
        | 'Product'
        | 'Shop'
        | 'User profile'
        | 'Product photo'
        | 'Review'
        | 'Buyer request'
        | 'Promotion'
        | 'Message';
    target: { section: string; id: string; label: string };
    reason: string;
    accountId?: string;
    reports: number;
    previous: number;
    assignee?: string;
    status: 'new' | 'reviewing' | 'actioned' | 'dismissed';
    decision?: string;
    opened: string;
    evidence: string[];
    history: TimelineEvent[];
};

export const moderationCases: ModerationCase[] = [
    {
        kind: 'Product',
        target: {
            section: 'products',
            id: 'PRD-5020',
            label: 'Shea butter body lotion',
        },
        reason: 'Ingredients label missing; possible mercury content',
        accountId: 'USR-1006',
        reports: 3,
        previous: 1,
        assignee: 'ADM-05',
        status: 'actioned',
        decision: 'Restricted until a lab certificate is uploaded.',
        days: 9,
    },
    {
        kind: 'Product photo',
        target: {
            section: 'products',
            id: 'PRD-5030',
            label: 'Canvas sneakers, white',
        },
        reason: 'Photo shows another brand’s logo',
        accountId: 'USR-1013',
        reports: 2,
        previous: 0,
        assignee: 'ADM-05',
        status: 'reviewing',
        days: 2,
    },
    {
        kind: 'Review',
        target: {
            section: 'reviews',
            id: 'RVW-311',
            label: 'Review on Kitenge wrap dress',
        },
        reason: 'Abusive language',
        accountId: 'USR-1144',
        reports: 1,
        previous: 2,
        status: 'new',
        days: 0,
    },
    {
        kind: 'Buyer request',
        target: {
            section: 'requests',
            id: 'REQ-2208',
            label: 'Cheap phones in bulk',
        },
        reason: 'Asks buyers to pay outside the platform',
        accountId: 'USR-1140',
        reports: 4,
        previous: 0,
        assignee: 'ADM-05',
        status: 'reviewing',
        days: 1,
    },
    {
        kind: 'Shop',
        target: { section: 'shops', id: 'SHP-457', label: 'Quick Mart Lira' },
        reason: 'Prices above the supplier’s agreed limit',
        accountId: 'USR-1018',
        reports: 5,
        previous: 1,
        assignee: 'ADM-02',
        status: 'actioned',
        decision: 'Shop hidden and broker suspended pending review.',
        days: 6,
    },
    {
        kind: 'User profile',
        target: { section: 'users', id: 'USR-1117', label: 'Profile name' },
        reason: 'Impersonating ShopMate support in the display name',
        accountId: 'USR-1117',
        reports: 2,
        previous: 0,
        status: 'new',
        days: 0,
    },
    {
        kind: 'Promotion',
        target: {
            section: 'campaigns',
            id: 'CMP-406',
            label: 'Mega phone sale',
        },
        reason: 'Claims “lowest price in Uganda” without proof',
        accountId: 'USR-1011',
        reports: 1,
        previous: 0,
        status: 'dismissed',
        decision: 'Wording changed by the broker; no further action.',
        days: 14,
    },
    {
        kind: 'Message',
        target: {
            section: 'users',
            id: 'USR-1121',
            label: 'Message to a supplier',
        },
        reason: 'Threatening message reported by the recipient',
        accountId: 'USR-1121',
        reports: 1,
        previous: 0,
        assignee: 'ADM-07',
        status: 'reviewing',
        days: 1,
    },
].map((row, index) => ({
    id: `MOD-${8801 + index}`,
    kind: row.kind as ModerationCase['kind'],
    target: row.target,
    reason: row.reason,
    accountId: row.accountId,
    reports: row.reports,
    previous: row.previous,
    assignee: row.assignee,
    status: row.status as ModerationCase['status'],
    decision: row.decision,
    opened: ago(row.days, 9 + index),
    evidence: ['Reporter’s note', 'Screenshot at the time of the report'],
    history: [
        { at: ago(row.days, 9 + index), text: 'Reported', by: 'Customer' },
        ...(row.assignee
            ? [
                  {
                      at: ago(row.days, 11 + index),
                      text: 'Assigned',
                      by: 'System',
                      to: 'Reviewing',
                  },
              ]
            : []),
        ...(row.decision
            ? [
                  {
                      at: ago(Math.max(row.days - 1, 0), 15),
                      text: row.decision,
                      by: 'Esther Nabirye',
                      to: row.status === 'dismissed' ? 'Dismissed' : 'Actioned',
                  },
              ]
            : []),
    ],
}));

export type Review = {
    id: string;
    target: 'Product' | 'Shop';
    productId?: string;
    shopId: string;
    authorId: string;
    rating: number;
    text: string;
    at: string;
    reported: boolean;
    suspicious: boolean;
    disputeId?: string;
    status: 'published' | 'hidden' | 'under_review';
};

export const reviews: Review[] = (() => {
    const texts = [
        'Arrived on time and works well.',
        'Good quality for the price.',
        'Seller answered all my questions.',
        'Smaller than in the photos.',
        'Packaging was damaged but the item is fine.',
        'Excellent, will buy again.',
        'Took a week to arrive.',
        'Exactly as described.',
    ];

    return sampleOrders
        .filter((order) => order.status === 'delivered')
        .slice(0, 40)
        .map((order, index) => ({
            id: `RVW-${300 + index}`,
            target: index % 4 === 0 ? 'Shop' : 'Product',
            productId: order.items[0].productId,
            shopId: order.shopId,
            authorId: order.customerId,
            rating: [5, 4, 5, 2, 3, 5, 3, 4][index % 8],
            text: texts[index % texts.length],
            at: order.deliveredAt ?? order.placed,
            reported: index === 11 || index === 23,
            suspicious: index >= 30 && index <= 33,
            disputeId: disputes.find((row) => row.orderId === order.id)?.id,
            status: index === 11 ? 'under_review' : 'published',
        }));
})();

export type RiskSignal = {
    id: string;
    kind: string;
    summary: string;
    subject: { section: string; id: string; label: string };
    strength: 'low' | 'medium' | 'high';
    status: 'new' | 'investigating' | 'cleared' | 'confirmed';
    seen: string;
};

export const riskSignals: RiskSignal[] = [
    [
        'Duplicate accounts',
        'Three accounts share one phone number and device',
        { section: 'users', id: 'USR-1117', label: 'Night Atim and 2 others' },
        'high',
        'investigating',
        1,
    ],
    [
        'Unusual order activity',
        '11 orders in an hour from a new account',
        { section: 'users', id: 'USR-1159', label: 'Gerald Opio' },
        'medium',
        'new',
        0,
    ],
    [
        'Repeated failed payments',
        '6 failed card payments in a day',
        { section: 'users', id: 'USR-1128', label: 'Faith Lubega' },
        'medium',
        'new',
        0,
    ],
    [
        'Unusual payout request',
        'Payout asked to a new number on the day it was added',
        {
            section: 'payouts',
            id:
                payouts.find((row) => row.status === 'awaiting_review')?.id ??
                'PAY-9001',
            label: 'Payout request',
        },
        'high',
        'new',
        0,
    ],
    [
        'Suspicious reviews',
        'Four 5-star reviews within 10 minutes from new accounts',
        {
            section: 'reviews',
            id: 'RVW-330',
            label: 'Reviews on Brian Deals UG',
        },
        'medium',
        'investigating',
        2,
    ],
    [
        'Unauthorised broker listing',
        'Listing priced 25% above the supplier price; limit is 15%',
        { section: 'brokers', id: 'BRK-308', label: 'Quick Mart Lira' },
        'high',
        'confirmed',
        6,
    ],
    [
        'Repeated delivery failures',
        '4 failed deliveries this month',
        { section: 'suppliers', id: 'SUP-209', label: 'Elgon Coffee Traders' },
        'high',
        'confirmed',
        12,
    ],
    [
        'Excessive cancellations',
        '30% of orders cancelled by the seller this month',
        { section: 'suppliers', id: 'SUP-204', label: 'Jinja Home Living' },
        'low',
        'cleared',
        20,
    ],
].map(([kind, summary, subject, strength, status, days], index) => ({
    id: `RSK-${6601 + index}`,
    kind: kind as string,
    summary: summary as string,
    subject: subject as RiskSignal['subject'],
    strength: strength as RiskSignal['strength'],
    status: status as RiskSignal['status'],
    seen: ago(days as number, 7 + index),
}));

/* ------------------------------------------------------------- growth */

export type Campaign = {
    id: string;
    name: string;
    kind:
        | 'Platform campaign'
        | 'Supplier campaign'
        | 'Seasonal collection'
        | 'Sponsored listing'
        | 'Discount campaign';
    objective: string;
    shops: string[];
    products: string[];
    start: string;
    end: string;
    visibility: 'public' | 'hidden';
    status: 'draft' | 'scheduled' | 'running' | 'ended' | 'paused';
    fundedBy: 'Platform' | 'Supplier' | 'Shared' | 'No discount';
    discount: string;
    orders: number;
    revenue: number;
    views: number;
};

export const campaigns: Campaign[] = [
    [
        'Back to school',
        'Seasonal collection',
        'Sell school bags and stationery before term starts',
        ['SHP-408', 'SHP-451'],
        ['PRD-5026', 'PRD-5024'],
        -10,
        20,
        'running',
        'Shared',
        '10% off',
        42,
    ],
    [
        'Kampala kitchen week',
        'Platform campaign',
        'Grow home and kitchen sales in Kampala',
        ['SHP-404'],
        ['PRD-5016', 'PRD-5017', 'PRD-5018'],
        -4,
        3,
        'running',
        'Platform',
        'UGX 10,000 off orders over 150,000',
        18,
    ],
    [
        'Nile Tech phone days',
        'Supplier campaign',
        'Clear older phone stock',
        ['SHP-401'],
        ['PRD-5001', 'PRD-5002'],
        5,
        12,
        'scheduled',
        'Supplier',
        '5% off',
        0,
    ],
    [
        'Festive season',
        'Seasonal collection',
        'Gifts and home decor for December',
        ['SHP-403', 'SHP-404'],
        ['PRD-5010', 'PRD-5012', 'PRD-5015'],
        20,
        50,
        'draft',
        'Shared',
        'To be agreed',
        0,
    ],
    [
        'Featured sneakers',
        'Sponsored listing',
        'Paid placement on the fashion page',
        ['SHP-452'],
        ['PRD-5029'],
        -20,
        10,
        'running',
        'No discount',
        'None',
        15,
    ],
    [
        'Mega phone sale',
        'Discount campaign',
        'Broker promotion of partner phones',
        ['SHP-450'],
        ['PRD-5001'],
        -40,
        -25,
        'ended',
        'Supplier',
        '8% off',
        31,
    ],
].map(
    (
        [
            name,
            kind,
            objective,
            shops,
            products,
            start,
            end,
            status,
            fundedBy,
            discount,
            orders,
        ],
        index,
    ) => ({
        id: `CMP-${401 + index}`,
        name: name as string,
        kind: kind as Campaign['kind'],
        objective: objective as string,
        shops: shops as string[],
        products: products as string[],
        start: ago(-(start as number)),
        end: ago(-(end as number)),
        visibility: status === 'draft' ? 'hidden' : 'public',
        status: status as Campaign['status'],
        fundedBy: fundedBy as Campaign['fundedBy'],
        discount: discount as string,
        orders: orders as number,
        revenue: (orders as number) * 145_000,
        views: (orders as number) * 61 + 120,
    }),
);

export const promoCodes = [
    {
        code: 'SOKO10',
        discount: '10% off, up to UGX 30,000',
        fundedBy: 'Platform',
        uses: 128,
        limit: 500,
        ends: ago(-15),
        status: 'active',
    },
    {
        code: 'BACK2SCHOOL',
        discount: 'UGX 5,000 off school items',
        fundedBy: 'Shared',
        uses: 64,
        limit: 300,
        ends: ago(-20),
        status: 'active',
    },
    {
        code: 'NEWSHOP',
        discount: '5% off a first order',
        fundedBy: 'Platform',
        uses: 211,
        limit: 1000,
        ends: ago(-60),
        status: 'active',
    },
    {
        code: 'NILETECH5',
        discount: '5% off Nile Tech phones',
        fundedBy: 'Supplier',
        uses: 0,
        limit: 200,
        ends: ago(-12),
        status: 'scheduled',
    },
    {
        code: 'EASTER',
        discount: '15% off selected items',
        fundedBy: 'Platform',
        uses: 340,
        limit: 340,
        ends: ago(200),
        status: 'ended',
    },
];

export type HomeSection = {
    id: string;
    name: string;
    kind: string;
    visible: boolean;
    order: number;
    items: string;
    schedule?: string;
    device: 'All devices' | 'Mobile only' | 'Desktop only';
};

export const homeSections: HomeSection[] = [
    ['Hero banners', 'Carousel', true, '3 banners', 'All devices'],
    [
        'Shop by category',
        'Featured categories',
        true,
        '8 categories',
        'All devices',
    ],
    [
        'Deals today',
        'Products',
        true,
        '12 products, from running campaigns',
        'All devices',
    ],
    ['Featured shops', 'Shops', true, '6 shops', 'All devices'],
    [
        'New arrivals',
        'Products',
        true,
        'Newest approved products',
        'All devices',
    ],
    [
        'Post what you need',
        'Buyer request promotion',
        true,
        'Banner and button',
        'Mobile only',
    ],
    [
        'Recommended for you',
        'Products',
        false,
        'Needs browsing history',
        'All devices',
    ],
    [
        'Back to school collection',
        'Collection',
        true,
        'Campaign CMP-401',
        'All devices',
    ],
    [
        'Marketplace announcement',
        'Announcement strip',
        false,
        'None set',
        'All devices',
    ],
].map(([name, kind, visible, items, device], index) => ({
    id: `HOM-${index + 1}`,
    name: name as string,
    kind: kind as string,
    visible: visible as boolean,
    order: index + 1,
    items: items as string,
    device: device as HomeSection['device'],
    schedule: index === 7 ? 'Until the campaign ends' : undefined,
}));

export const banners = [
    {
        id: 'BNR-1',
        title: 'Deals from local shops',
        image: '/images/photos/banners/deals.jpg',
        link: '/deals',
        status: 'live',
        ends: ago(-14),
    },
    {
        id: 'BNR-2',
        title: 'Phones and electronics',
        image: '/images/photos/banners/electronics.jpg',
        link: '/products?category=gadget',
        status: 'live',
        ends: ago(-30),
    },
    {
        id: 'BNR-3',
        title: 'Post what you need',
        image: '/images/photos/banners/requests.jpg',
        link: '/requests',
        status: 'live',
        ends: ago(-60),
    },
    {
        id: 'BNR-4',
        title: 'Discover shops',
        image: '/images/photos/banners/shops.jpg',
        link: '/suppliers',
        status: 'scheduled',
        ends: ago(-90),
    },
];

export type RankingFactor = {
    id: string;
    name: string;
    explanation: string;
    weight: number;
};

export const rankingFactors: RankingFactor[] = [
    ['Product relevance', 'How well the product matches the search words.'],
    ['Availability', 'In stock and ready to send.'],
    ['Seller activity', 'The shop replies and updates listings often.'],
    ['Shop engagement', 'Followers, saves and returning buyers.'],
    [
        'Genuine outside traffic',
        'Visits from links the seller or broker shared.',
    ],
    ['Sales performance', 'Paid orders in the last 30 days.'],
    ['Customer ratings', 'Average rating with enough reviews.'],
    ['Fulfilment reliability', 'Orders sent on time and few cancellations.'],
    ['Freshness', 'Newer listings get a short boost.'],
    ['Nearby', 'Shops close to the buyer.'],
    ['Verification', 'Verified sellers and brokers.'],
].map(([name, explanation], index) => ({
    id: `RNK-${index + 1}`,
    name,
    explanation,
    weight: 0,
}));

export const searchTerms = [
    { term: 'iphone', searches: 1840, results: 24, clicks: 610 },
    { term: 'kitenge', searches: 1210, results: 18, clicks: 540 },
    { term: 'sofa', searches: 860, results: 6, clicks: 240 },
    { term: 'cooking oil', searches: 790, results: 4, clicks: 380 },
    { term: 'school bag', searches: 720, results: 9, clicks: 300 },
    { term: 'solar panel', searches: 640, results: 0, clicks: 0 },
    { term: 'gas cylinder', searches: 520, results: 0, clicks: 0 },
    { term: 'airtime', searches: 410, results: 0, clicks: 0 },
    { term: 'laptop', searches: 400, results: 5, clicks: 150 },
    { term: 'nile tech', searches: 380, results: 1, clicks: 300 },
];

/* ------------------------------------------------------ communication */

export const notificationTopics = [
    'Account registration',
    'Verification',
    'Orders',
    'Payments',
    'Deliveries',
    'Broker partnerships',
    'Inventory alerts',
    'Settlements',
    'Payouts',
    'Disputes',
    'Security alerts',
    'Platform updates',
];

export type Template = {
    id: string;
    name: string;
    topic: string;
    channel: 'In-app' | 'Email' | 'Push' | 'SMS';
    audience: string;
    preview: string;
    variables: string[];
    enabled: boolean;
};

export const templates: Template[] = [
    [
        'Welcome',
        'Account registration',
        'Email',
        'Everyone',
        'Welcome to ShopMate, {name}. Start shopping from local shops.',
        ['name'],
    ],
    [
        'Order placed',
        'Orders',
        'In-app',
        'Customers',
        'We got your order {order}. {shop} will confirm it soon.',
        ['order', 'shop'],
    ],
    [
        'Payment received',
        'Payments',
        'SMS',
        'Customers',
        'Payment of {amount} for {order} received.',
        ['amount', 'order'],
    ],
    [
        'New order for you',
        'Orders',
        'Push',
        'Suppliers',
        'New order {order}: {items}. Please confirm it.',
        ['order', 'items'],
    ],
    [
        'Out for delivery',
        'Deliveries',
        'SMS',
        'Customers',
        '{order} is on its way. Delivery code: {code}.',
        ['order', 'code'],
    ],
    [
        'Partnership request',
        'Broker partnerships',
        'In-app',
        'Suppliers',
        '{broker} wants to sell your products.',
        ['broker'],
    ],
    [
        'Low stock',
        'Inventory alerts',
        'In-app',
        'Suppliers',
        '{product} has {count} left.',
        ['product', 'count'],
    ],
    [
        'Money ready',
        'Settlements',
        'In-app',
        'Suppliers and brokers',
        '{amount} from {order} is ready to pay out.',
        ['amount', 'order'],
    ],
    [
        'Payout sent',
        'Payouts',
        'SMS',
        'Suppliers and brokers',
        '{amount} has been sent to {destination}.',
        ['amount', 'destination'],
    ],
    [
        'Case update',
        'Disputes',
        'Email',
        'Everyone',
        'There is an update on case {case}.',
        ['case'],
    ],
    [
        'New sign-in',
        'Security alerts',
        'Email',
        'Everyone',
        'A new sign-in to your account from {device}.',
        ['device'],
    ],
    [
        'Verification result',
        'Verification',
        'In-app',
        'Suppliers and brokers',
        'Your verification is {result}.',
        ['result'],
    ],
].map(([name, topic, channel, audience, preview, variables], index) => ({
    id: `TPL-${index + 1}`,
    name: name as string,
    topic: topic as string,
    channel: channel as Template['channel'],
    audience: audience as string,
    preview: preview as string,
    variables: variables as string[],
    enabled: channel === 'In-app',
}));

export type Announcement = {
    id: string;
    title: string;
    body: string;
    audience: string;
    status: 'draft' | 'scheduled' | 'published' | 'expired';
    publish: string;
    expires: string;
};

export const announcements: Announcement[] = [
    [
        'New payout schedule',
        'Payouts move to weekly from next month.',
        'Suppliers and brokers',
        'draft',
        -5,
        -40,
    ],
    [
        'Back to school deals',
        'School bags and books are on offer this week.',
        'Customers',
        'published',
        3,
        -11,
    ],
    [
        'Verification reminder',
        'Upload your trading licence to keep your Verified badge.',
        'Suppliers',
        'scheduled',
        -2,
        -30,
    ],
    [
        'Gulu and Lira: delivery update',
        'Deliveries to the north may take one more day this week.',
        'Customers in Northern region',
        'published',
        1,
        -6,
    ],
    [
        'Broker markup rules',
        'Brokers must stay within each supplier’s markup limit.',
        'Brokers',
        'published',
        20,
        -10,
    ],
    [
        'Easter sale ended',
        'Thanks for shopping the Easter sale.',
        'All users',
        'expired',
        200,
        190,
    ],
].map(([title, body, audience, status, publish, expires], index) => ({
    id: `ANN-${101 + index}`,
    title: title as string,
    body: body as string,
    audience: audience as string,
    status: status as Announcement['status'],
    publish: ago(publish as number),
    expires: ago(expires as number),
}));

/* --------------------------------------------- roles and permissions */

export const roleNames: Record<AdminRoleId, string> = {
    super: 'Super Administrator',
    marketplace: 'Marketplace Administrator',
    finance: 'Finance Administrator',
    verification: 'Verification Officer',
    moderator: 'Content Moderator',
    operations: 'Order Operations Officer',
    support: 'Customer Support Officer',
    marketing: 'Marketing Administrator',
    analytics: 'Analytics and Reporting Officer',
    readonly: 'Read-only Administrator',
};

export const roleDescriptions: Record<AdminRoleId, string> = {
    super: 'Everything, including roles, settings and financial approvals.',
    marketplace: 'Runs shops, products, categories and orders.',
    finance: 'Transactions, settlements, payouts, refunds and reports.',
    verification: 'Reviews verification applications and documents.',
    moderator: 'Handles reported content, reviews and product moderation.',
    operations: 'Orders, deliveries, returns and disputes.',
    support: 'Answers tickets and looks up accounts and orders.',
    marketing: 'Campaigns, promotions, homepage and announcements.',
    analytics: 'Reads dashboards and exports reports.',
    readonly: 'Can look at records but change nothing.',
};

export const permissionModules = [
    'Users and accounts',
    'Suppliers, brokers and shops',
    'Verification',
    'Products and categories',
    'Orders and deliveries',
    'Disputes and returns',
    'Finance and payouts',
    'Campaigns and content',
    'Moderation',
    'Support',
    'Administrators and roles',
    'Platform settings',
];

export const permissionActions = [
    'View',
    'Create',
    'Edit',
    'Approve',
    'Reject',
    'Publish',
    'Restrict',
    'Export',
    'Manage money',
    'Manage settings',
] as const;

/** Actions that change money, access or the whole platform. */
export const sensitiveActions = [
    'Approve',
    'Restrict',
    'Manage money',
    'Manage settings',
];

const grants: Record<AdminRoleId, Record<string, string[]>> = {
    super: Object.fromEntries(
        permissionModules.map((module) => [module, [...permissionActions]]),
    ),
    marketplace: {
        'Users and accounts': ['View', 'Edit'],
        'Suppliers, brokers and shops': [
            'View',
            'Edit',
            'Approve',
            'Reject',
            'Restrict',
        ],
        'Products and categories': [
            'View',
            'Create',
            'Edit',
            'Approve',
            'Reject',
            'Publish',
            'Restrict',
        ],
        'Orders and deliveries': ['View', 'Edit'],
        Moderation: ['View', 'Approve', 'Reject'],
    },
    finance: {
        'Orders and deliveries': ['View'],
        'Finance and payouts': [
            'View',
            'Approve',
            'Reject',
            'Export',
            'Manage money',
        ],
        'Disputes and returns': ['View'],
    },
    verification: {
        'Users and accounts': ['View'],
        'Suppliers, brokers and shops': ['View'],
        Verification: ['View', 'Approve', 'Reject'],
    },
    moderator: {
        'Products and categories': ['View', 'Approve', 'Reject', 'Restrict'],
        Moderation: ['View', 'Approve', 'Reject', 'Restrict'],
        'Campaigns and content': ['View'],
    },
    operations: {
        'Orders and deliveries': ['View', 'Edit'],
        'Disputes and returns': ['View', 'Create', 'Edit', 'Approve', 'Reject'],
        'Users and accounts': ['View'],
    },
    support: {
        Support: ['View', 'Create', 'Edit'],
        'Users and accounts': ['View'],
        'Orders and deliveries': ['View'],
    },
    marketing: {
        'Campaigns and content': ['View', 'Create', 'Edit', 'Publish'],
        'Products and categories': ['View'],
    },
    analytics: Object.fromEntries(
        permissionModules.map((module) => [module, ['View', 'Export']]),
    ),
    readonly: Object.fromEntries(
        permissionModules.map((module) => [module, ['View']]),
    ),
};

export const hasPermission = (
    role: AdminRoleId,
    module: string,
    action: string,
) => (grants[role][module] ?? []).includes(action);

export const roleChanges: TimelineEvent[] = [
    {
        at: ago(30, 10),
        text: 'Gave Finance Administrator the Export permission on Orders',
        by: 'Ruth Nambi',
    },
    {
        at: ago(64, 15),
        text: 'Created the Analytics and Reporting Officer role',
        by: 'Ruth Nambi',
    },
    {
        at: ago(120, 9),
        text: 'Removed Approve on payouts from Order Operations Officer',
        by: 'Ruth Nambi',
    },
];

/* -------------------------------------------------------- audit trail */

export type AuditEntry = {
    id: string;
    actor: string;
    action: string;
    category:
        | 'Account management'
        | 'Verification'
        | 'Product moderation'
        | 'Order intervention'
        | 'Financial approval'
        | 'Refund decision'
        | 'Payout approval'
        | 'Role change'
        | 'Permission change'
        | 'Settings change'
        | 'Security';
    module: string;
    record: { section: string; id: string };
    at: string;
    result: 'Succeeded' | 'Failed' | 'Blocked';
    reason: string;
    before?: string;
    after?: string;
    approval?: string;
    ip: string;
};

export const auditLog: AuditEntry[] = (
    [
        [
            'ADM-04',
            'Approved verification',
            'Verification',
            'Verification',
            { section: 'verification', id: 'VER-3106' },
            410,
            'Succeeded',
            'All documents valid.',
            'Pending',
            'Approved',
        ],
        [
            'ADM-01',
            'Suspended supplier',
            'Account management',
            'Suppliers',
            { section: 'suppliers', id: 'SUP-209' },
            12,
            'Succeeded',
            'Four failed deliveries and two disputes in a month.',
            'Active',
            'Suspended',
        ],
        [
            'ADM-02',
            'Suspended broker',
            'Account management',
            'Brokers',
            { section: 'brokers', id: 'BRK-308' },
            6,
            'Succeeded',
            'Markup above the partnership limit on three listings.',
            'Active',
            'Suspended',
        ],
        [
            'ADM-05',
            'Restricted product',
            'Product moderation',
            'Products',
            { section: 'products', id: 'PRD-5020' },
            9,
            'Succeeded',
            'Ingredients label missing.',
            'Approved',
            'Restricted',
        ],
        [
            'ADM-05',
            'Asked for product changes',
            'Product moderation',
            'Products',
            { section: 'products', id: 'PRD-5021' },
            4,
            'Succeeded',
            'Photos must show the full set.',
            'Approved',
            'Changes requested',
        ],
        [
            'ADM-03',
            'Approved payout',
            'Payout approval',
            'Payouts',
            {
                section: 'payouts',
                id:
                    payouts.find((row) => row.status === 'approved')?.id ??
                    'PAY-9001',
            },
            1,
            'Succeeded',
            'Balance matches settled orders.',
            'Awaiting review',
            'Approved',
            'Second approval by Ruth Nambi',
        ],
        [
            'ADM-03',
            'Rejected payout',
            'Payout approval',
            'Payouts',
            {
                section: 'payouts',
                id:
                    payouts.find((row) => row.status === 'rejected')?.id ??
                    'PAY-9002',
            },
            2,
            'Succeeded',
            'Destination name does not match the account holder.',
            'Awaiting review',
            'Rejected',
        ],
        [
            'ADM-06',
            'Put order on hold',
            'Order intervention',
            'Orders',
            { section: 'orders', id: 'ORD-100500' },
            3,
            'Succeeded',
            'Customer charged twice; holding until refund of the duplicate.',
            'Processing',
            'On hold',
        ],
        [
            'ADM-03',
            'Approved refund',
            'Refund decision',
            'Refunds',
            { section: 'refunds', id: refundIdFor(1) },
            5,
            'Succeeded',
            'Item not as described; supplier agreed.',
            'Requested',
            'Approved',
        ],
        [
            'ADM-01',
            'Changed role',
            'Role change',
            'Administrators',
            { section: 'admins', id: 'ADM-09' },
            3,
            'Succeeded',
            'New analyst joining the team.',
            'None',
            'Analytics and Reporting Officer',
        ],
        [
            'ADM-01',
            'Changed permissions',
            'Permission change',
            'Roles',
            { section: 'roles', id: 'finance' },
            30,
            'Succeeded',
            'Finance needs to export order lists.',
            'View',
            'View, Export',
        ],
        [
            'ADM-01',
            'Changed setting',
            'Settings change',
            'Settings',
            { section: 'settings', id: 'broker' },
            18,
            'Succeeded',
            'Agreed with the broker team.',
            'Broker markup cap 25%',
            'Broker markup cap 20%',
        ],
        [
            'ADM-07',
            'Tried to approve a payout',
            'Financial approval',
            'Payouts',
            { section: 'payouts', id: payouts[0]?.id ?? 'PAY-9001' },
            2,
            'Blocked',
            'No permission to manage money.',
        ],
        [
            'System',
            'Failed sign-in attempts',
            'Security',
            'Security',
            { section: 'admins', id: 'ADM-10' },
            45,
            'Blocked',
            'Account locked after 5 wrong passwords.',
        ],
        [
            'ADM-02',
            'Hid shop',
            'Account management',
            'Shops',
            { section: 'shops', id: 'SHP-457' },
            6,
            'Succeeded',
            'Broker suspended.',
            'Public',
            'Hidden',
        ],
        [
            'ADM-04',
            'Asked for more information',
            'Verification',
            'Verification',
            { section: 'verification', id: 'VER-3104' },
            11,
            'Succeeded',
            'Trading licence photo cut off.',
            'Under review',
            'More information needed',
        ],
        [
            'ADM-01',
            'Revoked delegated access',
            'Account management',
            'Brokers',
            { section: 'brokers', id: 'BRK-304' },
            30,
            'Succeeded',
            'Supplier suspended; access ended with it.',
            'Active',
            'Revoked',
        ],
    ] as const
)
    .map(
        (
            [
                actor,
                action,
                category,
                module,
                record,
                days,
                result,
                reason,
                before,
                after,
                approval,
            ],
            index,
        ) => ({
            id: `AUD-${20501 + index}`,
            actor:
                actor === 'System'
                    ? 'System'
                    : (sampleAdmins.find((row) => row.id === actor)?.name ??
                      actor),
            action,
            category,
            module,
            record: { ...record },
            at: ago(days, 9 + (index % 9), (index * 17) % 60),
            result,
            reason,
            before,
            after,
            approval,
            ip: `196.43.${(index * 7) % 255}.${(index * 31) % 255}`,
        }),
    )
    .sort((a, b) => b.at.localeCompare(a.at));

function refundIdFor(index: number) {
    const order = sampleOrders.filter((row) => row.refunded > 0)[index];

    return order ? `RFD-${order.id.slice(4)}` : 'RFD-000000';
}

/* ------------------------------------------------------ system health */

export type Service = {
    name: string;
    group: 'Application' | 'Integrations' | 'Background work' | 'Storage';
    status: 'healthy' | 'warning' | 'down' | 'unknown';
    detail: string;
    checked: string;
};

export const services: Service[] = [
    ['Website and app', 'Application', 'healthy', 'Responding normally'],
    ['Database', 'Application', 'healthy', 'Connected'],
    [
        'Payment provider (mobile money)',
        'Integrations',
        'warning',
        'Slow callbacks in the last hour',
    ],
    ['Card payments', 'Integrations', 'unknown', 'Not configured yet'],
    ['Email service', 'Integrations', 'unknown', 'Not configured yet'],
    ['SMS service', 'Integrations', 'unknown', 'Not configured yet'],
    ['Push notifications', 'Integrations', 'unknown', 'Not configured yet'],
    [
        'Background jobs',
        'Background work',
        'healthy',
        '0 waiting, 2 failed today',
    ],
    ['Scheduled tasks', 'Background work', 'healthy', 'Last run 4 minutes ago'],
    ['File storage', 'Storage', 'healthy', '38% used'],
    ['Product photos', 'Storage', 'warning', '12 photos missing thumbnails'],
    ['Backups', 'Storage', 'unknown', 'No backup report received'],
].map(([name, group, status, detail], index) => ({
    name: name as string,
    group: group as Service['group'],
    status: status as Service['status'],
    detail: detail as string,
    checked: ago(0, 9, (index * 3) % 60),
}));

export const incidents = [
    {
        id: 'INC-41',
        title: 'Mobile money callbacks delayed',
        status: 'monitoring',
        started: ago(0, 8, 10),
        impact: 'Payments confirm up to 10 minutes late',
    },
    {
        id: 'INC-40',
        title: 'Product photo thumbnails not created',
        status: 'investigating',
        started: ago(1, 16),
        impact: 'Some product cards show a placeholder',
    },
    {
        id: 'INC-39',
        title: 'Sign-in by SMS failed',
        status: 'resolved',
        started: ago(14, 7),
        impact: 'Phone sign-in down for 40 minutes',
    },
];

export const failedJobs = [
    {
        id: 'JOB-8812',
        job: 'Send order confirmation',
        error: 'Email service not configured',
        at: ago(0, 9, 3),
    },
    {
        id: 'JOB-8807',
        job: 'Create product thumbnails',
        error: 'Image file could not be read',
        at: ago(0, 7, 41),
    },
];

/* ----------------------------------------------------- policies */

export type FeePolicy = {
    id: string;
    name: string;
    appliesTo: string;
    kind: 'Percentage' | 'Fixed' | 'Percentage + fixed';
    value: string;
    status: 'unconfigured' | 'proposed' | 'approved';
    version: string;
    effective?: string;
};

export const feePolicies: FeePolicy[] = [
    ['Platform transaction charge', 'Suppliers', 'Percentage', 'Not set'],
    ['Broker-related platform charge', 'Brokers', 'Percentage', 'Not set'],
    ['Category charges', 'Selected categories', 'Percentage', 'Not set'],
    ['Featured listing charge', 'Suppliers and brokers', 'Fixed', 'Not set'],
    ['Subscription plans', 'Suppliers', 'Fixed', 'Not set'],
    ['Payout charge', 'Suppliers and brokers', 'Fixed', 'Not set'],
    ['Minimum payout', 'Suppliers and brokers', 'Fixed', 'Not set'],
    ['Settlement holding period', 'All sellers', 'Fixed', 'Not set'],
    ['Refund charge', 'Sellers at fault', 'Percentage', 'Not set'],
].map(([name, appliesTo, kind, value], index) => ({
    id: `FEE-${index + 1}`,
    name,
    appliesTo,
    kind: kind as FeePolicy['kind'],
    value,
    status: 'unconfigured',
    version: '—',
}));

export const legalDocuments = [
    {
        name: 'Terms and conditions',
        version: 'Draft 0.3',
        status: 'draft',
        effective: '—',
    },
    {
        name: 'Privacy policy',
        version: 'Draft 0.2',
        status: 'draft',
        effective: '—',
    },
    {
        name: 'Supplier agreement',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
    {
        name: 'Broker agreement',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
    {
        name: 'Returns policy',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
    {
        name: 'Refund policy',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
    {
        name: 'Prohibited products',
        version: 'Draft 0.1',
        status: 'draft',
        effective: '—',
    },
    {
        name: 'Community standards',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
    {
        name: 'Customer protection',
        version: 'Not written',
        status: 'missing',
        effective: '—',
    },
];

export const featureFlags = [
    {
        name: 'Supplier registration',
        live: true,
        note: 'Works today through “Sell on ShopMate”.',
    },
    {
        name: 'Broker registration',
        live: true,
        note: 'Turned on per person from Users.',
    },
    { name: 'Buyer requests', live: true, note: 'Works today.' },
    { name: 'Product reviews', live: true, note: 'Works today.' },
    { name: 'Promotions', live: true, note: 'Seller campaigns work today.' },
    { name: 'Shop following', live: true, note: 'Works today.' },
    { name: 'Broker product promotion', live: true, note: 'Works today.' },
    {
        name: 'Delegated business management',
        live: false,
        note: 'Not built yet.',
    },
    {
        name: 'Payout requests',
        live: true,
        note: 'Requests work; approval is paused.',
    },
    { name: 'Delivery integrations', live: false, note: 'Not built yet.' },
];

/* ---------------------------------------------- activity and alerts */

export type ActivityEvent = {
    id: string;
    at: string;
    type:
        | 'Registration'
        | 'New shop'
        | 'Product published'
        | 'Order placed'
        | 'Payment received'
        | 'Partnership'
        | 'Verification'
        | 'Payout request'
        | 'Dispute opened'
        | 'Admin action';
    text: string;
    by: string;
    ref: { section: string; id: string };
};

export const activityFeed: ActivityEvent[] = (() => {
    const list: ActivityEvent[] = [];
    const recent = (iso: string) => iso >= ago(30);

    sampleUsers
        .filter((row) => recent(row.joined))
        .forEach((user) =>
            list.push({
                id: `EVT-U-${user.id}`,
                at: user.joined,
                type: 'Registration',
                text: `${user.name} created an account`,
                by: user.name,
                ref: { section: 'users', id: user.id },
            }),
        );
    sampleShops
        .filter((row) => recent(row.opened))
        .forEach((shop) =>
            list.push({
                id: `EVT-S-${shop.id}`,
                at: shop.opened,
                type: 'New shop',
                text: `${shop.name} opened a shop`,
                by: shop.name,
                ref: { section: 'shops', id: shop.id },
            }),
        );
    sampleProducts
        .filter(
            (row) =>
                row.published &&
                recent(row.updated) &&
                row.moderation === 'approved',
        )
        .slice(0, 8)
        .forEach((product) =>
            list.push({
                id: `EVT-P-${product.id}`,
                at: product.updated,
                type: 'Product published',
                text: `${product.name} went live`,
                by:
                    sampleSuppliers.find((row) => row.id === product.supplierId)
                        ?.business ?? 'Supplier',
                ref: { section: 'products', id: product.id },
            }),
        );
    sampleOrders.slice(0, 40).forEach((order) => {
        const customer =
            sampleUsers.find((row) => row.id === order.customerId)?.name ??
            'A customer';
        list.push({
            id: `EVT-O-${order.id}`,
            at: order.placed,
            type: 'Order placed',
            text: `${customer} placed ${order.id}`,
            by: customer,
            ref: { section: 'orders', id: order.id },
        });
        if (order.payment !== 'unpaid' && order.payment !== 'failed') {
            list.push({
                id: `EVT-PAY-${order.id}`,
                at: new Date(new Date(order.placed).getTime() + 6 * 60_000)
                    .toISOString()
                    .slice(0, 19),
                type: 'Payment received',
                text: `Payment of UGX ${order.total.toLocaleString('en-UG')} for ${order.id}`,
                by: order.method,
                ref: { section: 'transactions', id: order.id },
            });
        }
    });
    partnerships
        .filter((row) => recent(row.started))
        .forEach((row) =>
            list.push({
                id: `EVT-R-${row.id}`,
                at: row.started,
                type: 'Partnership',
                text: `${sampleBrokers.find((b) => b.id === row.brokerId)?.shopName} asked to sell for ${sampleSuppliers.find((s) => s.id === row.supplierId)?.business}`,
                by:
                    sampleBrokers.find((b) => b.id === row.brokerId)
                        ?.shopName ?? 'Broker',
                ref: { section: 'brokers', id: row.brokerId },
            }),
        );
    verificationApplications
        .filter((row) => recent(row.submitted))
        .forEach((row) =>
            list.push({
                id: `EVT-V-${row.id}`,
                at: row.submitted,
                type: 'Verification',
                text: `${row.type} verification ${row.status === 'pending' ? 'submitted' : row.status.replace('_', ' ')}`,
                by: 'Applicant',
                ref: { section: 'verification', id: row.id },
            }),
        );
    payouts
        .filter((row) => recent(row.requested) && row.status !== 'completed')
        .forEach((row) =>
            list.push({
                id: `EVT-PO-${row.id}`,
                at: row.requested,
                type: 'Payout request',
                text: `Payout of UGX ${row.amount.toLocaleString('en-UG')} requested`,
                by:
                    row.beneficiary.kind === 'supplier'
                        ? (sampleSuppliers.find(
                              (s) => s.id === row.beneficiary.id,
                          )?.business ?? '')
                        : (sampleBrokers.find(
                              (b) => b.id === row.beneficiary.id,
                          )?.shopName ?? ''),
                ref: { section: 'payouts', id: row.id },
            }),
        );
    disputes
        .filter((row) => recent(row.opened))
        .forEach((row) =>
            list.push({
                id: `EVT-D-${row.id}`,
                at: row.opened,
                type: 'Dispute opened',
                text: `${row.category} on ${row.orderId}`,
                by: 'Customer',
                ref: { section: 'disputes', id: row.id },
            }),
        );
    auditLog
        .filter((row) => recent(row.at))
        .forEach((row) =>
            list.push({
                id: `EVT-A-${row.id}`,
                at: row.at,
                type: 'Admin action',
                text: `${row.action} (${row.record.id})`,
                by: row.actor,
                ref: { section: 'audit', id: row.id },
            }),
        );

    return list.sort((a, b) => b.at.localeCompare(a.at));
})();

export const listingsCount = brokerListings.length;
export const delegationCount = delegations.length;
