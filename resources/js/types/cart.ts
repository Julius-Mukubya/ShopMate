/** The existing /cart Inertia response. */
export type CartItemRow = {
    id: number | string;
    productId: number;
    brokerListingId: number | null;
    productName: string;
    /** A short description, when the product has one. */
    description: string;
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
};

/** One cart line as the checkout page shows it. No trader or earnings are sent. */
export type CheckoutLine = {
    id: number;
    productId: number;
    name: string;
    variantLabel: string | null;
    image: string | null;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
    problem: string | null;
};

export type DeliveryOption = {
    key: string;
    label: string;
    cost: string;
    detail: string;
    fulfilledBy: string[];
    notes: string[];
};

export type PaymentMethod = { key: string; label: string; detail: string };

export type SavedAddress = {
    id: number;
    label: string | null;
    name: string | null;
    phone: string;
    address: string;
    city: string;
    isDefault: boolean;
};

export type CheckoutPageData = {
    lines: CheckoutLine[];
    subtotal: string;
    currency: string;
    blocked: boolean;
    deliveryOptions: DeliveryOption[];
    paymentMethods: PaymentMethod[];
    addresses: SavedAddress[];
    defaults: { address: string; city: string; phone: string };
};
