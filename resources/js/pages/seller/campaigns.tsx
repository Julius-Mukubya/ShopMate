import { router, useForm } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import { campaignDates } from '@/lib/campaigns';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';

type CampaignRow = {
    id: number;
    title: string;
    occasion: string;
    occasionLabel: string;
    description: string | null;
    startsOn: string;
    endsOn: string;
    status: string;
    state: string;
    moderationNote: string | null;
    productIds: number[];
};

type ProductOption = {
    id: number;
    name: string;
    price: number;
    discountPercent: number | null;
    image: string | null;
    published: boolean;
};

type Props = {
    campaigns: CampaignRow[];
    products: ProductOption[];
    occasions: Record<string, string>;
    limits: { maxDays: number; maxProducts: number; today: string };
};

const stateTone: Record<string, string> = {
    approved: 'bg-green-50 text-green-800',
    pending_review: 'bg-amber-50 text-amber-800',
    rejected: 'bg-red-50 text-red-700',
};

export default function SellerCampaigns({
    campaigns,
    products,
    occasions,
    limits,
}: Props) {
    const [editing, setEditing] = useState<CampaignRow | null>(null);
    const [open, setOpen] = useState(campaigns.length === 0);

    const start = (campaign: CampaignRow | null) => {
        setEditing(campaign);
        setOpen(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <SellerShell title="Campaigns" active="campaigns">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h1 className="text-xl font-bold">Campaigns</h1>
                    <p className="text-sm text-gray-600">
                        Promote products for Christmas, Black Friday, back to
                        school and other occasions. We check each campaign
                        before shoppers see it.
                    </p>
                </div>
                {!open && (
                    <button
                        type="button"
                        onClick={() => start(null)}
                        className={buttonClass}
                    >
                        New campaign
                    </button>
                )}
            </div>

            {open && (
                <CampaignForm
                    // A fresh form for each campaign being edited.
                    key={editing?.id ?? 'new'}
                    campaign={editing}
                    products={products}
                    occasions={occasions}
                    limits={limits}
                    onDone={() => {
                        setOpen(false);
                        setEditing(null);
                    }}
                />
            )}

            {campaigns.length === 0 && !open && (
                <EmptyState title="No campaigns yet" />
            )}

            <ul className="mt-4 space-y-3">
                {campaigns.map((campaign) => (
                    <li
                        key={campaign.id}
                        className="rounded-xl border border-gray-200 bg-white p-4"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-gray-500 uppercase">
                                    {campaign.occasionLabel}
                                </p>
                                <p className="font-semibold">
                                    {campaign.title}
                                </p>
                                <p className="text-sm text-gray-600">
                                    {campaignDates(
                                        campaign.startsOn,
                                        campaign.endsOn,
                                    )}{' '}
                                    · {campaign.productIds.length}{' '}
                                    {campaign.productIds.length === 1
                                        ? 'product'
                                        : 'products'}
                                </p>
                            </div>
                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stateTone[campaign.status] ?? 'bg-gray-100 text-gray-700'}`}
                            >
                                {campaign.state}
                            </span>
                        </div>
                        {campaign.moderationNote && (
                            <p className="mt-2 text-sm text-red-600">
                                {campaign.moderationNote}
                            </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                            {campaign.endsOn >= limits.today && (
                                <button
                                    type="button"
                                    onClick={() => start(campaign)}
                                    className={secondaryButtonClass}
                                >
                                    Edit
                                </button>
                            )}
                            {campaign.state === 'Live now' && (
                                <a
                                    href={`/deals/${campaign.id}`}
                                    className={secondaryButtonClass}
                                >
                                    View page
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    window.confirm(
                                        `Remove “${campaign.title}”? Your products stay listed.`,
                                    ) &&
                                    router.delete(
                                        `/seller/campaigns/${campaign.id}`,
                                        { preserveScroll: true },
                                    )
                                }
                                className={secondaryButtonClass}
                            >
                                Remove
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </SellerShell>
    );
}

function CampaignForm({
    campaign,
    products,
    occasions,
    limits,
    onDone,
}: {
    campaign: CampaignRow | null;
    products: ProductOption[];
    occasions: Record<string, string>;
    limits: Props['limits'];
    onDone: () => void;
}) {
    const form = useForm({
        title: campaign?.title ?? '',
        occasion: campaign?.occasion ?? '',
        description: campaign?.description ?? '',
        starts_on: campaign?.startsOn ?? limits.today,
        ends_on: campaign?.endsOn ?? '',
        product_ids: campaign?.productIds ?? ([] as number[]),
    });
    const chosen = new Set(form.data.product_ids);
    const full = chosen.size >= limits.maxProducts;

    const toggle = (id: number) =>
        form.setData(
            'product_ids',
            chosen.has(id)
                ? form.data.product_ids.filter((item) => item !== id)
                : [...form.data.product_ids, id],
        );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onDone };

        if (campaign) {
            form.patch(`/seller/campaigns/${campaign.id}`, options);
        } else {
            form.post('/seller/campaigns', options);
        }
    };

    return (
        <form
            onSubmit={submit}
            className="space-y-4 rounded-xl border border-gray-200 bg-white p-4"
        >
            <h2 className="font-semibold">
                {campaign ? 'Edit campaign' : 'New campaign'}
            </h2>
            {campaign?.status === 'approved' && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    Saving changes sends the campaign for review again. It is
                    hidden from shoppers until it is approved.
                </p>
            )}
            <Errors errors={form.errors} />

            <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                    Occasion
                    <select
                        required
                        value={form.data.occasion}
                        onChange={(event) =>
                            form.setData('occasion', event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="">Choose…</option>
                        {Object.entries(occasions).map(([value, text]) => (
                            <option key={value} value={value}>
                                {text}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="block text-sm font-medium">
                    Title
                    <input
                        required
                        maxLength={80}
                        placeholder="e.g. Christmas outfits for the family"
                        value={form.data.title}
                        onChange={(event) =>
                            form.setData('title', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
                <label className="block text-sm font-medium">
                    Starts
                    <input
                        required
                        type="date"
                        min={
                            campaign && campaign.startsOn < limits.today
                                ? campaign.startsOn
                                : limits.today
                        }
                        value={form.data.starts_on}
                        onChange={(event) =>
                            form.setData('starts_on', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
                <label className="block text-sm font-medium">
                    Ends
                    <input
                        required
                        type="date"
                        min={form.data.starts_on || limits.today}
                        value={form.data.ends_on}
                        onChange={(event) =>
                            form.setData('ends_on', event.target.value)
                        }
                        className={inputClass}
                    />
                    <span className="mt-1 block text-xs font-normal text-gray-500">
                        Up to {limits.maxDays} days. Shoppers see the end date.
                    </span>
                </label>
            </div>
            <label className="block text-sm font-medium">
                Message to shoppers (optional)
                <textarea
                    maxLength={500}
                    placeholder="e.g. Free delivery within Kampala on orders over UGX 100,000."
                    value={form.data.description}
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                    className={`${inputClass} min-h-20`}
                />
            </label>

            <fieldset>
                <legend className="text-sm font-medium">
                    Products ({chosen.size} of up to {limits.maxProducts})
                </legend>
                <p className="text-xs text-gray-500">
                    To show a discount, give the product an original price on
                    its edit page.
                </p>
                {products.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-600">
                        Add products to your shop first.
                    </p>
                ) : (
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                        {products.map((product) => {
                            const on = chosen.has(product.id);

                            return (
                                <li key={product.id}>
                                    <button
                                        type="button"
                                        aria-pressed={on}
                                        disabled={!on && full}
                                        onClick={() => toggle(product.id)}
                                        className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left disabled:opacity-50 ${on ? 'border-brand bg-brand-light' : 'border-gray-200 bg-white hover:border-brand'}`}
                                    >
                                        <Photo
                                            src={product.image}
                                            alt={product.name}
                                            className="h-12 w-12 shrink-0 rounded-md"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">
                                                {product.name}
                                            </span>
                                            <span className="block text-xs text-gray-600">
                                                {money(product.price)}
                                                {product.discountPercent &&
                                                    ` · ${product.discountPercent}% off`}
                                                {!product.published &&
                                                    ' · not published yet'}
                                            </span>
                                        </span>
                                        <span
                                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? 'border-brand bg-brand text-white' : 'border-gray-300'}`}
                                        >
                                            {on && (
                                                <Check
                                                    aria-hidden="true"
                                                    className="h-3.5 w-3.5"
                                                />
                                            )}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </fieldset>

            <div className="flex flex-wrap gap-2">
                <button
                    type="submit"
                    disabled={form.processing}
                    className={buttonClass}
                >
                    {form.processing ? 'Sending…' : 'Send for review'}
                </button>
                <button
                    type="button"
                    onClick={onDone}
                    className={secondaryButtonClass}
                >
                    Cancel
                </button>
            </div>
        </form>
    );
}
