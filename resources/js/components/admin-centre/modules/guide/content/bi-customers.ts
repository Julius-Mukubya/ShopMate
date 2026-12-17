import { chart, example, flow, table, warn } from '../types';
import type { Chapter } from '../types';
import { analysis } from './analysis';

export const biCustomerChapters: Chapter[] = [
    {
        id: 'bi-geography',
        part: 'Analysis with Aire BI',
        title: 'Geographic intelligence',
        summary: 'Where goods go, where people are and where businesses are.',
        topics: [
            analysis('regional-performance', 'Regional Performance', {
                question:
                    'Which delivery areas buy, and how well are they served?',
                shows: [
                    [
                        'Delivery areas with orders, orders, units, value',
                        'Sales by the city typed on each order.',
                    ],
                    ['Hours to deliver, returns', 'Service quality per area.'],
                ],
                read: 'Areas are what buyers typed: capitals and spaces are ignored, but different spellings remain separate.',
                extra: [
                    chart(
                        'Example orders by area (made-up)',
                        ['Kampala', 140],
                        ['Mukono', 36],
                        ['Nansana', 22],
                        ['Entebbe', 18],
                    ),
                ],
                keywords: 'kampala mukono district city location sales map',
            }),
            analysis('customer-locations', 'Customer Locations', {
                question: 'Where are customers?',
                shows: [
                    [
                        'Customers with a saved address (and without)',
                        'Where they say they live.',
                    ],
                    [
                        'Current (shared location)',
                        'Only people who allowed it: a sample, shown as areas, never coordinates.',
                    ],
                    [
                        'Compare',
                        'Current, registered, delivery and business locations side by side.',
                    ],
                ],
                read: 'These are four different things. Never treat one as another.',
                extra: [
                    table(
                        ['Location', 'Comes from'],
                        ['Current', 'Device, only with permission'],
                        ['Registered', 'Saved address'],
                        ['Delivery', 'Confirmed on the order'],
                        ['Business', 'The trader’s registered address'],
                    ),
                ],
                keywords: 'where customers live gps address',
            }),
            analysis('business-distribution', 'Business Distribution', {
                question: 'Where are suppliers, brokers and shops based?',
                shows: [
                    [
                        'Shops and brokers by district',
                        'With the categories they cover.',
                    ],
                    [
                        'Shops with a recorded position',
                        'Those that have map coordinates.',
                    ],
                ],
                read: 'A shop can sell far from where it is based.',
                keywords: 'shops location coverage',
            }),
            analysis('regional-product-demand', 'Regional Product Demand', {
                question: 'What does one area buy, request and lack?',
                shows: [
                    [
                        'Delivery areas compared',
                        'Use the Delivery area filter to pick areas.',
                    ],
                    [
                        'Requests by customer district',
                        'Asked for, and how many got no offer.',
                    ],
                    [
                        'Onboarding opportunities',
                        'Districts with customers and few shops.',
                    ],
                    [
                        'Signals',
                        'Flags such as delivery problems (3+ orders with 30% or more cancelled, or under half delivered).',
                    ],
                ],
                read: 'Searches and visits carry no location, so they cannot be mapped.',
                keywords: 'area demand recruit suppliers',
            }),
        ],
    },
    {
        id: 'bi-customers',
        part: 'Analysis with Aire BI',
        title: 'Customer intelligence',
        summary:
            'Growth, habits, preferences, retention and where shoppers give up. Always in totals, never named people.',
        topics: [
            analysis('customer-growth', 'Customer Growth', {
                question: 'Are we gaining and keeping customers?',
                shows: [
                    [
                        'New, returning, active users',
                        'Registrations and browsing.',
                    ],
                    ['Active, first-time, repeat buyers', 'Purchasing.'],
                    ['Never purchased', 'Registered with no confirmed order.'],
                    [
                        'Reactivated / Inactive',
                        'Came back after 90+ days; or no purchase for 90+ days.',
                    ],
                    ['Segments', 'Named groups with their definitions.'],
                ],
                read: 'Lots of new accounts but few first-time buyers means people sign up and stall.',
                extra: [
                    example(
                        'Turning it into action (made-up)',
                        '600 registered, 420 never purchased. Try a first-order offer and watch first-time buyers next month.',
                    ),
                ],
                keywords: 'new customers registrations segments inactive',
            }),
            analysis('purchasing-behaviour', 'Purchasing Behaviour', {
                question: 'How recently, how often and how much do buyers buy?',
                shows: [
                    [
                        'Recency × frequency × spend table',
                        'All buyers up to the end of the period, grouped.',
                    ],
                ],
                read: 'Recent and frequent buyers are your best; frequent but not recent are drifting away.',
                extra: [
                    table(
                        ['Group', 'Looks like', 'Do'],
                        ['Best', 'Bought lately, often', 'Keep them happy'],
                        [
                            'New',
                            'Bought lately, once',
                            'Encourage a second purchase',
                        ],
                        ['At risk', 'Often, but long ago', 'Remind them'],
                        ['Lost', 'Once, long ago', 'Low priority'],
                    ),
                ],
                keywords: 'rfm loyalty frequency spend',
            }),
            analysis('customer-preferences', 'Customer Preferences', {
                question: 'What do customers buy, view, search and save?',
                shows: [
                    ['Bought by category', 'From orders.'],
                    ['Viewed, searched, wishlisted, carted', 'From tracking.'],
                    ['Top searches', 'Terms, browsers and results.'],
                ],
                read: 'Something often carted but seldom bought may have a checkout or delivery obstacle.',
                keywords: 'interests categories likes',
            }),
            analysis('customer-retention', 'Customer Retention', {
                question: 'Do new buyers come back?',
                shows: [
                    [
                        'Cohort table',
                        'Each row is the month people first bought; each column, a later month.',
                    ],
                ],
                read: 'Read along a row to see how a group fades. Read down a column to see if newer groups stay longer. Blank cells are months not reached yet.',
                extra: [
                    table(
                        [
                            'First bought (made-up)',
                            'Month 1',
                            'Month 2',
                            'Month 3',
                        ],
                        ['March (100 people)', '22%', '15%', '11%'],
                        ['April (130 people)', '28%', '19%', '—'],
                    ),
                ],
                keywords: 'cohort repeat come back churn',
            }),
            analysis('customer-conversion', 'Customer Conversion', {
                question: 'Where do shoppers give up?',
                shows: [
                    ['Funnel', 'Visits that reached each step, in order.'],
                    ['Overall conversion', 'Visits that ordered.'],
                    [
                        'Cart and checkout abandonment',
                        'The two common drop-offs.',
                    ],
                    ['By device and by source', 'Where it is worse.'],
                ],
                read: 'Fix the biggest drop first. A far worse rate on phones points to the phone layout.',
                extra: [
                    flow(
                        'The funnel',
                        'Visit',
                        'Product view',
                        'Add to cart',
                        'Start checkout',
                        'Order',
                    ),
                    chart(
                        'Example visits at each step (made-up)',
                        ['Visit', 1000],
                        ['Product view', 600],
                        ['Add to cart', 150],
                        ['Checkout', 80],
                        ['Order', 50],
                    ),
                    example(
                        'Reading it',
                        'Cart abandonment = 1 − 80 ÷ 150 = 47%. Checkout abandonment = 1 − 50 ÷ 80 = 38%.',
                    ),
                    warn(
                        'A shopper who returns in a later visit is counted separately.',
                    ),
                ],
                keywords: 'funnel abandonment drop off checkout',
            }),
        ],
    },
    {
        id: 'bi-businesses',
        part: 'Analysis with Aire BI',
        title: 'Business intelligence',
        summary: 'Suppliers, brokers, shops and business growth.',
        topics: [
            analysis('supplier-performance', 'Supplier Performance', {
                question: 'Which suppliers do well and which need help?',
                shows: [
                    [
                        'Views in the dropdown',
                        'Top, growing, active, conversion, fulfilment, support, low activity.',
                    ],
                    [
                        'Fulfilment',
                        'Average dispatch of 48 hours or more, or under half delivered with 3+ orders.',
                    ],
                    [
                        'Support',
                        '30%+ cancelled, 3+ complaints, or rating under 3.',
                    ],
                ],
                read: 'Use “support” and “fulfilment” as a call list, not a punishment list: look at the orders first.',
                keywords: 'sellers ranking help slow',
            }),
            analysis('broker-performance', 'Broker Performance', {
                question: 'Which brokers bring sales?',
                shows: [
                    [
                        'Top, growing, active, traffic, conversion, low activity',
                        'Orders, value, visits and partners.',
                    ],
                ],
                read: 'A broker’s orders are fulfilled by a supplier, so they also appear in that supplier’s figures.',
                keywords: 'brokers ranking traffic',
            }),
            analysis('shop-performance', 'Shop Performance', {
                question: 'Are shops being visited and do visits become sales?',
                shows: [
                    [
                        'Traffic and conversion',
                        'Visits and the share that order.',
                    ],
                    [
                        'Low visibility',
                        'Shops with products but almost no visits.',
                    ],
                ],
                read: 'Visits without sales: check prices and photos. No visits: feature the shop.',
                keywords: 'storefront visits views',
            }),
            analysis('business-growth', 'Business Growth', {
                question: 'Are new businesses joining and staying active?',
                shows: [
                    [
                        'Applications, approved, rejected, approval rate',
                        'Onboarding.',
                    ],
                    ['Average days to decision', 'How long applicants wait.'],
                    [
                        'New shops and brokers; active and inactive',
                        'Activity is a confirmed order in the last 30 days.',
                    ],
                ],
                read: 'A long wait loses applicants. Many inactive shops means they need help after approval.',
                keywords: 'onboarding applications new shops',
            }),
        ],
    },
];
