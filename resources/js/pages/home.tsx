import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    CategoryGrid,
    DesktopCategorySidebar,
} from '@/components/home/categories';
import HomeSection from '@/components/home/home-section';
import {
    PreviewBanner,
    PreviewNotice,
    PreviewProductCard,
} from '@/components/home/preview';
import PromotionalCarousel from '@/components/home/promotional-carousel';
import ShopDiscovery, {
    previewShop,
    realShop,
} from '@/components/home/shop-discovery';
import {
    OpenRequests,
    ProductRequestBanner,
    QuickActionCards,
    ShoppingShortcuts,
} from '@/components/home/shopping-actions';
import {
    CompactTrustIndicators,
    MarketplaceEmptyState,
    PromoStrips,
} from '@/components/home/supporting';
import ProductCard, {
    productGridClass,
} from '@/components/marketplace/product-card';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';
import {
    banners,
    desktopCategories,
    mobileCategories,
    promoStrips,
} from '@/data/home/home-content';
import { previewMarketplace } from '@/data/preview/preview-marketplace';
import type { PreviewProduct } from '@/data/preview/preview-marketplace';
import type { ProductCardData, RequestData, ShopData } from '@/lib/shop';

type Props = {
    products: ProductCardData[];
    collections: Record<string, ProductCardData[]>;
    shops: ShopData[];
    requests: RequestData[];
};

const NEW_ARRIVALS = 12;

const collectionTitles = [
    { id: 'gadget', title: 'Explore electronics' },
    { id: 'fashion', title: 'Fashion finds' },
    { id: 'home-living', title: 'Home essentials' },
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
    const more: ReactNode[] = preview
        ? previewCards(previewProducts.slice(NEW_ARRIVALS))
        : realCards(products.slice(NEW_ARRIVALS));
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
                    content="Discover products, compare prices and find local shops on ShopMate in Uganda."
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

                    <div className="rounded-xl bg-white p-2 lg:hidden">
                        <CategoryGrid tiles={mobileCategories} />
                    </div>
                    <div className="hidden rounded-xl bg-white p-3 lg:block">
                        <CategoryGrid tiles={desktopCategories} />
                    </div>

                    <ShoppingShortcuts hasArrivals={arrivals.length > 0} />
                    <ProductRequestBanner />
                    <OpenRequests requests={requests} />

                    {preview && <PreviewBanner />}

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

                    {rows.map((row, index) => (
                        <div
                            key={row.id}
                            className="flex flex-col gap-6 lg:order-1 lg:gap-9"
                        >
                            <HomeSection
                                title={row.title}
                                href={`/category/${row.id}`}
                                badge={badge}
                            >
                                <div
                                    className={`${productGridClass} ${oneRow}`}
                                >
                                    {row.cards}
                                </div>
                            </HomeSection>
                            {index === 0 && (
                                <PromoStrips
                                    promos={[
                                        promoStrips.fashion,
                                        promoStrips.home,
                                    ]}
                                />
                            )}
                        </div>
                    ))}

                    <div className="lg:order-3">
                        <PromoStrips
                            promos={[
                                promoStrips.electronics,
                                promoStrips.shops,
                            ]}
                        />
                    </div>

                    {more.length > 0 && (
                        <HomeSection
                            title="Discover more"
                            badge={badge}
                            className="lg:order-4"
                        >
                            <div className={productGridClass}>{more}</div>
                        </HomeSection>
                    )}

                    <div className="flex flex-col gap-4 lg:order-5">
                        {arrivals.length > 0 && (
                            <Link
                                href="/products"
                                className="mx-auto flex min-h-11 w-full max-w-sm items-center justify-center rounded-lg border border-brand bg-white text-sm font-semibold text-brand hover:bg-brand-light"
                            >
                                {preview
                                    ? 'Browse real listings'
                                    : 'See all products'}
                            </Link>
                        )}
                        <CompactTrustIndicators />
                    </div>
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
