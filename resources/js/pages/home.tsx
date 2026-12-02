import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactElement } from 'react';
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
import { QuickActionCards } from '@/components/home/shopping-actions';
import { MarketplaceEmptyState } from '@/components/home/supporting';
import Carousel from '@/components/marketplace/carousel';
import ProductCard from '@/components/marketplace/product-card';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';
import {
    banners,
    desktopCategories,
    mobileCategories,
} from '@/data/home/home-content';
import { previewMarketplace } from '@/data/preview/preview-marketplace';
import type { CampaignCardData } from '@/lib/campaigns';
import type { ProductCardData, RequestData } from '@/lib/shop';

type Props = {
    /** New arrivals. */
    products: ProductCardData[];
    deals: ProductCardData[];
    madeInUganda: ProductCardData[];
    /** Every product in the rows above, so no row repeats one. */
    shownIds: number[];
    campaigns: CampaignCardData[];
    categoryGroups: CategoryGroup[];
    requests: RequestData[];
};

// Written out here so that a build without the preview drops its data.
const sample =
    import.meta.env.VITE_HOME_PREVIEW === 'true' ? previewMarketplace() : null;

export default function Home({
    products,
    deals,
    madeInUganda,
    shownIds,
    campaigns,
    categoryGroups,
    requests,
}: Props) {
    const [previewItem, setPreviewItem] = useState<string | null>(null);
    const preview = sample !== null;

    // Carousel items are list items.
    const slides = (cards: ReactElement[]) =>
        cards.map((card) => <li key={card.key}>{card}</li>);
    const realCards = (items: ProductCardData[]) =>
        slides(
            items.map((product) => (
                <ProductCard key={product.id} product={product} />
            )),
        );

    const arrivals = sample
        ? slides(
              sample.products
                  .slice(0, 5)
                  .map((product) => (
                      <PreviewProductCard
                          key={product.id}
                          product={product}
                          onSelect={setPreviewItem}
                      />
                  )),
          )
        : realCards(products);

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
                {/* Wide gaps between sections keep the page calm. */}
                <main className="mx-auto flex max-w-[1440px] flex-col gap-12 px-3.5 pt-3 pb-12 md:px-6 md:pt-5 lg:gap-16 lg:px-8">
                    <h1 className="sr-only">Shop on ShopMate</h1>

                    <div className="flex flex-col gap-4">
                        <div className="grid min-w-0 gap-3 lg:grid-cols-[13.5rem_minmax(0,1fr)_14rem] xl:grid-cols-[15rem_minmax(0,1fr)_16.25rem]">
                            <DesktopCategorySidebar tiles={desktopCategories} />
                            <PromotionalCarousel banners={banners} />
                            <QuickActionCards />
                        </div>
                        {/* Phones and tablets: categories in a sideways row. */}
                        <CategoryGrid
                            tiles={mobileCategories}
                            className="rounded-xl bg-white p-2 lg:hidden"
                        />
                    </div>

                    {preview && <PreviewBanner />}

                    {!preview && (
                        <RecentlyViewed exclude={shownIds} minimum={4} />
                    )}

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
                            <Carousel label="Deals" size="products">
                                {realCards(deals)}
                            </Carousel>
                        </HomeSection>
                    )}

                    {arrivals.length > 0 ? (
                        <HomeSection
                            id="new-arrivals"
                            title="New arrivals"
                            href="/products"
                            badge={preview ? 'Preview' : undefined}
                        >
                            <Carousel label="New arrivals" size="products">
                                {arrivals}
                            </Carousel>
                        </HomeSection>
                    ) : (
                        <div id="new-arrivals">
                            <MarketplaceEmptyState />
                        </div>
                    )}

                    {!preview && madeInUganda.length > 0 && (
                        <HomeSection
                            title="Made in Uganda"
                            href="/products?feature=made-in-uganda"
                        >
                            <Carousel label="Made in Uganda" size="products">
                                {realCards(madeInUganda)}
                            </Carousel>
                        </HomeSection>
                    )}

                    {!preview && categoryGroups.length > 0 && (
                        <HomeSection
                            title="Shop by category"
                            href="/categories"
                        >
                            <CategoryGroups
                                groups={categoryGroups}
                                label="Shop by category"
                            />
                        </HomeSection>
                    )}

                    <RequestBreak requests={requests} />

                    {preview && (
                        <Link
                            href="/products"
                            className="mx-auto flex min-h-11 w-full max-w-sm items-center justify-center rounded-lg border border-brand bg-white text-sm font-semibold text-brand hover:bg-brand-light"
                        >
                            Browse real listings
                        </Link>
                    )}
                </main>
                {/* The trust bar is the top of the footer. */}
                <StorefrontFooter />
            </div>
            <PreviewNotice
                item={previewItem}
                onClose={() => setPreviewItem(null)}
            />
        </>
    );
}
