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
    /** Set when the line was made from a request's offer: agreed price and quantity, fixed. */
    requestOfferId?: number | null;
    requestId?: number | null;
    problem?: string | null;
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

export type PaymentMethod = {
    key: string;
    label: string;
    detail: string;
    enabled: boolean;
    /** Shown on a method that can't be used yet, e.g. "Service not available". */
    note: string | null;
};

export type ConfirmationPageData = {
    cashOnDelivery: boolean;
    paid: boolean;
    total: string;
    currency: string;
    deliveryTo: string;
    phone: string;
    orders: {
        id: number;
        number: string;
        product: string;
        variant: string | null;
        quantity: number;
        amount: string;
        deliveredBy: string;
    }[];
};

export type SavedAddress = {
    id: number;
    label: string | null;
    name: string | null;
    phone: string;
    address: string;
    city: string;
    isDefault: boolean;
};

/** Where the shopper's last order went, offered again so it is not asked twice. */
export type LastDelivery = {
    source: 'gps' | 'manual' | null;
    latitude: string | number | null;
    longitude: string | number | null;
    accuracy: number | null;
    note: string | null;
    address: string | null;
    city: string | null;
    phone: string | null;
} | null;

export type CheckoutPageData = {
    lastDelivery: LastDelivery;
    lines: CheckoutLine[];
    subtotal: string;
    currency: string;
    blocked: boolean;
    deliveryOptions: DeliveryOption[];
    paymentMethods: PaymentMethod[];
    addresses: SavedAddress[];
    defaults: { address: string; city: string; phone: string };
};
