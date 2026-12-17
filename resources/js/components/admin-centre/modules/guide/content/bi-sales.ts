import { chart, example, table } from '../types';
import type { Chapter } from '../types';
import { analysis } from './analysis';

export const biSalesChapters: Chapter[] = [
    {
        id: 'bi-executive',
        part: 'Analysis with Aire BI',
        title: 'Executive overview and sales',
        summary: 'Headline health, growth, sales, orders and comparisons.',
        topics: [
            analysis('marketplace-overview', 'Marketplace Overview', {
                question: 'How is the marketplace doing right now?',
                shows: [
                    [
                        'Active buyers / New / Returning',
                        'Who bought in the period, who is new, who had bought before.',
                    ],
                    [
                        'Active suppliers and brokers',
                        'Those with a confirmed order.',
                    ],
                    [
                        'Orders placed, delivered, units, GMV',
                        'Demand and completed sales.',
                    ],
                    [
                        'Cash collected, Platform revenue',
                        'Money confirmed, and Aire’s own charges.',
                    ],
                    [
                        'Conversion, Retention, Cancellation, Return',
                        'Quality of the business.',
                    ],
                    [
                        'Needs attention now',
                        'Counts as of this moment, whatever the period.',
                    ],
                    [
                        'Executive summary',
                        'Sentences naming what moved meaningfully.',
                    ],
                ],
                read: 'Start with the summary, then GMV and active buyers. If GMV rose but buyers did not, a few bigger orders did it.',
                extra: [
                    example(
                        'Reading it together (made-up)',
                        'GMV +30%, orders +5%, buyers −2%. Larger baskets or higher prices, not more customers. Look at Sales Performance next.',
                    ),
                ],
                keywords: 'kpi headline dashboard health',
            }),
            analysis('growth-and-performance', 'Growth and Performance', {
                question: 'Are we growing, and where?',
                shows: [
                    [
                        'Headline figures against the comparison',
                        'Sales, orders, customers and visits.',
                    ],
                    [
                        'Fastest-growing categories',
                        'Change in GMV by category.',
                    ],
                    [
                        'Leading categories and delivery areas',
                        'Where the value is.',
                    ],
                ],
                read: 'Choose a comparison period first; without it there is no change to show.',
                extra: [
                    chart(
                        'Example: change in category value (UGX thousands, made-up)',
                        ['Fashion', 420],
                        ['Electronics', 260],
                        ['Home', 90],
                    ),
                ],
                keywords: 'growth increase trend',
            }),
            analysis('sales-performance', 'Sales Performance', {
                question: 'How much did we sell, and how did orders turn out?',
                shows: [
                    [
                        'Placed → Confirmed → Dispatched → Delivered',
                        'The order pipeline.',
                    ],
                    [
                        'Cancelled, Returned, Refunded',
                        'What was lost afterwards.',
                    ],
                    [
                        'Units ordered, delivered, net retained',
                        'Delivered units less approved returns.',
                    ],
                    [
                        'Average order value and quantity',
                        'Size of a typical order line.',
                    ],
                    ['Checkout groups', 'Carts paid together count once.'],
                    [
                        'Orders per buyer, Repeat-buyer orders',
                        'Loyalty in sales terms.',
                    ],
                ],
                read: 'Choose the **basis** (placed, confirmed or delivered) before quoting sales value. Placed includes unpaid and cancelled orders.',
                extra: [
                    chart(
                        'Example pipeline (made-up)',
                        ['Placed', 200],
                        ['Confirmed', 160],
                        ['Dispatched', 140],
                        ['Delivered', 125],
                    ),
                ],
                keywords: 'sales units orders pipeline',
            }),
            analysis('sales-trends', 'Sales Trends', {
                question: 'How have sales moved over time?',
                shows: [
                    [
                        'Sales by day, week, month, quarter or year',
                        'Pick the grouping.',
                    ],
                    ['Comparison line', 'The earlier period, dashed.'],
                ],
                read: 'Use weeks or months to see direction; days are noisy. Ignore an unfinished last bar.',
                extra: [
                    chart(
                        'Example monthly sales (UGX millions, made-up)',
                        ['Sep', 12],
                        ['Oct', 14],
                        ['Nov', 13],
                        ['Dec', 21],
                    ),
                ],
                keywords: 'over time history line',
            }),
            analysis('order-analysis', 'Order Analysis', {
                question: 'What happens to orders, and how do people pay?',
                shows: [
                    ['Outcomes by status', 'Where orders are now.'],
                    [
                        'Payment method',
                        'Online payment against cash on delivery.',
                    ],
                    ['Cancellations, returns, refunds', 'Problems by count.'],
                ],
                read: 'Compare cancellation between payment methods: if cash orders cancel far more, consider how they are confirmed.',
                extra: [
                    example(
                        'Comparing (made-up)',
                        'Online: 100 orders, 4 cancelled (4%). Cash: 50 orders, 9 cancelled (18%).',
                    ),
                ],
                keywords: 'cash on delivery status payment',
            }),
            analysis('sales-comparisons', 'Sales Comparisons', {
                question:
                    'Which product, category, supplier, broker, area, channel, payment method or price band sells more?',
                shows: [
                    [
                        'Dropdown: what to compare',
                        'Category, subcategory, product, supplier, broker, area, channel, payment, price.',
                    ],
                    [
                        'Orders, units, value per row',
                        'With change where there is a comparison.',
                    ],
                ],
                read: 'A broker’s sales also belong to the supplier who fulfils them, so do not add supplier and broker rows together.',
                keywords: 'compare versus ranking which is better',
            }),
        ],
    },
    {
        id: 'bi-products',
        part: 'Analysis with Aire BI',
        title: 'Products and categories',
        summary:
            'Best sellers, product demand, categories and stock availability.',
        topics: [
            analysis('best-selling-products', 'Best-Selling Products', {
                question: 'What sells most, and what sells together?',
                shows: [
                    ['Best selling', 'By units on confirmed orders.'],
                    ['Highest value', 'By merchandise value.'],
                    ['Fastest growing', 'Value growth against the comparison.'],
                    [
                        'Bought together',
                        'Pairs of products in the same checkout, with **lift**.',
                    ],
                ],
                read: 'Lift above 1 means the pair happens more than chance. A pair seen fewer than 5 times is marked too few to judge.',
                extra: [
                    example(
                        'Using a pair (made-up)',
                        'A phone and a case appear together 14 times, lift 3.2. Showing the case on the phone’s page is worth trying.',
                    ),
                ],
                keywords: 'top products popular together bundle lift',
            }),
            analysis('product-performance', 'Product Performance', {
                question: 'How does each product do from view to sale?',
                shows: [
                    [
                        'Views, viewers, wishlist, cart adds',
                        'Interest (needs tracking).',
                    ],
                    [
                        'Orders, units, value, conversion',
                        'Results. Conversion is orders ÷ product views.',
                    ],
                    [
                        'Views in the dropdown',
                        'Highest converting, most viewed, most wishlisted, most carted, declining, cancel or return problems, poor feedback.',
                    ],
                    [
                        'A product’s own profile',
                        'The original and each broker listing of it, side by side.',
                    ],
                ],
                read: 'Much interest and few orders points to price, photos, stock or trust. Little interest means people are not finding it.',
                extra: [
                    table(
                        [
                            'Product (made-up)',
                            'Views',
                            'Orders',
                            'Conversion',
                            'Reading',
                        ],
                        ['Kettle', '200', '20', '10%', 'Healthy'],
                        ['Sofa', '300', '1', '0.3%', 'Looked at, not bought'],
                        ['Lamp', '8', '3', '38%', 'Sells but rarely seen'],
                    ),
                ],
                keywords:
                    'views wishlist cart conversion declining poor feedback',
            }),
            analysis('category-performance', 'Category Performance', {
                question: 'Which parts of the catalogue carry the business?',
                shows: [
                    [
                        'Categories and subcategories',
                        'Views, searches, wishlist, cart, orders, value, supply.',
                    ],
                    [
                        'Products on sale and broker listings',
                        'A product listed by many brokers is still one.',
                    ],
                    [
                        'Business category against products',
                        'What shops registered as, and what they really sell.',
                    ],
                ],
                read: 'Look for high demand with little supply. Searches here count only those made on a category page.',
                keywords: 'category subcategory supply demand',
            }),
            analysis('product-demand', 'Product Demand', {
                question: 'What do people want but not buy?',
                shows: [
                    [
                        'Attention but no purchase',
                        'At least 8 views and converting well below average.',
                    ],
                    [
                        'Low visibility',
                        'Sells well when seen, but is seen rarely.',
                    ],
                    ['No sales', 'No confirmed order in the period.'],
                    ['Stockouts', 'Times stock reached zero.'],
                ],
                read: 'For “no purchase”, check price, photos, description and stock. For “low visibility”, feature it on the homepage.',
                keywords: 'not buying dead stock no sales hidden gems',
            }),
            analysis(
                'inventory-and-availability',
                'Inventory and Availability',
                {
                    question: 'Can we supply what people want?',
                    shows: [
                        [
                            'Products on sale, out of stock, low stock',
                            'Stock state now.',
                        ],
                        ['Availability', 'Share of products in stock.'],
                        ['Times stock hit zero', 'During the period.'],
                        [
                            'Stock movements',
                            'Additions, sales and corrections.',
                        ],
                    ],
                    read: 'Only products that track stock can show as out of stock. How long they stayed out was not recorded.',
                    keywords: 'stock availability restock',
                },
            ),
        ],
    },
];
