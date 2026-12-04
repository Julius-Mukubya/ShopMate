import {
    ArrowLeftRight,
    Handshake,
    Package,
    ShoppingBag,
    Store,
    User,
    Wallet,
    Warehouse,
} from 'lucide-react';
import type { Go } from '@/components/admin-centre/kit';
import { allItems } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import type { SearchHit } from '@/components/admin-centre/search';
import {
    categoryNames,
    delegations,
    partnerships,
    productById,
    sampleBrokers,
    sampleProducts,
    sampleShops,
    sampleSuppliers,
    sampleUsers,
    shopById,
    supplierById,
    brokerById,
    userById,
} from '@/data/admin/base';
import {
    adminById,
    buyerRequests,
    deliveries,
    disputes,
    orderById,
    payouts,
    refunds,
    returns,
    sampleOrders,
    settlements,
    transactions,
} from '@/data/admin/commerce';
import {
    announcements,
    auditLog,
    campaigns,
    moderationCases,
    reviews,
    roleNames,
    tickets,
    verificationApplications,
} from '@/data/admin/platform';

/** A readable name for the record open in a section, for the breadcrumb. */
export function recordLabel(section: SectionId, id: string): string {
    const found: Partial<Record<SectionId, () => string | undefined>> = {
        users: () => userById(id)?.name,
        suppliers: () => supplierById(id)?.business,
        brokers: () =>
            brokerById(id)?.shopName ??
            (partnerships.some((row) => row.id === id) ||
            delegations.some((row) => row.id === id)
                ? id
                : undefined),
        shops: () => shopById(id)?.name,
        verification: () => id,
        products: () => productById(id)?.name,
        categories: () => categoryNames[id],
        inventory: () => productById(id)?.name,
        orders: () => orderById(id)?.id,
        deliveries: () => id,
        requests: () => buyerRequests.find((row) => row.id === id)?.title,
        disputes: () => id,
        transactions: () => id,
        settlements: () => id,
        payouts: () => id,
        refunds: () => id,
        campaigns: () => campaigns.find((row) => row.id === id)?.name,
        moderation: () => id,
        support: () => tickets.find((row) => row.id === id)?.subject ?? id,
        announcements: () => announcements.find((row) => row.id === id)?.title,
        admins: () => adminById(id)?.name,
        roles: () => roleNames[id as keyof typeof roleNames],
        audit: () => id,
        account: () =>
            ({
                profile: 'My profile',
                security: 'Password and security',
                preferences: 'Preferences',
            })[id],
        settings: () => id.charAt(0).toUpperCase() + id.slice(1),
    };

    return found[section]?.() ?? id;
}

/** Everything the global search can find. Sample records say so. */
export function searchIndex(go: Go): SearchHit[] {
    const hits: SearchHit[] = allItems.map((item) => ({
        id: item.id,
        label: item.label,
        hint: item.description,
        group: 'Page',
        icon: item.icon,
        run: () => go(item.id),
    }));
    const add = (
        section: SectionId,
        id: string,
        label: string,
        hint: string,
        group: string,
        icon: SearchHit['icon'],
    ) =>
        hits.push({
            id,
            label,
            hint: `${id} · ${hint}`,
            group,
            icon,
            sample: true,
            run: () => go(section, id),
        });

    sampleUsers.forEach((row) =>
        add(
            'users',
            row.id,
            row.name,
            `${row.email} · ${row.phone}`,
            'User',
            User,
        ),
    );
    sampleSuppliers.forEach((row) =>
        add('suppliers', row.id, row.business, row.town, 'Supplier', Warehouse),
    );
    sampleBrokers.forEach((row) =>
        add('brokers', row.id, row.shopName, row.town, 'Broker', Handshake),
    );
    sampleShops.forEach((row) =>
        add('shops', row.id, row.name, row.town, 'Shop', Store),
    );
    sampleProducts.forEach((row) =>
        add('products', row.id, row.name, row.sku, 'Product', Package),
    );
    sampleOrders.forEach((row) =>
        add(
            'orders',
            row.id,
            row.id,
            userById(row.customerId)?.name ?? '',
            'Order',
            ShoppingBag,
        ),
    );
    transactions.forEach((row) =>
        add(
            'transactions',
            row.id,
            row.providerRef,
            row.orderId ?? 'No order',
            'Transaction',
            ArrowLeftRight,
        ),
    );
    payouts.forEach((row) =>
        add('payouts', row.id, row.id, row.destination, 'Payout', Wallet),
    );
    [
        ...disputes.map((row) => ['disputes', row.id, row.category] as const),
        ...refunds.map((row) => ['refunds', row.id, row.reason] as const),
        ...returns.map((row) => ['disputes', row.id, row.reason] as const),
        ...deliveries.map(
            (row) => ['deliveries', row.id, row.destination] as const,
        ),
        ...settlements.map(
            (row) => ['settlements', row.id, row.orderId] as const,
        ),
        ...buyerRequests.map((row) => ['requests', row.id, row.title] as const),
        ...verificationApplications.map(
            (row) => ['verification', row.id, row.type] as const,
        ),
        ...tickets.map((row) => ['support', row.id, row.subject] as const),
        ...moderationCases.map(
            (row) => ['moderation', row.id, row.reason] as const,
        ),
        ...reviews.map((row) => ['reviews', row.id, row.text] as const),
        ...auditLog.map((row) => ['audit', row.id, row.action] as const),
    ].forEach(([section, id, hint]) =>
        add(section, id, id, hint, 'Reference', ArrowLeftRight),
    );

    return hits;
}
