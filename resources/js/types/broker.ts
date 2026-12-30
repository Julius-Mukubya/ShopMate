import type { Paginated } from '@/lib/shop';

export type Decimal = number | string;
export type BrokerPricingModel = 'commission' | 'markup' | 'both';
export type BrokerApplicationStatus =
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'revoked';

export type OpenSupplier = Readonly<{
    sellerId: number;
    businessName: string;
    sellerName: string;
    logo?: string | null;
    category: string | null;
    location: string | null;
    description: string | null;
    isAcceptingBrokers?: boolean;
    pricingModel: BrokerPricingModel | null;
    defaultCommissionRate: Decimal | null;
    maxMarkupPercent: Decimal | null;
    minOrderValue: Decimal | null;
    applicationStatus: BrokerApplicationStatus | null;
}>;

export type BrokerApplicationItem = Readonly<{
    id: number;
    sellerId: number;
    sellerName: string;
    businessName: string;
    status: BrokerApplicationStatus;
    pricingModel: BrokerPricingModel | null;
    commissionRate: Decimal | null;
    maxMarkupPercent: Decimal | null;
    pitchNote: string | null;
    reviewNote: string | null;
    createdAt: string | null;
}>;

export type AvailableProduct = Readonly<{
    id: number;
    sellerId: number;
    sellerName: string;
    sellerLogo?: string | null;
    name: string;
    description: string | null;
    category?: string | null;
    image?: string | null;
    inStock?: boolean;
    is_resellable?: boolean;
    basePrice: Decimal;
    pricingModel: BrokerPricingModel | null;
    commissionRate: Decimal;
    maxMarkupPercent: Decimal | null;
    earningModel: 'markup' | 'commission';
    /** The commission, or the most a broker may add. */
    earningPercent: number | null;
    earningPerUnit: number | null;
    maxEarningPerUnit: number | null;
    positionsLimit: number;
    positionsOpen: number;
    requiresApproval: boolean;
    myListingStatus: string | null;
}>;

export type BrokerListingItem = Readonly<{
    id: number;
    productId: number;
    productName: string;
    sellerName: string;
    basePrice: Decimal;
    markupPercent: Decimal;
    listingPrice: Decimal;
    image?: string | null;
    earningModel: 'markup' | 'commission';
    commissionPercent: Decimal | null;
    needsAcceptance: boolean;
    status: 'active' | 'paused' | 'suspended' | 'awaiting_approval' | 'ended';
}>;

export type BrokerOrderItem = Readonly<{
    id: number;
    orderNumber: string;
    productName: string;
    productId?: number;
    image?: string | null;
    sellerName: string;
    buyerName: string;
    quantity: number;
    grossAmount: Decimal;
    brokerEarningAmount: Decimal;
    currency: string;
    status:
        | 'pending_payment'
        | 'processing'
        | 'shipped'
        | 'delivered'
        | 'cancelled'
        | 'disputed'
        | 'needs_attention';
    paymentStatus: 'pending' | 'successful' | 'failed';
    createdAt: string | null;
}>;

export type BrokerStorefrontListing = Readonly<{
    id: number;
    productId: number;
    productName: string;
    sellerName: string;
    listingPrice: Decimal;
    image: string | null;
    category?: string | null;
    status: 'active';
}>;

export interface BrokerStorefrontProps {
    broker: Readonly<{
        id: number;
        name: string;
        bio?: string | null;
        avatar?: string | null;
        cover?: string | null;
        category?: string | null;
        location?: string | null;
        rating?: number | null;
        reviewCount?: number;
        contact?: string | null;
    }>;
    listings: Paginated<BrokerStorefrontListing>;
}
