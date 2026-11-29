export interface RequestOffer {
    id: number;
    sellerId: number;
    sellerName: string;
    sellerType: 'supplier' | 'broker';
    isVerified: boolean;
    price: string;
    deliveryFee: string;
    totalLandedCost: string;
    deliveryTime: string;
    warranty: string;
    rating: number;
    reviewCount: number;
    expiryDate: string;
    notes: string;
}

export interface ProductRequest {
    id: number;
    userId: number;
    title: string;
    description: string;
    images: string[];
    quantity: number;
    condition: 'new' | 'used' | 'refurbished';
    budgetMin: string;
    budgetMax: string;
    deliveryLocation: string;
    category: string;
    status: 'open' | 'offers_received' | 'accepted' | 'expired' | 'closed';
    offerCount: number;
    postedDate: string;
    expiryDate: string;
    offers: RequestOffer[];
}

export const mockRequests: ProductRequest[] = [
    {
        id: 1,
        userId: 1,
        title: 'iPhone 15 Pro Max 256GB',
        description:
            'Looking for a brand new iPhone 15 Pro Max in Natural Titanium. Must be sealed and come with original accessories and warranty.',
        images: [
            'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=800&h=600&fit=crop',
        ],
        quantity: 1,
        condition: 'new',
        budgetMin: '4,500,000',
        budgetMax: '5,200,000',
        deliveryLocation: 'Kampala, Uganda',
        category: 'gadget',
        status: 'offers_received',
        offerCount: 3,
        postedDate: '2026-11-01',
        expiryDate: '2026-11-15',
        offers: [
            {
                id: 1,
                sellerId: 101,
                sellerName: 'TechHub Uganda',
                sellerType: 'supplier',
                isVerified: true,
                price: '4,800,000',
                deliveryFee: '50,000',
                totalLandedCost: '4,850,000',
                deliveryTime: '2-3 days',
                warranty: '1 year international warranty',
                rating: 4.8,
                reviewCount: 1250,
                expiryDate: '2026-11-10',
                notes: 'Brand new sealed unit. Subject to stock confirmation.',
            },
            {
                id: 2,
                sellerId: 102,
                sellerName: 'Mobile Brokers Ltd',
                sellerType: 'broker',
                isVerified: true,
                price: '4,650,000',
                deliveryFee: '80,000',
                totalLandedCost: '4,730,000',
                deliveryTime: '5-7 days',
                warranty: '6 months seller warranty',
                rating: 4.5,
                reviewCount: 680,
                expiryDate: '2026-11-12',
                notes: 'Sourced from Dubai. Price subject to exchange rate.',
            },
            {
                id: 3,
                sellerId: 103,
                sellerName: 'Gadget World',
                sellerType: 'supplier',
                isVerified: false,
                price: '5,100,000',
                deliveryFee: '0',
                totalLandedCost: '5,100,000',
                deliveryTime: '1-2 days',
                warranty: '1 year local warranty',
                rating: 4.2,
                reviewCount: 320,
                expiryDate: '2026-11-08',
                notes: 'Free delivery within Kampala. Immediate availability.',
            },
        ],
    },
    {
        id: 2,
        userId: 1,
        title: 'Samsung 55" 4K Smart TV',
        description:
            'Need a Samsung 55 inch 4K UHD Smart TV. Crystal UHD or QLED preferred. Must include wall mount installation service.',
        images: [
            'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=800&h=600&fit=crop',
        ],
        quantity: 1,
        condition: 'new',
        budgetMin: '1,800,000',
        budgetMax: '2,500,000',
        deliveryLocation: 'Entebbe, Uganda',
        category: 'home-living',
        status: 'open',
        offerCount: 0,
        postedDate: '2026-11-05',
        expiryDate: '2026-11-20',
        offers: [],
    },
    {
        id: 3,
        userId: 1,
        title: 'Nike Air Jordan 1 Retro High',
        description:
            'Looking for authentic Nike Air Jordan 1 in Chicago colorway. Size 42 EU. Must come with original box and receipt.',
        images: [
            'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&h=600&fit=crop',
        ],
        quantity: 1,
        condition: 'new',
        budgetMin: '450,000',
        budgetMax: '650,000',
        deliveryLocation: 'Kampala, Uganda',
        category: 'fashion',
        status: 'accepted',
        offerCount: 2,
        postedDate: '2026-10-28',
        expiryDate: '2026-11-11',
        offers: [
            {
                id: 4,
                sellerId: 104,
                sellerName: 'Sneaker Palace',
                sellerType: 'supplier',
                isVerified: true,
                price: '580,000',
                deliveryFee: '20,000',
                totalLandedCost: '600,000',
                deliveryTime: '1 day',
                warranty: '30 days return policy',
                rating: 4.9,
                reviewCount: 2100,
                expiryDate: '2026-11-09',
                notes: '100% authentic. Verified by CheckCheck app.',
            },
        ],
    },
    {
        id: 4,
        userId: 1,
        title: 'Dell XPS 15 Laptop',
        description:
            'Need Dell XPS 15 with i7 processor, 16GB RAM, 512GB SSD. For software development work. Condition can be refurbished if in good shape.',
        images: [
            'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=800&h=600&fit=crop',
        ],
        quantity: 1,
        condition: 'refurbished',
        budgetMin: '3,000,000',
        budgetMax: '4,000,000',
        deliveryLocation: 'Jinja, Uganda',
        category: 'gadget',
        status: 'closed',
        offerCount: 1,
        postedDate: '2026-10-15',
        expiryDate: '2026-10-30',
        offers: [],
    },
];
