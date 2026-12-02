/** Matches the existing seller/dashboard orders payload. */
export type SellerOrder = {
    id: number;
    orderNumber: string;
    productName: string;
    variantLabel: string | null;
    buyerName: string;
    brokerName: string | null;
    quantity: number;
    sellerNetAmount: number;
    delivery: string;
    status: string;
    paymentStatus: string;
    createdAt: string | null;
};
