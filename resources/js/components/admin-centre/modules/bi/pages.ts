/*
 * The analytical destinations of Aire BI, as they appear under "Aire BI" in the Super Admin sidebar.
 * Each one is an independently addressable page (?section=bi&record=<slug>) that opens a report module at a
 * default view. The modules and their views are the existing report services; a page only chooses where to start
 * and which views belong to it, so no analysis is duplicated and none is lost.
 */

export type BiPage = {
    slug: string;
    label: string;
    /** One line under the page heading. */
    description: string;
    module: string;
    /** The view the page opens at. */
    view: string;
    /** The views offered in the page's own dropdown (when more than one). */
    views?: string[];
    /** Filters shown beside the period; the rest wait behind "More filters". */
    primary?: string[];
    /** Filters the page always applies. */
    filters?: Record<string, string[]>;
};

export type BiGroup = { title: string; pages: BiPage[] };

export const BI_GROUPS: BiGroup[] = [
    {
        title: 'Executive Overview',
        pages: [
            {
                slug: 'marketplace-overview',
                label: 'Marketplace Overview',
                description:
                    'How the marketplace is doing: sales, customers, leading categories and areas, and what changed.',
                module: 'executive',
                view: 'overview',
            },
            {
                slug: 'growth-and-performance',
                label: 'Growth and Performance',
                description:
                    'How sales, orders, customers and visits are growing against the comparison period.',
                module: 'executive',
                view: 'growth',
            },
        ],
    },
    {
        title: 'Geographic Intelligence',
        pages: [
            {
                slug: 'regional-performance',
                label: 'Regional Performance',
                description:
                    'How Kampala, Mukono, Nansana and every other delivery area compare on orders, sales and growth.',
                primary: ['city', 'product', 'category'],
                module: 'geography',
                view: 'delivery',
            },
            {
                slug: 'customer-locations',
                label: 'Customer Locations',
                description:
                    'Where customers registered an address. Delivery destinations are a different thing and are kept apart.',
                module: 'geography',
                view: 'people',
                views: ['people', 'current', 'compare'],
            },
            {
                slug: 'business-distribution',
                label: 'Business Distribution',
                description:
                    'Where suppliers, brokers and shops are based, and where demand has few businesses.',
                module: 'geography',
                view: 'businesses',
            },
            {
                slug: 'regional-product-demand',
                label: 'Regional Product Demand',
                description:
                    'What customers in a chosen area buy, request and cannot find.',
                module: 'geography',
                view: 'demand',
                views: ['demand', 'signals'],
            },
        ],
    },
    {
        title: 'Sales Intelligence',
        pages: [
            {
                slug: 'sales-performance',
                label: 'Sales Performance',
                description:
                    'Orders, delivered sales, units, average order value and cancellations.',
                module: 'sales',
                view: 'overview',
            },
            {
                slug: 'sales-trends',
                label: 'Sales Trends',
                description:
                    'Sales over hours, days, weeks, months, quarters and years.',
                module: 'sales',
                view: 'trends',
            },
            {
                slug: 'order-analysis',
                label: 'Order Analysis',
                description:
                    'Order outcomes, payment methods, cancellations, returns and refunds.',
                module: 'sales',
                view: 'orders',
            },
            {
                slug: 'sales-comparisons',
                label: 'Sales Comparisons',
                description:
                    'Compare products, categories, suppliers, brokers, areas, channels and periods.',
                module: 'sales',
                view: 'category',
                views: [
                    'category',
                    'subcategory',
                    'product',
                    'supplier',
                    'broker',
                    'area',
                    'channel',
                    'payment',
                    'price',
                ],
            },
        ],
    },
    {
        title: 'Product and Category',
        pages: [
            {
                slug: 'best-selling-products',
                label: 'Best-Selling Products',
                description:
                    'Which products sell the most, by units, value and growth.',
                module: 'products',
                view: 'best_selling',
                views: [
                    'best_selling',
                    'highest_value',
                    'fastest_growing',
                    'bought_together',
                ],
            },
            {
                slug: 'product-performance',
                label: 'Product Performance',
                description:
                    'Views, wishlists, carts, conversion, returns and feedback for each product.',
                primary: ['category', 'supplier', 'product', 'availability'],
                module: 'products',
                view: 'highest_converting',
                views: [
                    'highest_converting',
                    'most_viewed',
                    'most_wishlisted',
                    'most_carted',
                    'declining',
                    'cancel_return',
                    'poor_feedback',
                ],
            },
            {
                slug: 'category-performance',
                label: 'Category Performance',
                description:
                    'Sales, demand, supply and growth by category and subcategory.',
                module: 'categories',
                view: 'categories',
                views: ['categories', 'subcategories', 'business_types'],
            },
            {
                slug: 'product-demand',
                label: 'Product Demand',
                description:
                    'Products people look at but do not buy, and products with no sales.',
                module: 'products',
                view: 'attention_no_purchase',
                views: [
                    'attention_no_purchase',
                    'low_visibility',
                    'no_sales',
                    'stockouts',
                ],
            },
            {
                slug: 'inventory-and-availability',
                label: 'Inventory and Availability',
                description:
                    'Stock levels, stockouts and where demand meets limited availability.',
                module: 'operations',
                view: 'stock',
            },
        ],
    },
    {
        title: 'Customer Intelligence',
        pages: [
            {
                slug: 'customer-growth',
                label: 'Customer Growth',
                description: 'New, active, first-time and returning customers.',
                primary: ['segment', 'customer_district', 'channel'],
                module: 'customers',
                view: 'overview',
                views: ['overview', 'segments'],
            },
            {
                slug: 'purchasing-behaviour',
                label: 'Purchasing Behaviour',
                description:
                    'How often, how recently and how much customers buy.',
                module: 'customers',
                view: 'rfm',
            },
            {
                slug: 'customer-preferences',
                label: 'Customer Preferences',
                description:
                    'What different groups of customers buy and view most.',
                module: 'customers',
                view: 'interests',
            },
            {
                slug: 'customer-retention',
                label: 'Customer Retention',
                description:
                    'Repeat purchasing, cohorts and time to a second purchase.',
                module: 'customers',
                view: 'cohorts',
            },
            {
                slug: 'customer-conversion',
                label: 'Customer Conversion',
                description:
                    'Where customers leave on the way from a visit to an order.',
                module: 'customers',
                view: 'funnel',
            },
        ],
    },
    {
        title: 'Business Intelligence',
        pages: [
            {
                slug: 'supplier-performance',
                label: 'Supplier Performance',
                description:
                    'Suppliers ranked and compared on sales, fulfilment and feedback.',
                module: 'businesses',
                view: 'top',
                views: [
                    'top',
                    'growing',
                    'active',
                    'conversion',
                    'fulfilment',
                    'support',
                    'low_activity',
                ],
                filters: { business_type: ['supplier'] },
            },
            {
                slug: 'broker-performance',
                label: 'Broker Performance',
                description:
                    'Brokers ranked and compared on orders, traffic and conversion.',
                module: 'businesses',
                view: 'top',
                views: [
                    'top',
                    'growing',
                    'active',
                    'traffic',
                    'conversion',
                    'low_activity',
                ],
                filters: { business_type: ['broker'] },
            },
            {
                slug: 'shop-performance',
                label: 'Shop Performance',
                description:
                    'Shop visits, product views, conversion and visibility.',
                module: 'businesses',
                view: 'traffic',
                views: ['traffic', 'conversion', 'low_visibility'],
                filters: { business_type: ['supplier'] },
            },
            {
                slug: 'business-growth',
                label: 'Business Growth',
                description:
                    'Applications, approvals, rejections and new businesses.',
                module: 'businesses',
                view: 'onboarding',
            },
        ],
    },
    {
        title: 'Time and Seasonal',
        pages: [
            {
                slug: 'peak-hours',
                label: 'Peak Hours',
                description:
                    'The hours when customers browse, search and buy (Uganda time).',
                module: 'time',
                view: 'patterns',
            },
            {
                slug: 'peak-days',
                label: 'Peak Days',
                description:
                    'Which days of the week and month are busiest, weekdays against weekends.',
                module: 'time',
                view: 'days',
            },
            {
                slug: 'monthly-trends',
                label: 'Monthly Trends',
                description:
                    'Monthly sales and growth, month on month and year on year.',
                module: 'time',
                view: 'trends',
            },
            {
                slug: 'seasonal-performance',
                label: 'Seasonal Performance',
                description:
                    'How Christmas, Easter, school reopening and promotions compare.',
                module: 'time',
                view: 'seasons',
                views: ['seasons', 'campaigns'],
            },
        ],
    },
    {
        title: 'Marketing Intelligence',
        pages: [
            {
                slug: 'traffic-sources',
                label: 'Traffic Sources',
                description:
                    'Where visits come from, and which supplier and broker links bring them.',
                module: 'marketing',
                view: 'sources',
                views: ['sources', 'traders'],
            },
            {
                slug: 'customer-acquisition',
                label: 'Customer Acquisition',
                description:
                    'Which sources bring new customers and first purchases.',
                module: 'marketing',
                view: 'acquisition',
            },
            {
                slug: 'campaign-performance',
                label: 'Campaign Performance',
                description:
                    'Campaign impressions, clicks, attributed orders and spend.',
                module: 'marketing',
                view: 'campaigns',
            },
            {
                slug: 'homepage-performance',
                label: 'Homepage Performance',
                description:
                    'Banner and placement impressions, clicks and what followed.',
                module: 'marketing',
                view: 'homepage',
                views: ['homepage', 'rules'],
            },
        ],
    },
    {
        title: 'Market Demand',
        pages: [
            {
                slug: 'search-intelligence',
                label: 'Search Intelligence',
                description:
                    'What people search for, and how often nothing is found.',
                module: 'demand',
                view: 'searches',
            },
            {
                slug: 'unmet-demand',
                label: 'Unmet Demand',
                description: 'Signals of demand that Aire is not yet meeting.',
                module: 'demand',
                view: 'opportunities',
            },
            {
                slug: 'product-requests',
                label: 'Product Requests',
                description:
                    'What customers ask for in Request a Product, and what happens next.',
                module: 'demand',
                view: 'requests',
            },
            {
                slug: 'market-opportunities',
                label: 'Market Opportunities',
                description:
                    'Where category demand and supply are out of balance.',
                module: 'categories',
                view: 'opportunities',
            },
        ],
    },
    {
        title: 'Financial Intelligence',
        pages: [
            {
                slug: 'financial-overview',
                label: 'Financial Overview',
                description:
                    'Merchandise value, cash, recognised revenue and held settlements.',
                primary: [
                    'payment_method',
                    'order_status',
                    'supplier',
                    'broker',
                    'category',
                ],
                module: 'financial',
                view: 'summary',
            },
            {
                slug: 'revenue-performance',
                label: 'Revenue Performance',
                description:
                    'Recognised revenue and recorded platform charges over time and by group.',
                module: 'financial',
                view: 'revenue',
                views: [
                    'revenue',
                    'category',
                    'area',
                    'supplier',
                    'broker',
                    'campaign',
                    'product',
                ],
            },
            {
                slug: 'payment-analysis',
                label: 'Payment Analysis',
                description:
                    'Payment methods, cash on delivery, verified online payments and refunds.',
                module: 'financial',
                view: 'payment',
                views: ['payment', 'status'],
            },
            {
                slug: 'earnings-and-settlements',
                label: 'Earnings and Settlements',
                description:
                    'Supplier and broker earnings, held and released settlements, and payouts.',
                module: 'financial',
                view: 'earnings',
            },
        ],
    },
    {
        title: 'Platform and Operations',
        pages: [
            {
                slug: 'platform-usage',
                label: 'Platform Usage',
                description:
                    'Visits, sessions, visitors and devices over time.',
                module: 'usage',
                view: 'platform',
            },
            {
                slug: 'feature-performance',
                label: 'Feature Performance',
                description:
                    'Which marketplace features are opened and completed.',
                module: 'usage',
                view: 'customers',
                views: ['customers', 'traders'],
            },
            {
                slug: 'delivery-performance',
                label: 'Delivery Performance',
                description:
                    'Dispatch and delivery times, and supplier fulfilment.',
                module: 'operations',
                view: 'fulfilment',
                views: ['fulfilment', 'approvals'],
            },
            {
                slug: 'returns-and-cancellations',
                label: 'Returns and Cancellations',
                description:
                    'Cancellations, returns, refunds and disputes, and what they affect.',
                module: 'operations',
                view: 'problems',
            },
        ],
    },
    {
        title: 'Insights and Reports',
        pages: [
            {
                slug: 'strategic-insights',
                label: 'Strategic Insights',
                description:
                    'Supported observations from every section, with the figures behind them.',
                module: 'insights',
                view: 'new',
                views: ['new', 'acknowledged', 'dismissed', 'rules'],
            },
            {
                slug: 'reports-and-exports',
                label: 'Reports and Exports',
                description: 'Build, download and review exports.',
                module: 'reports',
                view: 'templates',
                views: ['templates', 'files'],
            },
            {
                slug: 'analytics-settings',
                label: 'Analytics Settings',
                description:
                    'What is collected, how long it is kept, and how figures are judged.',
                module: 'health',
                view: 'settings',
                views: ['settings'],
            },
            {
                slug: 'data-health',
                label: 'Data Health',
                description:
                    'Whether collection and processing are working, and what is covered.',
                module: 'health',
                view: 'health',
                views: ['health', 'metrics', 'history'],
            },
        ],
    },
];

export const BI_PAGES: BiPage[] = BI_GROUPS.flatMap((g) => g.pages);

export const DEFAULT_PAGE = BI_PAGES[0];

export const biPage = (slug: string | null | undefined): BiPage | undefined =>
    BI_PAGES.find((p) => p.slug === slug);

export const groupOfPage = (slug: string | null | undefined) =>
    BI_GROUPS.find((g) => g.pages.some((p) => p.slug === slug));

/** The page that shows a given report module (and view), for links between pages and older addresses. */
export function pageFor(module: string, view?: string): BiPage {
    return (
        BI_PAGES.find(
            (p) =>
                p.module === module &&
                view !== undefined &&
                (p.view === view || p.views?.includes(view)),
        ) ??
        BI_PAGES.find((p) => p.module === module) ??
        DEFAULT_PAGE
    );
}
