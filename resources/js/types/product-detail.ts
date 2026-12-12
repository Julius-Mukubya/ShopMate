import type { ProductCardData } from '@/lib/shop';

export type ProductOffer = {
    brokerListingId: number | null;
    /** The supplier's or broker's account id, for their shop page. */
    sellerId: number;
    /** The trader's shop page. */
    shopHref: string;
    seller: string;
    sellerType: 'supplier' | 'broker';
    price: number;
};

export type ProductOption = {
    variantId: number | null;
    label: string | null;
    available: number | null;
    stock: string;
    offers: ProductOffer[];
};

export type ProductImage = {
    url: string;
    thumbnail: string;
    alt?: string;
};

export type ProductDetail = ProductCardData & {
    sellerId: number;
    description: string | null;
    shortDescription: string | null;
    details: { label: string; value: string }[];
    specifications: { label: string; value: string }[];
    categoryId: string;
    categoryName: string | null;
    subcategory: string | null;
    images: ProductImage[];
    options: ProductOption[];
    reviews: {
        id: number;
        author: string;
        rating: number;
        comment: string | null;
        createdAt: string | null;
    }[];
};
