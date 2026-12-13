import RequestsWorkspace from '@/components/marketplace/requests-workspace';

/** Buyer requests for a shop: those that fit its products, its offers, confirmations and request-only products. */
export default function RequestsView() {
    return <RequestsWorkspace supplier base="/seller/requests" />;
}
