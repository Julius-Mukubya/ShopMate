export interface Supplier {
    id: number;
    name: string;
    logo: string;
    description: string;
    category: string;
    location: string;
    rating: number;
    reviewCount: number;
    isVerified: boolean;
    commissionRate: number;
    minOrderValue: string;
    productCategories: string[];
    benefits: string[];
    requirements: string[];
    totalProducts: number;
    yearsInBusiness: number;
    responseTime: string;
    acceptanceRate: number;
}

export const mockSuppliers: Supplier[] = [
    {
        id: 1,
        name: 'Élair Parfumerie',
        logo: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=200&h=200&fit=crop',
        description:
            'Premium fragrance supplier specializing in luxury perfumes and colognes. Direct importer of French and Middle Eastern scents.',
        category: 'skincare',
        location: 'Kampala, Uganda',
        rating: 4.8,
        reviewCount: 8100,
        isVerified: true,
        commissionRate: 15,
        minOrderValue: '500,000',
        productCategories: [
            'Perfumes',
            'Body Sprays',
            'Essential Oils',
            'Gift Sets',
        ],
        benefits: [
            '15% commission on all sales',
            'Weekly payout schedule',
            'Marketing materials provided',
            'Dedicated account manager',
            'Free product samples monthly',
        ],
        requirements: [
            'Valid business registration',
            'Minimum 6 months sales experience',
            'Active social media presence',
            'Commitment to minimum 5 orders/month',
        ],
        totalProducts: 245,
        yearsInBusiness: 5,
        responseTime: '< 2 hours',
        acceptanceRate: 85,
    },
    {
        id: 2,
        name: 'TechHub Uganda',
        logo: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=200&h=200&fit=crop',
        description:
            'Leading electronics and gadget supplier. Authorized distributor for major brands including Apple, Samsung, and Dell.',
        category: 'gadget',
        location: 'Kampala, Uganda',
        rating: 4.7,
        reviewCount: 5200,
        isVerified: true,
        commissionRate: 12,
        minOrderValue: '1,000,000',
        productCategories: [
            'Smartphones',
            'Laptops',
            'Accessories',
            'Smart Home',
        ],
        benefits: [
            '12% commission on electronics',
            'Product training sessions',
            'Warranty support included',
            'Bulk order discounts',
            'Priority stock allocation',
        ],
        requirements: [
            'Technical knowledge of products',
            'Registered business entity',
            'Physical showroom or online store',
            'Minimum 10 orders/month commitment',
        ],
        totalProducts: 1820,
        yearsInBusiness: 7,
        responseTime: '< 4 hours',
        acceptanceRate: 75,
    },
    {
        id: 3,
        name: 'HomeStyle Furniture',
        logo: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=200&h=200&fit=crop',
        description:
            'Quality furniture and home decor supplier. Modern and traditional designs for every budget.',
        category: 'home-living',
        location: 'Jinja, Uganda',
        rating: 4.6,
        reviewCount: 3400,
        isVerified: true,
        commissionRate: 18,
        minOrderValue: '2,000,000',
        productCategories: [
            'Sofas',
            'Bedroom Sets',
            'Office Furniture',
            'Decor',
        ],
        benefits: [
            '18% commission - highest in category',
            'Free delivery coordination',
            'Installation service available',
            'Custom order options',
            'Seasonal promotions support',
        ],
        requirements: [
            'Experience in furniture sales',
            'Storage space for inventory',
            'Transportation arrangement',
            'Minimum 3 orders/month',
        ],
        totalProducts: 567,
        yearsInBusiness: 4,
        responseTime: '< 6 hours',
        acceptanceRate: 80,
    },
    {
        id: 4,
        name: 'FreshMart Groceries',
        logo: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&h=200&fit=crop',
        description:
            'Wholesale grocery supplier offering fresh produce, packaged foods, and household essentials at competitive prices.',
        category: 'groceries',
        location: 'Kampala, Uganda',
        rating: 4.5,
        reviewCount: 6700,
        isVerified: true,
        commissionRate: 10,
        minOrderValue: '300,000',
        productCategories: [
            'Fresh Produce',
            'Packaged Foods',
            'Beverages',
            'Household Items',
        ],
        benefits: [
            '10% commission on groceries',
            'Daily restocking',
            'Cold chain logistics support',
            'Flexible payment terms',
            'High turnover products',
        ],
        requirements: [
            'Food handling certification',
            'Proper storage facilities',
            'Reliable transportation',
            'Minimum 20 orders/month',
        ],
        totalProducts: 3200,
        yearsInBusiness: 6,
        responseTime: '< 1 hour',
        acceptanceRate: 90,
    },
    {
        id: 5,
        name: 'Little Ones Baby Store',
        logo: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=200&h=200&fit=crop',
        description:
            'Specialized baby and kids products supplier. From diapers to toys, everything for your little ones.',
        category: 'baby-kids',
        location: 'Entebbe, Uganda',
        rating: 4.9,
        reviewCount: 2800,
        isVerified: true,
        commissionRate: 16,
        minOrderValue: '400,000',
        productCategories: [
            'Baby Care',
            'Toys',
            'Clothing',
            'Feeding Supplies',
        ],
        benefits: [
            '16% commission rate',
            'Product safety certifications',
            'Return policy support',
            'Parenting workshops access',
            'Exclusive brand partnerships',
        ],
        requirements: [
            'Passion for child care',
            'Knowledge of baby products',
            'Clean storage environment',
            'Minimum 8 orders/month',
        ],
        totalProducts: 890,
        yearsInBusiness: 3,
        responseTime: '< 3 hours',
        acceptanceRate: 82,
    },
    {
        id: 6,
        name: 'Fashion Forward Ltd',
        logo: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&h=200&fit=crop',
        description:
            'Trendy fashion supplier offering clothing, shoes, and accessories for men, women, and children.',
        category: 'fashion',
        location: 'Kampala, Uganda',
        rating: 4.4,
        reviewCount: 4100,
        isVerified: false,
        commissionRate: 20,
        minOrderValue: '250,000',
        productCategories: [
            "Men's Wear",
            "Women's Wear",
            'Shoes',
            'Accessories',
        ],
        benefits: [
            '20% commission - premium rate',
            'Latest fashion trends',
            'Seasonal collection previews',
            'Styling tips and training',
            'Low minimum order value',
        ],
        requirements: [
            'Fashion sense and style',
            'Social media marketing skills',
            'Customer fitting space',
            'Minimum 15 orders/month',
        ],
        totalProducts: 1450,
        yearsInBusiness: 2,
        responseTime: '< 5 hours',
        acceptanceRate: 70,
    },
];
