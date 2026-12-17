import { chart, example, flow, list, steps, table, tip, warn } from '../types';
import type { Chapter } from '../types';
import { analysis } from './analysis';

export const biMarketChapters: Chapter[] = [
    {
        id: 'bi-time',
        part: 'Analysis with Aire BI',
        title: 'Time and seasons',
        summary: 'Busy hours, busy days, months and seasons.',
        topics: [
            analysis('peak-hours', 'Peak Hours', {
                question: 'At what hours do people browse and buy?',
                shows: [
                    [
                        'Heatmap: weekday by hour (orders)',
                        'Darker squares are busier.',
                    ],
                    [
                        'Heatmap of views',
                        'When people look, which may be earlier than when they buy.',
                    ],
                    ['Busiest hour and weekday', 'By order count.'],
                ],
                read: 'Time announcements and campaigns just before the busy hours.',
                extra: [
                    chart(
                        'Example orders by hour (made-up)',
                        ['09:00', 8],
                        ['12:00', 17],
                        ['18:00', 25],
                        ['21:00', 30],
                    ),
                ],
                keywords: 'time of day when busy',
            }),
            analysis('peak-days', 'Peak Days', {
                question: 'Which days of the week and month are busiest?',
                shows: [
                    [
                        'Average orders per weekday',
                        'Averaged, so periods with more Mondays stay fair.',
                    ],
                    ['Weekdays against weekends', 'Orders per day.'],
                    ['Orders by day of month', 'Payday patterns.'],
                ],
                read: 'A rise around month end usually follows pay days.',
                keywords: 'weekend monday month end payday',
            }),
            analysis('monthly-trends', 'Monthly Trends', {
                question: 'How does each month compare, also with last year?',
                shows: [
                    [
                        'Sales value by bucket with last year dashed',
                        'Only if there are orders a year back.',
                    ],
                    ['Category sales by month', 'Heatmap.'],
                ],
                read: 'Without a full year of history there is no year-on-year figure, and the page says so.',
                keywords: 'month on month year on year',
            }),
            analysis('seasonal-performance', 'Seasonal Performance', {
                question:
                    'How did Christmas, Easter, school reopening or a promotion do?',
                shows: [
                    [
                        'Configured seasonal periods',
                        'Orders and value during each, against the same number of days before.',
                    ],
                    [
                        'Campaign timing',
                        'Sales of a campaign’s products while it ran.',
                    ],
                ],
                read: 'A rise shows a pattern, not proof that the season or campaign caused it. Season dates are set in Analytics Settings.',
                extra: [
                    example(
                        'Reading a season (made-up)',
                        'Christmas: 14 days with UGX 9m, against UGX 6m in the 14 days before: +50%.',
                    ),
                ],
                keywords: 'christmas easter holiday school campaign',
            }),
        ],
    },
    {
        id: 'bi-marketing',
        part: 'Analysis with Aire BI',
        title: 'Marketing intelligence',
        summary:
            'Where visitors come from and what campaigns and banners bring.',
        topics: [
            analysis('traffic-sources', 'Traffic Sources', {
                question: 'Where do visits come from, and which bring orders?',
                shows: [
                    [
                        'Sources',
                        'Direct, search, social, referral, campaign: visits, views, carts, orders, value.',
                    ],
                    [
                        'Trader links',
                        'Visits through addresses carrying ?ref=code. Not checked against an account.',
                    ],
                ],
                read: 'Do not add visitors across sources: one person can arrive from two.',
                extra: [
                    flow(
                        'How an order is credited',
                        'Visit from a source',
                        'Within 30 days',
                        'Order placed',
                        'Credited to that source',
                    ),
                    tip(
                        'A later “direct” visit never takes the credit from a real source.',
                    ),
                ],
                keywords: 'google facebook whatsapp referral where visitors',
            }),
            analysis('customer-acquisition', 'Customer Acquisition', {
                question: 'Which sources bring new customers?',
                shows: [
                    ['New customers (first order)', 'By first source.'],
                    [
                        'Registrations, returning orders',
                        'Other results by source.',
                    ],
                    [
                        'Spend recorded, cost per new customer',
                        'Only where you entered spend.',
                    ],
                ],
                read: 'CAC appears only with real spend; nothing is estimated.',
                extra: [
                    example(
                        'Cost per customer (made-up)',
                        'UGX 200,000 spent on a source that brought 8 new customers: 25,000 each.',
                    ),
                ],
                keywords: 'cac acquisition new buyers advertising cost',
            }),
            analysis('campaign-performance', 'Campaign Performance', {
                question: 'Did a marketing campaign pay off?',
                shows: [
                    [
                        'Visits, orders, value per campaign',
                        'From tracked links.',
                    ],
                    [
                        'Marketing spend recorded',
                        'Where you add what you spent.',
                    ],
                    ['Cost per order, ROAS', 'Appear once spend is entered.'],
                ],
                read: 'ROAS is sales value divided by spend. It is not profit.',
                extra: [
                    steps(
                        'Enter the spend: source, campaign, amount and date.',
                        'Wait for orders to come in.',
                        'Compare cost per order with what you earn per order.',
                    ),
                    example(
                        'ROAS (made-up)',
                        'Spent 100,000; orders worth 600,000 came from it: ROAS 6. Aire keeps only its charge on those sales.',
                    ),
                ],
                keywords: 'roas advert spend return',
            }),
            analysis('homepage-performance', 'Homepage Performance', {
                question:
                    'Do people notice and click the banners and featured items?',
                shows: [
                    [
                        'Banner impressions, clicks, click-through rate',
                        'Counted when on screen, once per visit.',
                    ],
                    [
                        'By placement and device; campaigns; featured products',
                        'Where clicks happen.',
                    ],
                    ['Rules', 'How impressions and sources are counted.'],
                ],
                read: 'Orders are not linked to the banner that led to them, so judge banners by clicks.',
                keywords: 'banner clicks impressions ctr',
            }),
        ],
    },
    {
        id: 'bi-demand',
        part: 'Analysis with Aire BI',
        title: 'Market demand',
        summary:
            'Searches, requests and what people want that Aire does not yet offer.',
        topics: [
            analysis('search-intelligence', 'Search Intelligence', {
                question:
                    'What do people search for, and what do they not find?',
                shows: [
                    [
                        'Searches, success rate, no results, few results',
                        'How well search serves people.',
                    ],
                    [
                        'Most searched',
                        'With how many went on to view or buy in that visit.',
                    ],
                    [
                        'Found nothing (repeated)',
                        'Strong signs of missing products.',
                    ],
                    ['Emerging and declining terms', 'Changes of 25% or more.'],
                ],
                read: 'For a repeated “no result”: does the product exist under another name? Improve the listing. If not, recruit a supplier.',
                extra: [
                    table(
                        ['Search (made-up)', 'Times', 'No result', 'Action'],
                        ['gas cooker', '34', '34', 'Find a supplier'],
                        ['sneekers', '12', '12', 'Spelling: check titles'],
                        ['phone case', '80', '0', 'Fine'],
                    ),
                ],
                keywords: 'search terms not found zero results',
            }),
            analysis('unmet-demand', 'Unmet Demand', {
                question: 'What demand is Aire failing to meet?',
                shows: [
                    ['Requests with no offer', 'By category and district.'],
                    ['Searched and not found', 'Repeated terms.'],
                    [
                        'Demand against supply',
                        'Flags: few suppliers, low availability, requests unmet.',
                    ],
                ],
                read: 'This is your recruitment list. Start where several signals agree.',
                extra: [
                    example(
                        'Agreeing signals (made-up)',
                        'Home category: 6 requests with no offer, 40 searches with nothing, 2 suppliers. Recruit there first.',
                    ),
                ],
                keywords: 'opportunity gap missing products recruit',
            }),
            analysis('product-requests', 'Product Requests', {
                question: 'What happens to Request a Product?',
                shows: [
                    ['Requests, customers, units', 'Volume.'],
                    [
                        'Received offers / no offers, offers per request',
                        'Response from traders.',
                    ],
                    ['Hours to first offer and to a selection', 'Speed.'],
                    [
                        'Became orders, delivered, expired, fulfilment rate',
                        'Results.',
                    ],
                ],
                read: 'Privacy: only counts and categories are shown, never what a customer asked for.',
                extra: [
                    chart(
                        'Example (made-up)',
                        ['Requests', 50],
                        ['Got offers', 36],
                        ['Selected', 22],
                        ['Ordered', 17],
                    ),
                ],
                keywords: 'sourcing request offers fulfilment',
            }),
            analysis('market-opportunities', 'Market Opportunities', {
                question: 'Where are demand and supply out of balance?',
                shows: [
                    ['High demand', '20% or more of all demand signals.'],
                    [
                        'Too few suppliers',
                        'Two or fewer suppliers with real demand.',
                    ],
                    [
                        'Interest but little available',
                        'Under 60% of products in stock.',
                    ],
                    [
                        'Oversupplied, Underperforming, Declining, Needs marketing',
                        'The other imbalances.',
                    ],
                ],
                read: 'A category is flagged only when there are enough signals, so an empty list can simply mean too little data.',
                extra: [
                    list(
                        '**Too few suppliers** → recruit.',
                        '**Little available** → ask for restocking.',
                        '**Needs marketing** → feature it.',
                        '**Oversupplied** → do not recruit more.',
                    ),
                ],
                keywords: 'gaps balance categories recruit',
            }),
        ],
    },
    {
        id: 'bi-finance',
        part: 'Analysis with Aire BI',
        title: 'Financial intelligence',
        summary: 'Value, revenue, payments and earnings.',
        topics: [
            analysis('financial-overview', 'Financial Overview (analysis)', {
                question: 'What is the value of trade and whose is it?',
                shows: [
                    [
                        'GMV, ordered, delivered, cancelled, refunded, net value',
                        'Net is delivered value less completed refunds.',
                    ],
                    [
                        'Online verified, cash collected',
                        'Cash is held by the supplier, not Aire.',
                    ],
                    [
                        'Platform charges recorded / Recognised revenue',
                        'What orders set aside, against what the ledger recognises. They differ.',
                    ],
                    ['Held and released earnings', 'Settlement state.'],
                ],
                read: 'Quote **recognised platform revenue** as Aire’s income. Never quote GMV as income. Delivery charges are not recorded separately.',
                extra: [
                    chart(
                        'Example (UGX thousands, made-up)',
                        ['GMV', 10000],
                        ['Delivered value', 8200],
                        ['Platform revenue', 500],
                    ),
                ],
                keywords: 'gmv revenue income cash net',
            }),
            analysis('revenue-performance', 'Revenue Performance', {
                question: 'Where does platform income come from?',
                shows: [
                    ['Revenue over time', 'Recognised revenue.'],
                    [
                        'By category, area, supplier, broker, campaign, product',
                        'Recorded charges and allocations.',
                    ],
                ],
                read: 'Breakdowns use amounts recorded on orders. They are allocations, not cash that has moved.',
                keywords: 'commission earnings platform charge',
            }),
            analysis('payment-analysis', 'Payment Analysis', {
                question: 'How do people pay, and how reliably?',
                shows: [
                    [
                        'Methods',
                        'Online against cash on delivery, counts and value.',
                    ],
                    ['Payment status', 'Pending, successful, failed.'],
                    ['Refunds', 'By status.'],
                ],
                read: 'Many failed online payments suggests a problem at the payment step.',
                keywords: 'cash on delivery mobile money card failed',
            }),
            analysis('earnings-and-settlements', 'Earnings and Settlements', {
                question:
                    'What have suppliers and brokers earned, and what is still held?',
                shows: [
                    ['Supplier and broker earnings', 'By business.'],
                    [
                        'Settlements by status, payout and refund activity',
                        'Held, released, paid.',
                    ],
                ],
                read: 'A large held figure is normal before delivery and the release period; if it only grows, check Settlements.',
                keywords: 'payouts held released sellers',
            }),
        ],
    },
    {
        id: 'bi-platform',
        part: 'Analysis with Aire BI',
        title: 'Platform, operations, insights and reports',
        summary:
            'Usage, delivery, problems, insights, exports, settings and data health.',
        topics: [
            analysis('platform-usage', 'Platform Usage', {
                question: 'How much is Aire used, and on what devices?',
                shows: [
                    ['Visits, browsers, page views', 'Over time.'],
                    [
                        'Visits from new browsers; by device',
                        'Reach and screen type.',
                    ],
                ],
                read: 'A browser is not a person: one person with a phone and a laptop counts twice.',
                keywords: 'traffic visits mobile desktop',
            }),
            analysis('feature-performance', 'Feature Performance', {
                question: 'Which features are used and finished?',
                shows: [
                    [
                        'Customer features',
                        'Times opened, browsers, adoption, completion.',
                    ],
                    [
                        'Supplier and broker actions',
                        'What traders actually do.',
                    ],
                    ['Messaging and notices', 'Counts only, never the text.'],
                ],
                read: 'Opened often but rarely completed suggests the feature is confusing.',
                keywords: 'adoption usage features',
            }),
            analysis('delivery-performance', 'Delivery Performance', {
                question: 'How fast are orders dispatched and delivered?',
                shows: [
                    [
                        'Hours to payment, dispatch, delivery',
                        'Averages and median, with how many orders each uses.',
                    ],
                    [
                        'Delivered of confirmed; waiting to be dispatched',
                        'Backlog.',
                    ],
                    ['Supplier fulfilment', 'Per shop.'],
                    [
                        'Approvals view',
                        'How long applications and products wait for review.',
                    ],
                ],
                read: 'Compare the median with the average: a high average with a low median means a few very slow orders.',
                extra: [
                    example(
                        'Median against average (made-up)',
                        'Dispatch hours 4, 5, 6, 7, 98: median 6, average 24.',
                    ),
                ],
                keywords: 'slow shipping dispatch time review time',
            }),
            analysis('returns-and-cancellations', 'Returns and Cancellations', {
                question: 'What goes wrong, and why?',
                shows: [
                    [
                        'Cancellation rate and count, returns, refunds, disputes, support cases',
                        'Volume of problems.',
                    ],
                    [
                        'Reasons as written',
                        'For cancellations, returns and disputes.',
                    ],
                    ['Hours to decide and pay a refund', 'Your own speed.'],
                    [
                        'Suppliers with frequent cancellations',
                        'Who to talk to.',
                    ],
                ],
                read: 'Read the reasons before the rate: they tell you what to fix.',
                keywords: 'refund complaint cancel reasons',
            }),
            analysis('strategic-insights', 'Strategic Insights', {
                question: 'What deserves my attention?',
                shows: [
                    ['New, acknowledged, dismissed', 'Your to-read list.'],
                    [
                        'Each insight',
                        'A statement, the figures behind it, a suggested action and its limits.',
                    ],
                    [
                        'Look for insights',
                        'Checks the chosen period now; it also runs daily at 06:00.',
                    ],
                ],
                read: 'An insight is an observation, never a prediction. Acknowledge it when acted on; dismiss it if not useful.',
                extra: [
                    table(
                        ['Insight', 'Fires when (default settings)'],
                        [
                            'Sales or category change',
                            'Moved 25% or more, with enough orders',
                        ],
                        ['Viewed but not bought', '8+ views, no orders'],
                        ['Searches without results', 'Same term 3+ times'],
                        ['Requests without offers', '3+ in a category'],
                        [
                            'Frequent cancellations',
                            'Supplier with 3+ orders, 30%+ cancelled',
                        ],
                        ['Out of stock but wanted', 'Zero stock, still viewed'],
                        [
                            'Traffic that does not buy',
                            'A source with many visits, no orders',
                        ],
                        [
                            'Demand without local suppliers',
                            'A district with orders, no supplier there',
                        ],
                    ),
                ],
                keywords: 'alerts recommendations rules',
            }),
            analysis('reports-and-exports', 'Reports and Exports', {
                question: 'How do I share or download the figures?',
                shows: [
                    [
                        'Reports',
                        'Executive, sales, products, categories, suppliers, customers, demand, marketing, geography, seasonal, finance, operations, insights.',
                    ],
                    [
                        'Generated files',
                        'Your downloads, kept 7 days by default.',
                    ],
                ],
                read: 'A report uses the period, comparison and filters chosen at the top. No customer contact details or message text is exported.',
                extra: [
                    steps(
                        'Set the period and filters.',
                        'Choose a report and preview it.',
                        'Choose CSV, Excel or the printable page.',
                        'Download it from Generated files.',
                    ),
                    warn(
                        'A file stuck as waiting means the background worker is not running.',
                    ),
                ],
                keywords: 'download csv excel print export',
            }),
            analysis('analytics-settings', 'Analytics Settings', {
                question:
                    'What is collected, how long is it kept, and how are figures judged?',
                shows: [
                    [
                        'Collect events; respect privacy signals',
                        'Tracking switches.',
                    ],
                    [
                        'Session length, attribution and funnel windows',
                        '30 minutes, 30 days, 7 days by default.',
                    ],
                    [
                        'Retention',
                        'Raw events 180 days, sessions 365, exports 7, coordinates 30.',
                    ],
                    [
                        'Thresholds',
                        'Frequent buyer 3, inactive 90 days, growth 25%, unmet demand 3, minimum sample 30.',
                    ],
                    ['Seasons', 'The dates used by Seasonal Performance.'],
                ],
                read: 'Changing a threshold changes what is flagged. Changes are written to the audit log.',
                keywords: 'privacy retention thresholds seasons',
            }),
            analysis('data-health', 'Data Health', {
                question: 'Can I rely on the figures today?',
                shows: [
                    [
                        'Collection on or off, events and last 24 hours',
                        'Is data arriving?',
                    ],
                    [
                        'Waiting and failed jobs, daily summary coverage',
                        'Is it being processed?',
                    ],
                    [
                        'Coverage by metric; definitions; processing history',
                        'What each figure rests on.',
                    ],
                ],
                read: 'No events in 24 hours, or missing summary days, means ask the developer to check the scheduler and worker.',
                keywords: 'broken empty stale scheduler coverage',
            }),
        ],
    },
    {
        id: 'bi-older',
        part: 'Analysis with Aire BI',
        title: 'The simpler Analytics page',
        summary: 'The daily figures page, separate from Aire BI.',
        topics: [
            {
                id: 'analytics',
                title: 'Analytics (daily figures)',
                keywords: 'reports daily rebuild',
                open: { section: 'analytics', label: 'Open Analytics' },
                blocks: [
                    table(
                        ['Figure', 'Meaning'],
                        [
                            'Paid orders and value, 30 days',
                            'Recent paid sales.',
                        ],
                        [
                            'Platform charges, 30 days',
                            'Charges on those sales.',
                        ],
                        ['New accounts, 30 days', 'Registrations.'],
                    ),
                    steps(
                        'Figures are rebuilt nightly.',
                        'To count again now, use **Rebuild the last 30 days**.',
                    ),
                    tip(
                        'Use it for a quick daily list. Use Aire BI for analysis.',
                    ),
                ],
            },
        ],
    },
];
