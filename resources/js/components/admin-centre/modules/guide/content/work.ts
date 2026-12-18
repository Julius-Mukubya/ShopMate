import {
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

export const workChapters: Chapter[] = [
    {
        id: 'home',
        part: 'Running the marketplace',
        title: 'Home and daily work',
        summary: 'Overview, Activity Centre and Tasks and approvals.',
        topics: [
            page(
                'overview',
                'Overview',
                'Overview',
                [
                    p(
                        'The first page after signing in: what is happening right now. It updates by itself within a few seconds of a change, so you don’t need to refresh.',
                    ),
                    table(
                        ['Part', 'What it shows'],
                        [
                            'Today',
                            'Orders, sales, new users and commission, each beside yesterday.',
                        ],
                        [
                            'Needs attention',
                            'Only queues with something in them. Click one to work on it.',
                        ],
                        ['Recent orders, New users', 'The newest five.'],
                        [
                            'Latest activity',
                            'One timeline of orders, accounts, applications, products and tickets.',
                        ],
                        [
                            'Money movement',
                            'Payments, refunds, payouts and commission received.',
                        ],
                        [
                            'Support and reports',
                            'Latest tickets, disputes and reported issues.',
                        ],
                        ['New sellers and products', 'Waiting for review.'],
                        [
                            'Staff actions',
                            'Who on your team changed what (superadmin only).',
                        ],
                        [
                            'Last 7 days',
                            'Sales by day, top products and top shops.',
                        ],
                    ),
                    tip(
                        'Cards with nothing to show are hidden. The green “System live” sign means the page is connected; it turns red if the connection drops. Every line opens its full record, and staff see only the panels their role allows.',
                    ),
                    p(
                        'Other Admin Centre pages and open records also update by themselves. Aire BI does not: its figures are summarised every hour. Updates pause while the tab is hidden.',
                    ),
                ],
                'dashboard home today summary live real time recent',
            ),
            page(
                'activity',
                'Activity Centre',
                'Activity Centre',
                [
                    p(
                        'A live history of every change to every order: payments, preparation, delivery, cancellations and disputes. Each line says when, which order, what happened, its state now, and who did it.',
                    ),
                    table(
                        ['Figure', 'Meaning'],
                        ['Changes today', 'Order events recorded today.'],
                        [
                            'Payments confirmed today',
                            'Online payments the provider confirmed.',
                        ],
                        [
                            'Stock shortfalls in 7 days',
                            'Orders paid when there was no stock left. Each needs a restock or a refund.',
                        ],
                    ),
                    example(
                        'Following a complaint',
                        'A customer says an order never arrived. Search the order number here, and you can see whether and when it was marked shipped or delivered, and by whom.',
                    ),
                ],
                'history events log who changed',
            ),
            page(
                'approvals',
                'Tasks and approvals',
                'Tasks and approvals',
                [
                    p(
                        'One list of everything waiting for a decision. Each line has a count; open it to do the work on its own page.',
                    ),
                    table(
                        ['Queue', 'Who decides'],
                        ['Supplier and broker applications', 'Operations'],
                        [
                            'Products and campaigns waiting for review',
                            'Operations',
                        ],
                        ['Open reports', 'Operations, Support'],
                        [
                            'Open disputes and returns',
                            'Support (suppliers answer returns)',
                        ],
                        ['Open support tickets', 'Support'],
                        ['Refunds to decide or record', 'Finance'],
                        ['Settlements held and payout requests', 'Finance'],
                        [
                            'Commission waivers and rate rules',
                            'Superadmin only, on the Commission Rules page',
                        ],
                    ),
                    tip(
                        'A held settlement is normal for a new order: it waits for delivery and the release period.',
                    ),
                ],
                'queue pending waiting approve',
            ),
        ],
    },
    {
        id: 'orders',
        part: 'Running the marketplace',
        title: 'Orders, deliveries and disputes',
        summary: 'From payment to delivery, and what to do when it goes wrong.',
        topics: [
            page(
                'orders',
                'Orders',
                'Orders',
                [
                    p(
                        'Every order from payment to settlement: product, customer, shop, total, payment, status and date. Tiles count paid value and how many are awaiting payment, being prepared, shipped, delivered, cancelled or needing attention.',
                    ),
                    table(
                        ['Action on an order', 'When to use it'],
                        [
                            'Record cash collected',
                            'A cash-on-delivery order was delivered and the money was received.',
                        ],
                        [
                            'Cancel cash on delivery order',
                            'The order will not be fulfilled.',
                        ],
                        [
                            'Confirm returned parcel',
                            'A cancelled parcel came back to the shop.',
                        ],
                        [
                            'Request a refund',
                            'Money should go back to the customer.',
                        ],
                    ),
                    p(
                        'Which buttons you see depends on the order’s state and your role. The record also shows the delivery destination the buyer confirmed.',
                    ),
                    example(
                        'Paid but no stock',
                        'An order shows “needs attention”. Ask the supplier to restock and then ship it, or request a refund and tell the customer.',
                    ),
                ],
                'order number status refund cancel cash cod',
            ),
            page(
                'deliveries',
                'Deliveries',
                'Deliveries',
                [
                    p(
                        'Deliveries are arranged by suppliers. One starts when a supplier dispatches a paid order. You see the order, shop, city, carrier, status and last update.',
                    ),
                    list(
                        '**On the way**: dispatched, not yet delivered.',
                        '**Failed**: the delivery did not complete. Contact the shop.',
                        '**Delivered in 30 days**: recent completed deliveries.',
                    ),
                    p(
                        'This page is for watching. To act on the order, use “Open the order”.',
                    ),
                ],
                'shipping courier carrier dispatch tracking',
            ),
            page(
                'requests',
                'Buyer Requests',
                'Buyer Requests (Request a Product)',
                [
                    p(
                        'A customer describes something they want; matching shops and brokers send offers; the customer picks one and it becomes an order.',
                    ),
                    flow(
                        'A request',
                        'Customer posts it with photos',
                        'Matching traders are told',
                        'They send private offers',
                        'Customer chooses one (held 48 hours)',
                        'Order placed and delivered',
                    ),
                    p(
                        'You can see each request’s status, offer count and reports. Offers are private; open them only when you have a reason, as the page records that access. **Take down** removes spam or abuse and tells the people involved.',
                    ),
                    tip(
                        'Requests that expire without offers are a clear sign of products Aire is missing. See Unmet Demand.',
                    ),
                ],
                'sourcing request offers wanted',
            ),
            page(
                'disputes',
                'Returns and Disputes',
                'Returns and Disputes',
                [
                    p(
                        'A **return** is asked for after delivery and answered by the supplier. A **dispute** is opened by the buyer of a paid order and decided by support.',
                    ),
                    flow(
                        'A dispute',
                        'Buyer opens it',
                        'Support takes it',
                        'Statements and evidence added',
                        'Support resolves it',
                        'Refund goes to Finance if chosen',
                    ),
                    table(
                        ['Resolution', 'What happens'],
                        [
                            'Refund the customer',
                            'A refund request for the full amount goes to finance.',
                        ],
                        [
                            'Partial refund',
                            'You give the amount; finance handles it.',
                        ],
                        ['No action', 'The order stands.'],
                        ['Replacement', 'The supplier sends a replacement.'],
                    ),
                    warn(
                        'Resolving a dispute does not move money. Finance still has to approve and record the refund.',
                    ),
                    h('Doing it'),
                    steps(
                        'Open the dispute and choose **Take this dispute**.',
                        'Read the reason and both sides; **Add a statement** if needed.',
                        'Choose **Resolve**, pick the outcome and write why. Buyer, supplier and broker are told.',
                    ),
                ],
                'return refund complaint damaged not received',
            ),
        ],
    },
    {
        id: 'people',
        part: 'Running the marketplace',
        title: 'People and shops',
        summary: 'Accounts, suppliers, brokers, shops and verification.',
        topics: [
            page(
                'users',
                'Users',
                'Users',
                [
                    p(
                        'Every account, whatever it does. Search by name, email or phone; filter by role and status.',
                    ),
                    table(
                        ['Action', 'Effect'],
                        [
                            'Suspend / Lift suspension',
                            'Blocks or restores sign-in; a suspended seller’s products are hidden.',
                        ],
                        [
                            'Turn selling off / Restore selling',
                            'Hides or restores a supplier’s shop.',
                        ],
                        [
                            'Turn broker access off',
                            'Stops the account acting as a broker.',
                        ],
                        ['Change staff role', 'Superadmin only.'],
                        [
                            'Close account',
                            'Anonymises it; trade history is kept.',
                        ],
                        [
                            'Delete account',
                            'Only for an account with no history.',
                        ],
                    ),
                    warn(
                        'You cannot change your own access or another superadmin’s.',
                    ),
                ],
                'accounts customer block suspend delete close',
            ),
            page(
                'verification',
                'Verification',
                'Verification (new suppliers and brokers)',
                [
                    p(
                        'Applications to sell or to be a broker, with their papers and decisions.',
                    ),
                    flow(
                        'An application',
                        'Draft by applicant',
                        'Submitted',
                        'Operations checks papers',
                        'Approved, rejected or changes asked',
                        'Applicant is told',
                    ),
                    steps(
                        'Open the application and read the details.',
                        'Open each paper and choose **Record a paper check**.',
                        'Choose **Approve**, **Ask for changes** (say exactly what) or **Do not approve** (say why).',
                    ),
                    example(
                        'A good “ask for changes” reason',
                        '“The ID photo is cut off at the bottom. Please upload a photo showing the whole card.”',
                    ),
                ],
                'kyc documents onboarding apply approve seller',
            ),
            page(
                'suppliers',
                'Suppliers',
                'Suppliers',
                [
                    p(
                        'Businesses that own products and stock. They join through an approved application, and they deliver every order, including those sold by brokers.',
                    ),
                ],
                'seller business vendor',
            ),
            page(
                'brokers',
                'Brokers',
                'Brokers',
                [
                    p(
                        'Brokers resell approved suppliers’ products at their own price. A broker needs the supplier’s approval (a partnership) before listing that supplier’s products.',
                    ),
                    flow(
                        'Becoming a seller of a product',
                        'Broker application approved',
                        'Broker asks a supplier for partnership',
                        'Supplier approves',
                        'Broker lists the product',
                        'Customer buys from the broker’s shop',
                        'Supplier delivers',
                    ),
                ],
                'reseller partnership middleman',
            ),
            page(
                'broker-listings',
                'Broker Listings',
                'Broker Listings',
                [
                    p(
                        'Which brokers sell which product, on what terms, and which products have reached their broker limit.',
                    ),
                    table(
                        ['Term', 'Meaning'],
                        [
                            'Markup',
                            'The broker adds to the supplier’s price and keeps the difference.',
                        ],
                        [
                            'Commission',
                            'The broker sells at the set price and earns a share.',
                        ],
                        ['Limit', 'How many brokers may sell one product.'],
                    ),
                    example(
                        'Markup',
                        'Supplier price UGX 40,000, broker adds 20%. The customer pays UGX 48,000 and the broker’s share is UGX 8,000, subject to the highest markup set in Fees and Commissions.',
                    ),
                ],
                'commission markup limit full',
            ),
            page(
                'shops',
                'Shops',
                'Shops',
                [
                    p(
                        'Every storefront with its owner, location, product count, badge and status.',
                    ),
                    list(
                        '**Pause shop** hides it and its products; history stays. **Reopen** brings it back.',
                        '**Give / Remove verified badge** controls the tick shoppers see next to the shop name.',
                    ),
                ],
                'storefront verified badge pause',
            ),
        ],
    },
    {
        id: 'catalogue',
        part: 'Running the marketplace',
        title: 'Products, categories and stock',
        summary: 'What can be sold and how it is organised.',
        topics: [
            page(
                'products',
                'Products',
                'Products and moderation',
                [
                    p(
                        'Every product, its owner and its review state. Only **approved** products appear to shoppers or can be listed by brokers.',
                    ),
                    flow(
                        'A new product',
                        'Supplier submits it',
                        'Pending review',
                        'Operations approves or rejects',
                        'On sale',
                    ),
                    steps(
                        'Filter by “waiting for review” and open a product.',
                        'Check the photos are real and clear, the name and category fit, and the price makes sense.',
                        'Choose **Approve**, or **Reject** with a reason the supplier can act on.',
                    ),
                ],
                'approve reject listing review catalogue',
            ),
            page(
                'categories',
                'Categories and Attributes',
                'Categories and attributes',
                [
                    p(
                        'The catalogue tree and the details each category asks suppliers for. Changes show on the marketplace at once.',
                    ),
                    list(
                        '**New category** and **Add subcategory** grow the tree.',
                        '**Rename**, **Turn off** and **Turn on** control what shoppers see.',
                        '**Ask for a detail** adds a question (for example “Screen size”) to products in that category.',
                    ),
                    warn(
                        'Turning a category off affects how shoppers find its products. Check how many products it holds first.',
                    ),
                ],
                'tree attribute detail subcategory',
            ),
            page(
                'inventory',
                'Inventory Oversight',
                'Inventory',
                [
                    p(
                        'Stock across all suppliers, counted once, with every movement: when, why, the change, the balance after and who made it.',
                    ),
                    table(
                        ['Figure', 'Meaning'],
                        ['In stock', 'Units the supplier has.'],
                        [
                            'Held for unpaid orders',
                            'Reserved while a payment is pending.',
                        ],
                        ['Out of stock', 'Tracked products at zero.'],
                    ),
                    example(
                        'Reading the balance',
                        'In stock 10, held 3: only 7 can be sold to someone new right now.',
                    ),
                ],
                'stock quantity movement out of stock',
            ),
        ],
    },
];
