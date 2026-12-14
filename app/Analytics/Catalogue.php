<?php

namespace App\Analytics;

/**
 * The only events Aire BI accepts, and the only attributes each may carry,
 * plus the definition of every metric the reports show.
 *
 * Nothing outside this list is stored: a client cannot invent an event or
 * attach arbitrary data to one.
 */
final class Catalogue
{
    public const SCHEMA_VERSION = 1;

    /**
     * Event groups. Behavioural groups can be switched off one by one in the settings; the order and account
     * groups come from authoritative records (orders, sign-ups) and cannot be switched off here.
     *
     * @var array<string, array{label: string, help: string, toggle: bool}>
     */
    public const GROUPS = [
        'traffic' => ['label' => 'Page visits', 'help' => 'Which pages are viewed, and where visitors came from.', 'toggle' => true],
        'catalogue' => ['label' => 'Products and shops', 'help' => 'Product and shop views, product impressions and clicks.', 'toggle' => true],
        'homepage' => ['label' => 'Homepage', 'help' => 'Banner and campaign views and clicks.', 'toggle' => true],
        'search' => ['label' => 'Searches', 'help' => 'What visitors search for, and whether anything was found.', 'toggle' => true],
        'shopping' => ['label' => 'Wishlist, cart and checkout', 'help' => 'Wishlist and cart actions, and checkouts started.', 'toggle' => true],
        'usage' => ['label' => 'Feature usage', 'help' => 'Which platform features are opened.', 'toggle' => true],
        'requests' => ['label' => 'Product requests', 'help' => 'That a product request was posted (never its private details).', 'toggle' => true],
        'orders' => ['label' => 'Orders', 'help' => 'Order events, written from the order records. Always on.', 'toggle' => false],
        'accounts' => ['label' => 'Sign-ups', 'help' => 'New customer accounts. Always on.', 'toggle' => false],
    ];

    /**
     * name => group, label, source (client|server), attributes a client may send.
     *
     * @var array<string, array{group: string, label: string, source: string, attrs: list<string>}>
     */
    public const EVENTS = [
        'page_view' => ['group' => 'traffic', 'label' => 'Page viewed', 'source' => 'client', 'attrs' => ['feature']],
        'product_impression' => ['group' => 'catalogue', 'label' => 'Product shown on screen', 'source' => 'client', 'attrs' => ['product_id', 'listing_id', 'placement']],
        'product_click' => ['group' => 'catalogue', 'label' => 'Product card opened', 'source' => 'client', 'attrs' => ['product_id', 'listing_id', 'placement']],
        'banner_impression' => ['group' => 'homepage', 'label' => 'Banner shown on screen', 'source' => 'client', 'attrs' => ['banner_id', 'placement']],
        'banner_click' => ['group' => 'homepage', 'label' => 'Banner opened', 'source' => 'client', 'attrs' => ['banner_id', 'placement']],
        'campaign_view' => ['group' => 'homepage', 'label' => 'Campaign card shown or opened', 'source' => 'client', 'attrs' => ['campaign_id', 'placement']],
        'feature_used' => ['group' => 'usage', 'label' => 'Platform feature opened', 'source' => 'client', 'attrs' => ['feature']],
        'product_view' => ['group' => 'catalogue', 'label' => 'Product page viewed', 'source' => 'server', 'attrs' => []],
        'shop_view' => ['group' => 'catalogue', 'label' => 'Shop page viewed', 'source' => 'server', 'attrs' => []],
        'search' => ['group' => 'search', 'label' => 'Search made', 'source' => 'server', 'attrs' => []],
        'wishlist_add' => ['group' => 'shopping', 'label' => 'Added to wishlist', 'source' => 'server', 'attrs' => []],
        'wishlist_remove' => ['group' => 'shopping', 'label' => 'Removed from wishlist', 'source' => 'server', 'attrs' => []],
        'cart_add' => ['group' => 'shopping', 'label' => 'Added to cart', 'source' => 'server', 'attrs' => []],
        'cart_remove' => ['group' => 'shopping', 'label' => 'Removed from cart', 'source' => 'server', 'attrs' => []],
        'checkout_started' => ['group' => 'shopping', 'label' => 'Checkout started', 'source' => 'server', 'attrs' => []],
        'order_placed' => ['group' => 'orders', 'label' => 'Order placed', 'source' => 'server', 'attrs' => []],
        'order_paid' => ['group' => 'orders', 'label' => 'Payment confirmed', 'source' => 'server', 'attrs' => []],
        'order_delivered' => ['group' => 'orders', 'label' => 'Order delivered', 'source' => 'server', 'attrs' => []],
        'order_cancelled' => ['group' => 'orders', 'label' => 'Order cancelled', 'source' => 'server', 'attrs' => []],
        'registration' => ['group' => 'accounts', 'label' => 'Account created', 'source' => 'server', 'attrs' => []],
        'request_created' => ['group' => 'requests', 'label' => 'Product request posted', 'source' => 'server', 'attrs' => []],
    ];

