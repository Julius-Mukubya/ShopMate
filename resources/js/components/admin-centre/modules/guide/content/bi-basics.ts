import {
    chart,
    example,
    flow,
    h,
    list,
    p,
    page,
    steps,
    table,
    tip,
    warn,
} from '../types';
import type { Chapter } from '../types';

export const biBasicsChapters: Chapter[] = [
    {
        id: 'bi-basics',
        part: 'Analysis with Aire BI',
        title: 'Aire BI: the basics',
        summary:
            'Where the figures come from, periods, filters, definitions and when to trust a number.',
        topics: [
            page(
                'bi',
                'Aire BI',
                'What Aire BI is',
                [
                    p(
                        'Aire BI is the analysis area. It **reads** orders, payments, products and requests and never changes them. Its 48 pages are listed in the sidebar under Aire BI, in groups.',
                    ),
                    flow(
                        'Where the figures come from',
                        'Visitors browse, search and buy',
                        'Events and business records',
                        'Daily summaries (hourly)',
                        'Report pages and insights',
                    ),
                    table(
                        ['Kind of figure', 'From', 'Complete?'],
                        [
                            'Orders, money, stock, requests',
                            'The business records',
                            'Yes',
                        ],
                        [
                            'Visits, views, searches, carts',
                            'Tracking in the browser and server',
                            'Only since tracking began, and not for people who block it',
                        ],
                    ),
                ],
                'analytics business intelligence data source',
            ),
            {
                id: 'bi-periods',
                title: 'Periods and comparison',
                keywords:
                    'date range today yesterday week month quarter year custom compare previous',
                blocks: [
                    p(
                        'Every page has a period. Choices: today, yesterday, last 7 or 30 days, this or previous week, month, quarter and year, all available data, or a custom range. Days are Uganda days.',
                    ),
                    p(
                        'Compare against the previous equivalent period, previous week, month, quarter or year, the same period last year, a custom range, or nothing.',
                    ),
                    example(
                        'What “previous equivalent period” means',
                        'If you choose 1–10 June, it is compared with 22–31 May: the same number of days just before.',
                    ),
                    tip(
                        'For seasonal shops compare with “same period last year”. Comparing December with November mostly measures Christmas.',
                    ),
                ],
            },
            {
                id: 'bi-filters',
                title: 'Filters and “More filters”',
                keywords:
                    'filter category supplier broker product district segment payment device price',
                blocks: [
                    p(
                        'Filters narrow a page to what you ask about. The main ones show beside the period; the rest are under **More filters**. Active filters appear as chips you can remove.',
                    ),
                    table(
                        ['Filter', 'Examples'],
                        [
                            'Catalogue',
                            'Category, subcategory, product, price range, availability',
                        ],
                        ['Business', 'Supplier, broker, business type'],
                        [
                            'Customer',
                            'Segment (one-time, repeat, frequent), new or returning, district',
                        ],
                        [
                            'Order',
                            'Status, payment method, payment status, delivery area',
                        ],
                        ['Traffic', 'Source, campaign, device'],
                    ),
                    warn(
                        'Customer segment and district narrow purchases, not browsing. Visits and views are not tied to a customer’s saved district.',
                    ),
                ],
            },
            {
                id: 'bi-terms',
                title: 'The words that matter',
                keywords:
                    'definition meaning gmv orders placed confirmed delivered aov revenue cash conversion abandonment retention repeat ctr cac roas',
                blocks: [
                    table(
                        ['Term', 'Plain meaning', 'How it is worked out'],
                        [
                            'Orders placed',
                            'Every order line, including unpaid and cancelled.',
                            'Count of orders',
                        ],
                        [
                            'Confirmed orders',
                            'Committed: paid online or accepted as cash on delivery.',
                            'Processing, shipped, delivered, disputed, needs attention',
                        ],
                        [
                            'Delivered orders',
                            'Goods reached the customer.',
                            'Status delivered',
                        ],
                        [
                            'GMV',
                            'What customers committed to pay for goods. **Not** Aire’s income.',
                            'Sum of confirmed order totals',
                        ],
                        [
                            'Average order value',
                            'Typical value of one order (one product line).',
                            'GMV ÷ confirmed orders',
                        ],
                        [
                            'Platform revenue',
                            'Charges Aire holds under current finance rules.',
                            'From the ledger',
                        ],
                        [
                            'Cash collected',
                            'Cash shops confirmed plus verified online payments.',
                            'Successful payments',
                        ],
                        [
                            'Conversion rate',
                            'Share of visits that ordered.',
                            'Visits with an order ÷ visits',
                        ],
                        [
                            'Cart abandonment',
                            'Added to cart but never started checkout.',
                            '1 − checkouts ÷ carts',
                        ],
                        [
                            'Checkout abandonment',
                            'Started checkout but did not order.',
                            '1 − orders ÷ checkouts',
                        ],
                        [
                            'Cancellation rate',
                            'Share of placed orders cancelled.',
                            'Cancelled ÷ placed',
                        ],
                        [
                            'Return rate',
                            'Share of delivered orders returned.',
                            'Approved returns ÷ delivered',
                        ],
                        [
                            'Repeat rate',
                            'Share of buyers who bought more than once.',
                            'Buyers with 2+ purchases ÷ buyers',
                        ],
                        [
                            'Retention',
                            'Last period’s buyers who bought again.',
                            'In both periods ÷ earlier',
                        ],
                        [
                            'CTR',
                            'Share of banner or card views that were opened.',
                            'Clicks ÷ impressions',
                        ],
                        [
                            'CAC',
                            'Marketing cost per new customer.',
                            'Spend ÷ new customers',
                        ],
                        [
                            'ROAS',
                            'Sales value per shilling of advertising. **Not profit.**',
                            'GMV from source ÷ spend',
                        ],
                    ),
                    h('One example with all the sales words'),
                    example(
                        'A small week (made-up)',
                        '10 orders placed. 2 were never paid and 1 cancelled, so 7 are confirmed, worth UGX 350,000 in total.',
                        'GMV = 350,000. Average order value = 350,000 ÷ 7 = 50,000. Cancellation rate = 1 ÷ 10 = 10%.',
                        '5 of the 7 are delivered so far; the other 2 are still on the way.',
                    ),
                    chart(
                        'The same week',
                        ['Placed', 10],
                        ['Confirmed', 7],
                        ['Delivered', 5],
                    ),
                ],
            },
            {
                id: 'bi-reading',
                title: 'Reading tiles, charts and notes',
                keywords:
                    'tile arrow change percent info icon chart table heatmap funnel not enough data unavailable dash',
                blocks: [
                    list(
                        '**Tile**: one figure, often with the change against the comparison period. Many can be clicked to open the page behind them.',
                        '**“i” icon**: the definition or a caution for that figure.',
                        '**Bars and lines**: a dashed line usually shows the comparison period.',
                        '**Heatmap**: darker means more.',
                        '**Funnel**: how many visits reached each step.',
                        '**A dash or “not enough data”**: there is nothing reliable to show. It is not zero.',
                    ),
                    example(
                        'Reading a change',
                        '“Orders 40, ▲ 25%” means the comparison period had 32.',
                    ),
                    warn(
                        'Percentages on small numbers mislead. 1 order becoming 3 is “+200%”.',
                    ),
                ],
            },
            {
                id: 'bi-trust',
                title: 'When to trust a number',
                keywords:
                    'sample size tracking privacy data health coverage history',
                blocks: [
                    steps(
                        'Check the notes on the page: they say what is missing.',
                        'Check the sample. Insights need at least 30 observations by default.',
                        'Check **Data Health** if behaviour figures look empty or stale.',
                        'Remember tracking misses people who use Do Not Track or Global Privacy Control.',
                        'Visitors are **browsers**, not people.',
                    ),
                    p(
                        'Raw events are kept 180 days by default, then summarised. Older periods still show totals, but filters may not apply to them.',
                    ),
                ],
            },
        ],
    },
];
