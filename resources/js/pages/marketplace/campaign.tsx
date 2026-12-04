import { Head, Link } from '@inertiajs/react';
import { BadgeCheck } from 'lucide-react';
import { ProductGrid } from '@/components/marketplace/product-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { campaignDates, defaultTone, occasionTone } from '@/lib/campaigns';
import type { CampaignData } from '@/lib/campaigns';
import type { ProductCardData } from '@/lib/shop';

type Props = {
    campaign: CampaignData;
    products: ProductCardData[];
};

export default function CampaignPage({ campaign, products }: Props) {
    const tone = occasionTone[campaign.occasion] ?? defaultTone;

    return (
        <>
            <Head title={`${campaign.title} — ShopMate`} />
            <StorefrontPageLayout>
                <div className="mx-auto max-w-[1440px] px-3.5 py-4 md:px-6 lg:px-8">
                    <header className="rounded-xl border border-line bg-page p-4 sm:p-6">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}
                            >
                                {campaign.occasionLabel}
                            </span>
                            <span className="text-sm text-muted-ink">
                                {campaignDates(
                                    campaign.startsOn,
                                    campaign.endsOn,
                                )}
                            </span>
                        </div>
                        <h1 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">
                            {campaign.title}
                        </h1>
                        <p className="mt-1 flex items-center gap-1 text-sm text-muted-ink">
                            By{' '}
                            <Link
                                href={`/suppliers/${campaign.shopId}`}
                                className="font-semibold text-ink underline"
                            >
                                {campaign.shopName}
                            </Link>
                            {campaign.shopVerified && (
                                <BadgeCheck
                                    aria-label="Verified shop"
                                    className="h-4 w-4 text-brand"
                                />
                            )}
                        </p>
                        {campaign.description && (
                            <p className="mt-3 max-w-2xl text-[15px] whitespace-pre-line text-ink">
                                {campaign.description}
                            </p>
                        )}
                    </header>

                    <p className="mt-4 text-sm text-muted-ink">
                        {products.length}{' '}
                        {products.length === 1 ? 'product' : 'products'}
                    </p>
                    <div className="mt-2">
                        <ProductGrid products={products} />
                    </div>
                </div>
            </StorefrontPageLayout>
        </>
    );
}