    /** Platform features that may be recorded, with the path that opens each. */
    public const FEATURES = [
        'home' => 'Marketplace home',
        'catalogue' => 'Browsing products',
        'category' => 'Category navigation',
        'product_page' => 'Product pages',
        'shop_page' => 'Shop pages',
        'search' => 'Search',
        'wishlist' => 'Wishlist',
        'cart' => 'Shopping cart',
        'checkout' => 'Checkout',
        'orders' => 'Order history',
        'request_a_product' => 'Request a Product',
        'messages' => 'Messages',
        'notifications' => 'Notifications',
        'supplier_centre' => 'Supplier Centre',
        'broker_centre' => 'Broker Centre',
        'broker_shop' => 'Broker storefronts',
    ];

    public const PLACEMENTS = ['home', 'search', 'category', 'product', 'shop', 'cart', 'wishlist', 'request', 'carousel', 'promo_left', 'promo_right', 'campaigns', 'featured', 'other'];

    /**
     * Metric definitions. Every report links its figures to one of these.
     *
     * @var array<string, array<string, string>>
     */
    public const METRICS = [
        'orders_placed' => [
            'name' => 'Orders placed',
            'meaning' => 'Order lines created in the period, whatever their state later. One order is one product line; a cart paid together makes several orders.',
            'calculation' => 'count(orders) by order date',
            'source' => 'orders',
            'included' => 'All statuses',
            'excluded' => 'None',
            'time_basis' => 'Order date, Africa/Kampala',
            'limits' => 'A placed order is not a sale: see Confirmed orders and Delivered orders.',
        ],
        'orders_confirmed' => [
            'name' => 'Confirmed orders',
            'meaning' => 'Orders that are committed: paid online, or accepted as cash on delivery, and not cancelled.',
            'calculation' => 'count(orders) where status is processing, shipped, delivered, disputed or needs attention',
            'source' => 'orders',
            'included' => 'processing, shipped, delivered, disputed, needs_attention',
            'excluded' => 'pending_payment, cancelled',
            'time_basis' => 'Order date',
            'limits' => 'Uses the status the order has now, not the status it had on the day.',
        ],
        'orders_delivered' => [
            'name' => 'Delivered orders',
            'meaning' => 'Orders whose goods reached the customer.',
            'calculation' => 'count(orders) where status is delivered',
            'source' => 'orders',
            'included' => 'delivered',
            'excluded' => 'every other status',
            'time_basis' => 'Order date of the delivered orders',
            'limits' => 'Delivery date is only used for timing reports (order_events).',
        ],
        'units' => [
            'name' => 'Units',
            'meaning' => 'Quantity of products on the orders in question, not the number of orders.',
            'calculation' => 'sum(orders.quantity)',
            'source' => 'orders',
            'included' => 'the same statuses as the figure it sits beside',
            'excluded' => 'cancelled orders from sales figures',
            'time_basis' => 'Order date',
            'limits' => 'Returned units are not subtracted unless stated: return records hold their own quantity.',
        ],
        'gmv' => [
            'name' => 'Gross merchandise value (GMV)',
            'meaning' => 'What customers committed to pay for goods on confirmed orders, as recorded on each order at checkout.',
            'calculation' => 'sum(orders.gross_amount) over Confirmed orders',
            'source' => 'orders (price snapshot)',
            'included' => 'processing, shipped, delivered, disputed, needs_attention',
            'excluded' => 'pending_payment, cancelled',
            'time_basis' => 'Order date',
            'limits' => 'Never recalculated from current prices. Not Aire revenue.',
        ],
        'ordered_value' => [
            'name' => 'Ordered value',
            'meaning' => 'Value of every order placed, including unpaid and cancelled ones.',
            'calculation' => 'sum(orders.gross_amount) over all orders',
            'source' => 'orders',
            'included' => 'All statuses',
            'excluded' => 'None',
            'time_basis' => 'Order date',
            'limits' => 'Overstates real sales; use GMV or delivered value for performance.',
        ],
        'delivered_value' => [
            'name' => 'Delivered merchandise value',
            'meaning' => 'Value of orders that were delivered.',
            'calculation' => 'sum(orders.gross_amount) over Delivered orders',
            'source' => 'orders',
            'included' => 'delivered',
            'excluded' => 'all other statuses',
            'time_basis' => 'Order date',
            'limits' => 'Refunds are reported separately and not netted here.',
        ],
        'aov' => [
            'name' => 'Average order value',
            'meaning' => 'Typical value of one confirmed order.',
            'calculation' => 'GMV ÷ confirmed orders',
            'source' => 'orders',
            'included' => 'Confirmed orders',
            'excluded' => 'pending_payment, cancelled',
            'time_basis' => 'Order date',
            'limits' => 'An order is one product line, so this is per product line. Basket value is shown separately.',
        ],
        'cash_collected' => [
            'name' => 'Cash collected',
            'meaning' => 'Cash on delivery that a supplier has confirmed collecting, and online payments verified as successful.',
            'calculation' => 'sum(gross_amount) where payment_status is successful, split by payment method',
            'source' => 'orders',
            'included' => 'payment_status = successful',
            'excluded' => 'pending, failed',
            'time_basis' => 'Order date',
            'limits' => 'Cash collected by a supplier is not money held by Aire.',
        ],
        'platform_revenue' => [
            'name' => 'Recognised platform revenue',
            'meaning' => 'Platform charges Aire holds under the current finance rules.',
            'calculation' => 'sum of platform ledger entries, with cash-on-delivery entries excluded until their policy is approved',
            'source' => 'ledger_entries',
            'included' => 'platform account entries counted by LedgerService::heldByAire',
            'excluded' => 'cash-on-delivery entries while that policy is pending',
            'time_basis' => 'Ledger entry date',
            'limits' => 'Follows the Finance Overview exactly; Aire BI adds no financial rule.',
        ],
        'conversion_rate' => [
            'name' => 'Conversion rate',
            'meaning' => 'Share of sessions that placed an order.',
            'calculation' => 'sessions with an order_placed event ÷ sessions',
            'source' => 'analytics_sessions, analytics_events',
            'included' => 'Sessions of customers and anonymous visitors, staff excluded',
            'excluded' => 'internal and automated traffic',
            'time_basis' => 'Session start',
            'limits' => 'Only available from the date tracking began. Not a share of people.',
        ],
        'cart_abandonment' => [
            'name' => 'Cart abandonment',
            'meaning' => 'Sessions that added to the cart but never started checkout.',
            'calculation' => '1 − (sessions that started checkout ÷ sessions with a cart add)',
            'source' => 'analytics_events',
            'included' => 'Sessions with cart_add',
            'excluded' => 'internal traffic',
            'time_basis' => 'Session start, within the conversion window',
            'limits' => 'A customer may return in a later session; that session is counted on its own.',
        ],
        'checkout_abandonment' => [
            'name' => 'Checkout abandonment',
            'meaning' => 'Sessions that started checkout but placed no order.',
            'calculation' => '1 − (sessions with an order ÷ sessions that started checkout)',
            'source' => 'analytics_events',
            'included' => 'Sessions with checkout_started',
            'excluded' => 'internal traffic',
            'time_basis' => 'Session start',
            'limits' => 'Same as cart abandonment.',
        ],
        'cancellation_rate' => [
            'name' => 'Cancellation rate',
            'meaning' => 'Share of placed orders that were cancelled.',
            'calculation' => 'cancelled orders ÷ orders placed',
            'source' => 'orders',
            'included' => 'All statuses in the denominator',
            'excluded' => 'None',
            'time_basis' => 'Order date',
            'limits' => 'Recent orders may still be open, so recent periods can look better than they are.',
        ],
        'return_rate' => [
            'name' => 'Return rate',
            'meaning' => 'Share of delivered orders that have a return request that was approved or completed.',
            'calculation' => 'delivered orders with an approved or completed return ÷ delivered orders',
            'source' => 'return_requests, orders',
            'included' => 'Return status approved or completed',
            'excluded' => 'requested, rejected',
            'time_basis' => 'Order date',
            'limits' => 'Returns arrive after delivery, so the newest periods are incomplete.',
        ],
        'repeat_rate' => [
            'name' => 'Repeat purchase rate',
            'meaning' => 'Share of customers who bought more than once.',
            'calculation' => 'customers with 2 or more purchase occasions ÷ customers with at least one',
            'source' => 'orders',
            'included' => 'Confirmed orders; one purchase occasion is one payment group or one order',
            'excluded' => 'pending_payment, cancelled',
            'time_basis' => 'Customers who bought in the period; history is read in full',
            'limits' => 'A customer new to the period cannot yet be a repeat buyer.',
        ],
        'retention' => [
            'name' => 'Customer retention',
            'meaning' => 'Of the customers who bought in the previous equal period, the share who bought again in this one.',
            'calculation' => 'buyers in both periods ÷ buyers in the earlier period',
            'source' => 'orders',
            'included' => 'Confirmed orders',
            'excluded' => 'pending_payment, cancelled',
            'time_basis' => 'Order date',
            'limits' => 'Needs a full earlier period of history.',
        ],
        'unique_visitors' => [
            'name' => 'Unique visitors',
            'meaning' => 'Distinct browsers recorded in the period. A browser is not a person.',
            'calculation' => 'count(distinct visitor_id) over the whole period',
            'source' => 'analytics_events',
            'included' => 'Public traffic',
            'excluded' => 'staff, bots, internal traffic',
            'time_basis' => 'Event time',
            'limits' => 'Daily counts are never added together to make a longer period; a period is counted once from the raw events while they are kept.',
        ],
        'ctr' => [
            'name' => 'Click-through rate',
            'meaning' => 'Share of banner or card appearances that were opened.',
            'calculation' => 'clicks ÷ impressions',
            'source' => 'analytics_events',
            'included' => 'banner_impression, banner_click, product_impression, product_click',
            'excluded' => 'internal traffic',
            'time_basis' => 'Event time',
            'limits' => 'An impression is counted once per visitor session when the item is on screen, not each server response.',
        ],
        'search_success' => [
            'name' => 'Search success rate',
            'meaning' => 'Share of searches that returned at least one result.',
            'calculation' => 'searches with results ÷ searches',
            'source' => 'analytics_events',
            'included' => 'search events',
            'excluded' => 'internal traffic',
            'time_basis' => 'Event time',
            'limits' => 'A result is not the same as a useful result; see search-to-view conversion.',
        ],
        'request_fulfilment' => [
            'name' => 'Request fulfilment rate',
            'meaning' => 'Share of product requests that ended in a placed order.',
            'calculation' => 'requests with an order placed or completed ÷ requests posted',
            'source' => 'sourcing_requests',
            'included' => 'order_placed, completed',
            'excluded' => 'none',
            'time_basis' => 'Request date',
            'limits' => 'Open requests are still counted in the denominator.',
        ],
        'cac' => [
            'name' => 'Customer acquisition cost',
            'meaning' => 'Recorded marketing spend per new customer from the same source.',
            'calculation' => 'spend ÷ new customers whose first touch was that source',
            'source' => 'analytics_marketing_spend, analytics_attributions',
            'included' => 'Sources that have recorded spend',
            'excluded' => 'Sources without spend (shown as unavailable)',
            'time_basis' => 'Spend date and first order date',
            'limits' => 'Only as complete as the spend that staff record.',
        ],
        'roas' => [
            'name' => 'Return on advertising spend',
            'meaning' => 'Merchandise value generated per shilling spent. It is revenue, not profit.',
            'calculation' => 'GMV from last-touch orders of the source ÷ spend on that source',
            'source' => 'analytics_marketing_spend, analytics_attributions, orders',
            'included' => 'Confirmed orders',
            'excluded' => 'Sources without spend',
            'time_basis' => 'Order date',
            'limits' => 'Not profit and not overall return on investment.',
        ],
    ];
}
