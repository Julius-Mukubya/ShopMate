import { example, flow, h, list, p, steps, table, tip, warn } from '../types';
import type { Chapter } from '../types';

export const startChapters: Chapter[] = [
    {
        id: 'welcome',
        part: 'Start here',
        title: 'Using the Super Admin Centre',
        summary:
            'How to move around, search, and work with any page of the Admin Centre.',
        topics: [
            {
                id: 'about-this-guide',
                title: 'About this guide',
                keywords: 'help manual book read search how to use',
                blocks: [
                    p(
                        'This guide explains every page of the Super Admin Centre. Read it like a book with the Previous and Next buttons, pick a chapter from the contents, or type what you want in the search box.',
                    ),
                    p(
                        'Each topic about a page has an **Open** button that takes you to that page. Examples use **made-up figures** to show how to read a number. They are never your real data.',
                    ),
                    tip(
                        'For analysis questions such as “which products are people viewing but not buying?”, start with the chapter “I want to find out…”.',
                    ),
                ],
            },
            {
                id: 'getting-around',
                title: 'Getting around',
                keywords:
                    'sidebar menu navigation search tasks bell account phone',
                blocks: [
                    table(
                        ['Where', 'What it does'],
                        [
                            'Sidebar (left)',
                            'All pages, in groups. Click a group name to fold or unfold it. You always arrive on Overview when you sign in.',
                        ],
                        [
                            'Search box (top)',
                            'Jumps to a page, or searches real accounts by name, email or phone.',
                        ],
                        [
                            'Tasks button',
                            'Opens what is waiting for your decision.',
                        ],
                        [
                            'Bell',
                            'Alerts and notices, with a link to the Activity Centre.',
                        ],
                        [
                            'Your initials',
                            'Profile, password and security, preferences, sign out.',
                        ],
                        [
                            'Bottom bar (phones)',
                            'Home, Tasks, Orders, Money and More.',
                        ],
                    ),
                ],
            },
            {
                id: 'working-with-pages',
                title: 'How list pages work',
                keywords:
                    'table filter search record action reason audit pagination open row',
                blocks: [
                    p(
                        'Most pages have the same shape: figure tiles at the top, then a search box and filters, then a table. Open a row to see the full record.',
                    ),
                    flow(
                        'Making a change on a record',
                        'Open the row',
                        'Read the facts and history',
                        'Choose an action button',
                        'Give a reason if asked',
                        'Confirm',
                        'Recorded in Audit Logs',
                    ),
                    warn(
                        'Actions change real records and many send a notice to the person concerned. Where a reason is asked for, write one the other person can be shown.',
                    ),
                ],
            },
        ],
    },
    {
        id: 'marketplace',
        part: 'Start here',
        title: 'How the marketplace works',
        summary: 'The people, the order journey and where the money goes.',
        topics: [
            {
                id: 'roles',
                title: 'Who is who',
                keywords:
                    'customer supplier seller broker operations support finance superadmin roles',
                blocks: [
                    table(
                        ['Role', 'What they do'],
                        [
                            'Customer',
                            'Browses, buys, requests products, reviews, opens disputes.',
                        ],
                        [
                            'Supplier (seller)',
                            'Owns products and stock, delivers every order, collects cash on delivery.',
                        ],
                        [
                            'Broker',
                            'Sells a supplier’s product under their own shop name and price. Holds no stock.',
                        ],
                        [
                            'Operations admin',
                            'Verifies businesses, reviews products and campaigns, watches orders and delivery.',
                        ],
                        ['Support admin', 'Tickets, disputes and messages.'],
                        [
                            'Finance admin',
                            'Settlements, refunds, payouts, cash collection.',
                        ],
                        [
                            'Superadmin',
                            'Everything, plus settings, roles and Aire BI.',
                        ],
                    ),
                    p(
                        'An account is a supplier or a broker, never both, and a staff account cannot trade.',
                    ),
                ],
            },
            {
                id: 'order-journey',
                title: 'The journey of an order',
                keywords:
                    'checkout payment cart cash on delivery flutterwave status shipped delivered',
                blocks: [
                    p(
                        'A cart is paid for together, but **each product line becomes its own order**. Prices and names are frozen on the order, so later edits never change history.',
                    ),
                    flow(
                        'Online payment (card or mobile money)',
                        'Checkout',
                        'Waiting for payment',
                        'Provider confirms payment on our server',
                        'Being prepared',
                        'Shipped',
                        'Delivered',
                    ),
                    flow(
                        'Cash on delivery',
                        'Checkout',
                        'Being prepared at once',
                        'Shipped',
                        'Delivered',
                        'Cash recorded as collected',
                    ),
                    p(
                        'Other outcomes: **cancelled**, **disputed**, and **needs attention** (for example, paid but out of stock).',
                    ),
                ],
            },
            {
                id: 'money-journey',
                title: 'Where the money goes',
                keywords:
                    'commission platform charge settlement ledger payout broker share supplier share',
                blocks: [
                    flow(
                        'From payment to payout',
                        'Payment confirmed',
                        'Ledger entries written',
                        'Settlement created and held',
                        'Order delivered and release days pass',
                        'Finance releases it',
                        'Payout requested and recorded as paid',
                    ),
                    example(
                        'How one sale is split (made-up rate and prices)',
                        'A broker sells a supplier’s UGX 40,000 bag for UGX 50,000. The platform charge is taken from the sale.',
                        'The broker’s share is their markup (or commission), the platform keeps its charge, and the supplier gets the rest.',
                        'The exact split is stored on the order when it is sold. Changing the rate later does not change it.',
                    ),
                    p(
                        'The platform charge is the standard rate unless a **commission rule** waives or changes it, for a supplier, district, category or product.',
                    ),
                    p(
                        'When collection is switched on, the shop owes Aire the commission on each cash order. See “Collecting commission on cash orders”.',
                    ),
                    p(
                        'For cash on delivery the supplier holds the cash. Those settlements stay held until that policy is approved.',
                    ),
                ],
            },
        ],
    },
    {
        id: 'find-out',
        part: 'Start here',
        title: 'I want to find out…',
        summary:
            'Questions people ask, and the analysis page that answers each one.',
        topics: [
            {
                id: 'find-sales',
                title: 'Sales questions',
                keywords:
                    'how much did we sell revenue gmv growth best selling compare trend',
                blocks: [
                    table(
                        [
                            'I want to know…',
                            'Go to (in Aire BI)',
                            'What to look at',
                        ],
                        [
                            'How is business doing?',
                            'Marketplace Overview',
                            'GMV, orders, active buyers and the executive summary.',
                        ],
                        [
                            'Are we growing?',
                            'Growth and Performance',
                            'Change against the comparison period.',
                        ],
                        [
                            'What sells the most?',
                            'Best-Selling Products',
                            'Views: most units, highest value, fastest growing.',
                        ],
                        [
                            'What is bought together?',
                            'Best-Selling Products',
                            'View “bought together”: pairs and lift.',
                        ],
                        [
                            'Which category or supplier brings the most?',
                            'Sales Comparisons',
                            'Choose what to compare in the page’s dropdown.',
                        ],
                        [
                            'When do people buy?',
                            'Peak Hours, Peak Days',
                            'The weekday-by-hour heatmap.',
                        ],
                        [
                            'Did Christmas help?',
                            'Seasonal Performance',
                            'Season against the same number of days before it.',
                        ],
                    ),
                ],
            },
            {
                id: 'find-problems',
                title: 'Problem questions',
                keywords:
                    'not buying abandon cart checkout cancel return slow delivery complaints out of stock',
                blocks: [
                    table(
                        ['I want to know…', 'Go to', 'What to look at'],
                        [
                            'What do people view but not buy?',
                            'Product Demand',
                            '“Attention but no purchase”. Check price, photos, stock.',
                        ],
                        [
                            'Where do shoppers give up?',
                            'Customer Conversion',
                            'The funnel, cart and checkout abandonment.',
                        ],
                        [
                            'Why are orders cancelled or returned?',
                            'Returns and Cancellations',
                            'Reasons as written, and suppliers with many cancellations.',
                        ],
                        [
                            'Is delivery slow?',
                            'Delivery Performance',
                            'Hours to dispatch and to deliver.',
                        ],
                        [
                            'Which shops need help?',
                            'Supplier Performance',
                            'Views “fulfilment”, “support” and “low activity”.',
                        ],
                        [
                            'What is out of stock?',
                            'Inventory and Availability',
                            'Out of stock and low stock.',
                        ],
                    ),
                ],
            },
            {
                id: 'find-opportunity',
                title: 'Opportunity and marketing questions',
                keywords:
                    'demand search not found requests new suppliers area district traffic source advertising roas cac',
                blocks: [
                    table(
                        ['I want to know…', 'Go to', 'What to look at'],
                        [
                            'What do people search for and not find?',
                            'Search Intelligence',
                            'Searches that found nothing.',
                        ],
                        [
                            'What should we recruit suppliers for?',
                            'Unmet Demand, Market Opportunities',
                            'Requests with no offer and “too few suppliers”.',
                        ],
                        [
                            'Which areas buy the most?',
                            'Regional Performance',
                            'Delivery areas by orders and value.',
                        ],
                        [
                            'Where are customers with no nearby shop?',
                            'Regional Product Demand',
                            'Onboarding opportunities.',
                        ],
                        [
                            'Where do visitors come from?',
                            'Traffic Sources',
                            'Visits, orders and value by source.',
                        ],
                        [
                            'Did an advert pay off?',
                            'Campaign Performance',
                            'Enter the spend first; then cost per customer and ROAS appear.',
                        ],
                        [
                            'What commission did we charge or waive, and who owes it?',
                            'Commission (under Money)',
                            'Group by district, category, supplier or rule.',
                        ],
                        [
                            'Do people click the banners?',
                            'Homepage Performance',
                            'Impressions, clicks, click-through rate.',
                        ],
                    ),
                ],
            },
            {
                id: 'find-method',
                title: 'How to run any analysis',
                keywords: 'steps method period compare filter export',
                open: {
                    section: 'bi',
                    record: 'marketplace-overview',
                    label: 'Open Aire BI',
                },
                blocks: [
                    steps(
                        'Open **Aire BI** in the sidebar and pick the page from the table above.',
                        'Set the **period** (start with Last 30 days) and keep “compare with previous period” on.',
                        'Add a **filter** if the question is about one category, supplier or area.',
                        'Read the figures, then the small “i” next to any you are unsure of.',
                        'Check the notes on the page. They say when data is missing or too small to trust.',
                        'Export the report if you need to share it.',
                    ),
                    tip(
                        'Change one thing at a time. If you change the period and the filters together, you cannot tell which moved the number.',
                    ),
                    h('Before you act on a number'),
                    list(
                        'Is the sample big enough? Three orders going to six is “up 100%” but means little.',
                        'Is the period finished? Recent orders may still be open.',
                        'Could something else explain it, such as a holiday or one very large order?',
                    ),
                ],
            },
        ],
    },
];
