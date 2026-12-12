import type {
    AvailableProduct,
    BrokerListingItem,
    BrokerOrderItem,
    BrokerPricingModel,
    Decimal,
    OpenSupplier,
} from '@/types/broker';
import type { User } from '@/types/auth';

export function hasBrokerCapability(user: User | null | undefined): boolean {
    return user?.can_broker === true || user?.role === 'broker';
}

export function parseDecimal(value: Decimal | null | undefined): number | null {
    if (value == null || (typeof value === 'string' && value.trim() === '')) {
        return null;
    }

    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

export function formatBrokerMoney(
    value: Decimal | null,
    currency = 'UGX',
): string {
    const number = parseDecimal(value);
    return number === null
        ? '—'
        : `${currency} ${number.toLocaleString('en-UG', { maximumFractionDigits: 2 })}`;
}

export function pricingModelLabel(model: BrokerPricingModel | null): string {
    if (model === 'commission') return 'Legacy commission terms';
    if (model === 'markup' || model === 'both') return 'Earn from markup';
    return 'Pending terms';
}

export function supplierApplicationAction(supplier: OpenSupplier) {
    if (
        supplier.applicationStatus === 'pending' ||
        supplier.applicationStatus === 'approved'
    ) {
        return {
            allowed: false,
            label: `Application ${supplier.applicationStatus}`,
        };
    }
    return supplier.isAcceptingBrokers === false
        ? { allowed: false, label: 'Applications closed' }
        : { allowed: true, label: 'Apply to Broker' };
}

export function listingRestriction(
    product: AvailableProduct | undefined,
    listing?: BrokerListingItem,
): string | null {
    if (listing?.status === 'suspended') return 'Suspended by the supplier.';
    if (!product || product.is_resellable === false) {
        return 'This product is no longer available to list.';
    }
    if (listing?.status === 'awaiting_approval') {
        return 'Waiting for the supplier to approve you for this product.';
    }
    const holds =
        listing !== undefined &&
        ['active', 'paused', 'awaiting_approval'].includes(listing.status);
    if (!holds && product.positionsOpen === 0) {
        return 'This product has reached its maximum number of brokers.';
    }
    if (product.earningModel === 'commission') return null;
    if (product.pricingModel === 'commission') {
        return 'Legacy commission terms. The supplier must approve markup terms.';
    }
    if (product.pricingModel === null || markupLimit(product) === null) {
        return 'Markup terms are unavailable.';
    }
    return null;
}

export function markupLimit(product: AvailableProduct): number | null {
    const limit = parseDecimal(product.maxMarkupPercent);
    return limit !== null && limit >= 0 ? limit : null;
}

export function calculateBrokerPrice(
    product: AvailableProduct,
    input: Decimal,
) {
    const basePrice = parseDecimal(product.basePrice);
    const percent = parseDecimal(input);
    const cap = markupLimit(product);
    if (
        basePrice === null ||
        basePrice < 0 ||
        percent === null ||
        cap === null ||
        percent < 0 ||
        percent > cap
    ) {
        return null;
    }
    const baseCents = Math.round(basePrice * 100);
    const markupBasisPoints = Math.round(percent * 100);
    const buyerCents = Math.round(
        (baseCents * (10_000 + markupBasisPoints)) / 10_000,
    );
    return {
        buyerPrice: buyerCents / 100,
        grossEarning: (buyerCents - baseCents) / 100,
    };
}

export function listingStatusAction(
    listing: BrokerListingItem,
    product?: AvailableProduct,
) {
    if (listing.status === 'active') return 'paused';
    if (
        listing.status === 'paused' &&
        product &&
        !listingRestriction(product, listing) &&
        (product.earningModel === 'commission' ||
            calculateBrokerPrice(product, listing.markupPercent))
    )
        return 'active';
    return null;
}

export function brokerListingHref(
    productId: number,
    listingId: number,
): string {
    return `/product/${productId}?brokerListingId=${listingId}`;
}

export function earningsByCurrency(orders: readonly BrokerOrderItem[]) {
    const totals = new Map<string, { paid: number; pending: number }>();
    for (const order of orders) {
        if (order.paymentStatus === 'failed') continue;
        const total = totals.get(order.currency) ?? { paid: 0, pending: 0 };
        const amount = Math.round(
            (parseDecimal(order.brokerEarningAmount) ?? 0) * 100,
        );
        if (order.paymentStatus === 'successful') total.paid += amount;
        else if (order.status === 'pending_payment') total.pending += amount;
        totals.set(order.currency, total);
    }
    return [...totals].map(([currency, total]) => ({
        currency,
        paid: total.paid / 100,
        pending: total.pending / 100,
    }));
}
