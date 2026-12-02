import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    CategoryGrid,
    DesktopCategorySidebar,
} from '@/components/home/categories';
import CampaignCards from '@/components/home/campaigns';
import HomeSection from '@/components/home/home-section';
import { RequestBreak } from '@/components/home/page-breaks';
import {
    PreviewBanner,
    PreviewNotice,
    PreviewProductCard,
} from '@/components/home/preview';
import PromotionalCarousel from '@/components/home/promotional-carousel';
import ShopByPrice from '@/components/home/shop-by-price';
import ShopDiscovery, {
    previewShop,
    realShop,
} from '@/components/home/shop-discovery';
import {
    QuickActionCards,
    ShoppingShortcuts,
} from '@/components/home/shopping-actions';
import { MarketplaceEmptyState } from '@/components/home/supporting';
import ProductCard, {
    productGridClass,
} from '@/components/marketplace/product-card';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';
import {
    banners,
    desktopCategories,
    mobileCategories,
    priceBands,
} from '@/data/home/home-content';
import { previewMarketplace } from '@/data/preview/preview-marketplace';
import type { PreviewProduct } from '@/data/preview/preview-marketplace';
import type { CampaignCardData } from '@/lib/campaigns';
import type { ProductCardData, RequestData, ShopData } from '@/lib/shop';

type Props = {
    products: ProductCardData[];
    deals: ProductCardData[];
    campaigns: CampaignCardData[];
    collections: Record<string, ProductCardData[]>;
    shops: ShopData[];
    requests: RequestData[];
};

const NEW_ARRIVALS = 12;

const collectionTitles = [
    { id: 'gadget', title: 'Electronics' },
    { id: 'fashion', title: 'Fashion' },
    { id: 'home-living', title: 'Home & Living' },
];

// Whole rows at every width: 4 cards on phones, then 6, 4, 5 and 6. The ranges
// do not overlap, so their order in the stylesheet does not matter.
const oneRow =
    'max-sm:[&>*:nth-child(n+5)]:hidden sm:max-lg:[&>*:nth-child(n+7)]:hidden lg:max-xl:[&>*:nth-child(n+5)]:hidden xl:max-[90rem]:[&>*:nth-child(n+6)]:hidden';
// Twelve cards fit 2, 3, 4 and 6 columns; five columns show ten.
const twoRows = 'xl:max-[90rem]:[&>*:nth-child(n+11)]:hidden';

// Written out here so that a build without the preview drops its data.
const sample =
    import.meta.env.VITE_HOME_PREVIEW === 'true' ? previewMarketplace() : null;

export default function Home({
    products,
    deals,
    campaigns,
    collections,
    shops,
    requests,
}: Props) {
    const [previewItem, setPreviewItem] = useState<string | null>(null);
    const preview = sample !== null;
    const previewProducts = sample?.products ?? [];

    // Real records and preview items become the same kind of list, so the page
    // layout does not change when the preview is switched off.
    const realCards = (items: ProductCardData[]) =>
        items.map((product) => (
            <ProductCard key={product.id} product={product} />
        ));
    const previewCards = (items: PreviewProduct[]) =>
        items.map((product) => (
            <PreviewProductCard
                key={product.id}
                product={product}
                onSelect={setPreviewItem}
            />
        ));

    const arrivals: ReactNode[] = preview
        ? previewCards(previewProducts.slice(0, NEW_ARRIVALS))
        : realCards(products.slice(0, NEW_ARRIVALS));
    const rows = collectionTitles
        .map(({ id, title }) => ({
            id,
            title,
            cards: preview
                ? previewCards(
                      previewProducts.filter((item) => item.category === id),
                  ).slice(0, 6)
                : realCards(collections[id] ?? []),
        }))
        .filter((row) => row.cards.length > 0);
    const shopCards = sample
        ? sample.shops.map((shop) => previewShop(shop, setPreviewItem))
        : shops.map(realShop);
    const badge = preview ? 'Preview' : undefined;

    return (
        <>
            <Head title="Shop in Uganda">
                <meta
                    head-key="description"
                    name="description"
                    content="Shop from trusted local stores across Uganda and compare prices on ShopMate."
                />
            </Head>
            <div className="min-h-screen bg-page text-ink">
                <StorefrontHeader showLocation />
                <main className="mx-auto flex max-w-[1440px] flex-col gap-6 px-3.5 pt-3 pb-6 md:px-6 md:pt-5 lg:gap-9 lg:px-8">
                    <h1 className="sr-only">Shop on ShopMate</h1>

                    <div className="grid min-w-0 gap-3 lg:grid-cols-[13.5rem_minmax(0,1fr)_14rem] xl:grid-cols-[15rem_minmax(0,1fr)_16.25rem]">
                        <DesktopCategorySidebar tiles={desktopCategories} />
                        <PromotionalCarousel banners={banners} />
                        <QuickActionCards />
                    </div>

                    {/* Desktop lists the categories in the sidebar instead. */}
                    <div className="rounded-xl bg-white p-2 lg:hidden">
                        <CategoryGrid tiles={mobileCategories} />
                    </div>

                    <HomeSection title="Shop by price" href="/products">
                        <ShopByPrice bands={priceBands} />
                    </HomeSection>

                    <ShoppingShortcuts hasArrivals={arrivals.length > 0} />

                    {preview && <PreviewBanner />}

                    {!preview && campaigns.length > 0 && (
                        <HomeSection title="Offers from shops">
                            <CampaignCards campaigns={campaigns} />
                        </HomeSection>
                    )}

                    {!preview && deals.length > 0 && (
                        <HomeSection
                            title="Deals"
                            href="/products?deals=1&sort=discount"
                        >
                            <div className={`${productGridClass} ${oneRow}`}>
                                {realCards(deals)}
                            </div>
                        </HomeSection>
                    )}

                    {arrivals.length > 0 ? (
                        <HomeSection
                            id="new-arrivals"
                            title="New arrivals"
                            href="/products"
                            badge={badge}
                        >
                            <div className={`${productGridClass} ${twoRows}`}>
                                {arrivals}
                            </div>
                        </HomeSection>
                    ) : (
                        <div id="new-arrivals">
                            <MarketplaceEmptyState />
                        </div>
                    )}

                    {/* A pause between product rows, before the collections. */}
                    <RequestBreak requests={requests} />

                    {/* Shops come second on phones, after the collections on desktop. */}
                    {shopCards.length > 0 && (
                        <HomeSection
                            title="Discover local shops"
                            href="/suppliers"
                            badge={badge}
                            className="min-w-0 lg:order-2"
                        >
                            <ShopDiscovery shops={shopCards} />
                        </HomeSection>
                    )}

                    {rows.map((row) => (
                        <HomeSection
                            key={row.id}
                            title={row.title}
                            href={`/category/${row.id}`}
                            badge={badge}
                            className="lg:order-1"
                        >
                            <div className={`${productGridClass} ${oneRow}`}>
                                {row.cards}
                            </div>
                        </HomeSection>
                    ))}

                    {arrivals.length > 0 && (
                        <div className="lg:order-3">
                            <Link
                                href="/products"
                                className="mx-auto flex min-h-11 w-full max-w-sm items-center justify-center rounded-lg border border-brand bg-white text-sm font-semibold text-brand hover:bg-brand-light"
                            >
                                {preview
                                    ? 'Browse real listings'
                                    : 'See all products'}
                            </Link>
                        </div>
                    )}
                </main>
                <StorefrontFooter />
            </div>
            <PreviewNotice
                item={previewItem}
                onClose={() => setPreviewItem(null)}
            />
        </>
    );
}
