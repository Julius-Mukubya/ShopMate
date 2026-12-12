import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import BrokerCentreLayout, {
    brokerSectionFromUrl,
    brokerSectionHref,
} from '@/components/broker/centre-layout';
import type { BrokerSection } from '@/components/broker/centre-layout';
import { productPhoto, Suppliers } from '@/components/broker/catalogue';
import FindProducts from '@/components/broker/find-products';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import BrokerHome from '@/components/broker/home';
import { MyProducts, SellingPriceDialog } from '@/components/broker/listings';
import type { ListingDraft } from '@/components/broker/listings';
import {
    EarningsView,
    OrderDetails,
    OrdersView,
    Performance,
} from '@/components/broker/orders';
import {
    MyShop,
    Promote,
    ShareOfferDialog,
} from '@/components/broker/shop-promotion';
import type { SharedLink, ShopDraft } from '@/components/broker/shop-promotion';
import {
    BrokerHelp,
    BuyerRequests,
    ManagedBusinesses,
    Messages,
    Notifications,
    Reviews,
    SettingsOverview,
} from '@/components/broker/support-views';
import { useAccount } from '@/components/navigation/account-links';
import { listingRestriction } from '@/lib/broker';
import type { BrokerListingItem, BrokerOrderItem } from '@/types/broker';
import type { WorkspaceContext } from '@/types/workspace';

type Props = BrokerCatalogue & {
    brokerName: string;
    orders: BrokerOrderItem[];
};

