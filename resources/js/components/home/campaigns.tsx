import { Link } from '@inertiajs/react';
import { BadgeCheck } from 'lucide-react';
import { campaignEnds, defaultTone, occasionTone } from '@/lib/campaigns';
import type { CampaignCardData } from '@/lib/campaigns';

/** Shop campaigns running today, such as Christmas or Black Friday offers. */
export default function CampaignCards({
    campaigns,
}: {
    campaigns: CampaignCardData[];
}) {
    return (
        // A swipe row on phones; a grid from tablets up.
        <ul className="-mx-3.5 flex snap-x [scrollbar-width:none] gap-3 overflow-x-auto px-3.5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
            {campaigns.map((campaign) => {
                const tone = occasionTone[campaign.occasion] ?? defaultTone;

                return (
                    <li
                        key={campaign.id}
                        className="w-[82%] shrink-0 snap-start sm:w-auto"
                    >
                        <Link
                            href={`/deals/${campaign.id}`}
                            className="flex h-full flex-col rounded-xl border border-line bg-white p-3 hover:border-brand"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span
                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}
                                >
                                    {campaign.occasionLabel}
                                </span>
                                <span className="text-xs font-medium text-muted-ink">
                                    {campaignEnds(campaign.endsOn)}
                                </span>
                            </div>
                            <p className="mt-2 line-clamp-2 font-bold text-ink">
                                {campaign.title}
                            </p>
                            <p className="flex items-center gap-1 text-[13px] text-muted-ink">
                                {campaign.shopName}
                                {campaign.shopVerified && (
                                    <BadgeCheck
                                        aria-label="Verified shop"
                                        className="h-3.5 w-3.5 text-brand"
                                    />
                                )}
                            </p>
                            <div className="mt-3 grid grid-cols-3 gap-1.5">
                                {campaign.previews.map((src) => (
                                    <img
                                        key={src}
                                        src={src}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        width={160}
                                        height={160}
                                        className="aspect-square w-full rounded-lg bg-gray-100 object-cover"
                                    />
                                ))}
                            </div>
                            <p className="mt-2 text-[13px] font-semibold text-brand">
                                {campaign.bestDiscount
                                    ? `Up to ${campaign.bestDiscount}% off · `
                                    : ''}
                                {campaign.productCount}{' '}
                                {campaign.productCount === 1
                                    ? 'product'
                                    : 'products'}
                            </p>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
