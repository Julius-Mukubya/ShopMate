import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    CategoryGrid,
    DesktopCategorySidebar,
} from '@/components/home/categories';
import CampaignCards from '@/components/home/campaigns';
import CategoryGroups from '@/components/home/category-groups';
import type { CategoryGroup } from '@/components/home/category-groups';
import HomeSection from '@/components/home/home-section';
import { RequestBreak } from '@/components/home/page-breaks';
import {
    PreviewBanner,
    PreviewNotice,
    PreviewProductCard,
} from '@/components/home/preview';
import PromotionalCarousel from '@/components/home/promotional-carousel';
import RecentlyViewed from '@/components/home/recently-viewed';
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
import { isNear, useShopperCity } from '@/lib/shopper';

type Props = {
    products: ProductCardData[];
    deals: ProductCardData[];
    campaigns: CampaignCardData[];
    madeInUganda: ProductCardData[];
    categoryGroups: CategoryGroup[];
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
    madeInUganda,
    categoryGroups,
    collections,
    shops,
    requests,
}: Props) {
    const city = useShopperCity();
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
    // Shops in the shopper's town first, when they have set one.
    const nearby = city
        ? shops.filter((shop) => isNear(shop.location, city))
        : [];
    const shopCards = sample
        ? sample.shops.map((shop) => previewShop(shop, setPreviewItem))
        : [...nearby, ...shops.filter((shop) => !nearby.includes(shop))]
              .slice(0, 5)
              .map(realShop);
    const shopsTitle =
        nearby.length > 0 ? `Shops near ${city}` : 'Discover local shops';
    // Two sets of category cards, placed apart to break up the product rows.
    const firstGroups = preview ? [] : categoryGroups.slice(0, 4);
    const moreGroups = preview ? [] : categoryGroups.slice(4, 8);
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

                    {!preview && <RecentlyViewed rowClass={oneRow} />}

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

                    {shopCards.length > 0 && (
                        <HomeSection
                            title={shopsTitle}
                            href="/suppliers"
                            badge={badge}
                            className="min-w-0"
                        >
                            <ShopDiscovery shops={shopCards} />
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

                    {/* A pause between product rows. */}
                    <RequestBreak requests={requests} />

                    {!preview && madeInUganda.length > 0 && (
                        <HomeSection
                            title="Made in Uganda"
                            href="/products?feature=made-in-uganda"
                        >
                            <div className={`${productGridClass} ${oneRow}`}>
                                {realCards(madeInUganda)}
                            </div>
                        </HomeSection>
                    )}

                    <CategoryGroups
                        groups={moreGroups}
                        label="More to shop by type"
                    />

                    {rows.map((row) => (
                        <HomeSection
                            key={row.id}
                            title={row.title}
                            href={`/category/${row.id}`}
                            badge={badge}
                        >
                            <div className={`${productGridClass} ${oneRow}`}>
                                {row.cards}
                            </div>
                        </HomeSection>
                    ))}

                    {/* The first set of category cards closes the page. */}
                    <CategoryGroups groups={firstGroups} label="Shop by type" />

                    {arrivals.length > 0 && (
                        <div>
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