export default function BrokerDashboard({
    brokerName,
    orders,
    ...catalogue
}: Props) {
    const { url, props } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>();
    const { user } = useAccount();
    const canSell =
        props.workspaceContext?.canSell ??
        (user?.can_sell === true || user?.role === 'seller');
    const section = brokerSectionFromUrl(url);
    const params = new URL(url, 'https://shopmate.local').searchParams;
    const supplierId = params.get('supplier') ?? '';
    const openOrder = orders.find(
        (order) => String(order.id) === params.get('order'),
    );
    const [priceProductId, setPriceProductId] = useState<number | null>(null);
    const [shareListingId, setShareListingId] = useState<number | null>(null);
    const [drafts, setDrafts] = useState<ListingDraft[]>([]);
    const [shared, setShared] = useState<SharedLink[]>([]);
    const [shopDraft, setShopDraft] = useState<ShopDraft>(() => ({
        name: props.workspaceContext?.shop?.name ?? brokerName,
        avatar: user?.avatar ?? null,
        cover: null,
        bio: '',
        category: '',
        location: '',
        contact: '',
    }));

    const priceProduct = catalogue.availableProducts.find(
        (product) => product.id === priceProductId,
    );
    const priceListing = catalogue.listings.find(
        (listing) => listing.productId === priceProductId,
    );
    const shareListing = catalogue.listings.find(
        (listing) =>
            listing.id === shareListingId && listing.status === 'active',
    );

    function go(
        next: BrokerSection,
        selection?: { order?: number; supplier?: number },
    ) {
        const destination = new URL(
            brokerSectionHref(next),
            'https://shopmate.local',
        );
        if (selection?.order !== undefined)
            destination.searchParams.set('order', String(selection.order));
        if (selection?.supplier !== undefined)
            destination.searchParams.set(
                'supplier',
                String(selection.supplier),
            );
        const href = destination.pathname + destination.search;
        if (href === url) return;
        router.push({
            url: href,
            preserveState: true,
            preserveScroll: Boolean(selection?.order),
        });
    }

    const showOrder = (id: number) => go(section, { order: id });
    const showSupplier = (id: number) => go('suppliers', { supplier: id });
    const showShare = (listing: BrokerListingItem) => {
        if (listing.status === 'active') setShareListingId(listing.id);
    };
    const eraseDraft = (productId: number) =>
        setDrafts((items) =>
            items.filter((draft) => draft.productId !== productId),
        );

    const sections: Record<BrokerSection, ReactNode> = {
        home: (
            <BrokerHome
                catalogue={catalogue}
                orders={orders}
                brokerName={brokerName}
                user={user}
                canSell={canSell}
                sharedCount={shared.length}
                onSection={go}
                onOrder={showOrder}
            />
        ),
        'find-products': (
            <FindProducts
                key={supplierId}
                catalogue={catalogue}
                initialSupplier={supplierId}
                onSell={(product) => setPriceProductId(product.id)}
                onSupplier={(id) => go('find-suppliers', { supplier: id })}
            />
        ),
        'find-suppliers': (
            <Suppliers
                key={`find-${supplierId}`}
                initialSupplier={supplierId}
                catalogue={catalogue}
                relationships={false}
                onProducts={(id) => go('find-products', { supplier: id })}
            />
        ),
        suppliers: (
            <Suppliers
                key={supplierId || 'partners'}
                initialSupplier={supplierId}
                catalogue={catalogue}
                relationships
                onProducts={(id) => go('find-products', { supplier: id })}
            />
        ),
        products: (
            <MyProducts
                catalogue={catalogue}
                drafts={drafts}
                canSell={canSell}
                onPrice={(product) => setPriceProductId(product.id)}
                onShare={showShare}
                onSupplier={showSupplier}
                onForgetDraft={eraseDraft}
            />
        ),
        orders: <OrdersView />,
        shop: (
            <MyShop
                draft={shopDraft}
                catalogue={catalogue}
                onChange={setShopDraft}
                onPromote={() => go('promote')}
            />
        ),
        requests: <BuyerRequests />,
        promote: (
            <Promote
                catalogue={catalogue}
                shopName={shopDraft.name.trim() || brokerName}
                shared={shared}
                onShare={showShare}
                onShop={() => go('shop')}
            />
        ),
        performance: (
            <Performance
                orders={orders}
                onShare={() => go('promote')}
                onSuppliers={() => go('suppliers')}
            />
        ),
        businesses: <ManagedBusinesses />,
        earnings: <EarningsView orders={orders} onOpen={showOrder} />,
        messages: <Messages />,
        notifications: (
            <Notifications
                orders={orders}
                applications={catalogue.applications}
                onOrder={showOrder}
                onSuppliers={() => go('suppliers')}
            />
        ),
        reviews: <Reviews />,
        settings: <SettingsOverview onShop={() => go('shop')} />,
        help: <BrokerHelp />,
    };

    return (
        <BrokerCentreLayout section={section} onSection={go}>
            <Head
                title={
                    section === 'orders'
                        ? 'Orders · Aire'
                        : 'Broker Centre · Aire'
                }
            />
            {sections[section]}
            {openOrder && (
                <OrderDetails
                    order={openOrder}
                    catalogue={catalogue}
                    onClose={() =>
                        router.replace({
                            url: brokerSectionHref(section),
                            preserveState: true,
                            preserveScroll: true,
                        })
                    }
                />
            )}
            {priceProduct && (
                <SellingPriceDialog
                    key={priceProduct.id}
                    product={priceProduct}
                    listing={priceListing}
                    draft={drafts.find(
                        (item) => item.productId === priceProduct.id,
                    )}
                    onClose={() => setPriceProductId(null)}
                    onDraft={(draft) => {
                        if (listingRestriction(priceProduct, priceListing))
                            return;
                        setDrafts((items) => [
                            ...items.filter(
                                (item) => item.productId !== draft.productId,
                            ),
                            draft,
                        ]);
                        setPriceProductId(null);
                        toast.success('Draft kept in this session');
                        go('products');
                    }}
                    onSaved={() => {
                        eraseDraft(priceProduct.id);
                        setPriceProductId(null);
                        toast.success(
                            priceListing
                                ? 'Selling price updated'
                                : 'Product added to My Products',
                        );
                        go('products');
                    }}
                />
            )}
            {shareListing && (
                <ShareOfferDialog
                    listing={shareListing}
                    image={
                        shareListing.image ??
                        productPhoto(
                            shareListing.productId,
                            catalogue.discoverShops,
                        )
                    }
                    shopName={shopDraft.name.trim() || brokerName}
                    onClose={() => setShareListingId(null)}
                    onShared={() =>
                        setShared((items) => [
                            {
                                listing: shareListing,
                                createdAt: new Date().toISOString(),
                            },
                            ...items.filter(
                                (item) => item.listing.id !== shareListing.id,
                            ),
                        ])
                    }
                />
            )}
        </BrokerCentreLayout>
    );
}
