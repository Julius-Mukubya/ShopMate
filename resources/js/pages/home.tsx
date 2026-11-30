import { Head } from '@inertiajs/react';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';
import CategoryGrid from '@/components/storefront/category-grid';
import CTASection from '@/components/storefront/cta-section';
import FeaturedCollections from '@/components/storefront/featured-collections';
import HeroSection from '@/components/storefront/hero-section';
import MarketplaceHighlights from '@/components/storefront/marketplace-highlights';
import PopularProducts from '@/components/storefront/popular-products';
import SourcingSpotlight from '@/components/storefront/sourcing-spotlight';
import VerifiedSuppliersSection from '@/components/storefront/verified-suppliers-section';
import type { ProductCardData, RequestData, ShopData } from '@/lib/shop';

type Props = {
    products: ProductCardData[];
    shops: ShopData[];
    requests: RequestData[];
};

export default function Home({ products, shops, requests }: Props) {
    return (
        <>
            <Head title="ShopMate — Uganda's Marketplace">
                <meta
                    head-key="description"
                    name="description"
                    content="Discover local products and sellers on ShopMate, Uganda's multi-vendor marketplace."
                />
            </Head>
            <div className="min-h-screen bg-white text-gray-900">
                <StorefrontHeader />
                <main>
                    <HeroSection />
                    <MarketplaceHighlights />
                    <CategoryGrid />
                    <PopularProducts products={products} />
                    <SourcingSpotlight requests={requests} />
                    <VerifiedSuppliersSection shops={shops} />
                    <FeaturedCollections />
                    <CTASection />
                </main>
                <StorefrontFooter />
            </div>
        </>
    );
}
