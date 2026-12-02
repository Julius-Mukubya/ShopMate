/** The existing /cart Inertia response. */
export type CartItemRow = {
    id: number | string;
    productId: number;
    brokerListingId: number | null;
    productName: string;
    sellerName: string;
    brokerName: string | null;
    variantId: number | null;
    variantLabel: string | null;
    image: string | null;
    unavailable: boolean;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
};

export type CartPageData = {
    items: CartItemRow[];
    notice?: string | null;
    shippingDefaults?: { address: string; city: string; phone: string };
};
