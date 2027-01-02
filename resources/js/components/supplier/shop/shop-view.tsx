import { useForm } from '@inertiajs/react';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
    CopyButton,
    fieldClass,
    outlineButton,
    Panel,
    primaryButton,
    Tabs,
} from '@/components/supplier/kit';
import { ShopQrPanel } from '@/components/shop-qr-panel';
import { Errors } from '@/lib/shop';

export type ShopDetails = {
    phone: string;
    email: string;
    district: string;
    town: string;
    deliveryPolicy: string;
    returnsPolicy: string;
};

/** Saves part of the shop's details; only the fields given are changed. */
function DetailsForm({
    title,
    fields,
    values,
    children,
}: {
    title: string;
    fields: (keyof ShopDetails)[];
    values: ShopDetails;
    children: (form: {
        data: Record<string, string>;
        set: (key: string, value: string) => void;
    }) => ReactNode;
}) {
    const keys: Record<keyof ShopDetails, string> = {
        phone: 'phone',
        email: 'email',
        district: 'district',
        town: 'town',
        deliveryPolicy: 'delivery_policy',
        returnsPolicy: 'returns_policy',
    };
    const form = useForm<Record<string, string>>(
        Object.fromEntries(
            fields.map((field) => [keys[field], values[field] ?? '']),
        ),
    );

    const save = (event: FormEvent) => {
        event.preventDefault();
        form.patch('/seller/store-settings', { preserveScroll: true });
    };

    return (
        <Panel title={title}>
            <form onSubmit={save} className="space-y-3">
                {children({
                    data: form.data,
                    set: (key, value) => form.setData(key, value),
                })}
                <Errors errors={form.errors} />
                <button disabled={form.processing} className={primaryButton}>
                    {form.processing ? 'Saving…' : 'Save'}
                </button>
                {form.recentlySuccessful && (
                    <p role="status" className="text-sm text-green-700">
                        Saved.
                    </p>
                )}
            </form>
        </Panel>
    );
}

/** The shop's profile, contact details, delivery and returns wording, and its public link. */
export default function ShopView({
    live,
    shopId,
    shopName,
    shopLogo,
    details,
    status,
}: {
    /** The shop form: name, category, location, description, logo and broker settings. */
    live: ReactNode;
    shopId: number | null;
    shopName: string;
    shopLogo: string | null;
    details: ShopDetails;
    status: { status: string; reason: string | null };
}) {
    const [tab, setTab] = useState<'profile' | 'contact' | 'delivery' | 'link'>(
        'profile',
    );
    const link = shopId ? `${window.location.origin}/suppliers/${shopId}` : '';
    const message = encodeURIComponent(`Visit ${shopName} on Aire: ${link}`);

    return (
        <div className="space-y-4">
            {status.status === 'paused' && (
                <p
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                    <strong>Your shop is paused.</strong> Shoppers cannot see or
                    buy your products.
                    {status.reason
                        ? ` Reason given: ${status.reason}`
                        : ''}{' '}
                    Contact support to have it opened again.
                </p>
            )}
            <Tabs
                label="My shop sections"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'profile', label: 'Profile and branding' },
                    { id: 'contact', label: 'Contact' },
                    { id: 'delivery', label: 'Delivery and returns' },
                    { id: 'link', label: 'Shop link' },
                ]}
            />

            {tab === 'profile' && <div className="max-w-xl">{live}</div>}

            {tab === 'contact' && (
                <div className="max-w-xl">
                    <DetailsForm
                        title="How shoppers and Aire reach you"
                        fields={['phone', 'email', 'district', 'town']}
                        values={details}
                    >
                        {({ data, set }) => (
                            <>
                                {(
                                    [
                                        ['phone', 'Business phone', 'tel'],
                                        ['email', 'Business email', 'email'],
                                        ['district', 'District', 'text'],
                                        ['town', 'Town or area', 'text'],
                                    ] as const
                                ).map(([key, text, type]) => (
                                    <label
                                        key={key}
                                        className="block text-sm font-medium"
                                    >
                                        {text}
                                        <input
                                            type={type}
                                            value={data[key] ?? ''}
                                            onChange={(event) =>
                                                set(key, event.target.value)
                                            }
                                            className={`${fieldClass} mt-1`}
                                        />
                                    </label>
                                ))}
                            </>
                        )}
                    </DetailsForm>
                </div>
            )}

            {tab === 'delivery' && (
                <div className="grid max-w-3xl gap-4">
                    <DetailsForm
                        title="Delivery"
                        fields={['deliveryPolicy']}
                        values={details}
                    >
                        {({ data, set }) => (
                            <label className="block text-sm font-medium">
                                Areas you deliver to, usual delivery time and
                                costs
                                <textarea
                                    rows={4}
                                    maxLength={2000}
                                    value={data.delivery_policy ?? ''}
                                    onChange={(event) =>
                                        set(
                                            'delivery_policy',
                                            event.target.value,
                                        )
                                    }
                                    className={`${fieldClass} mt-1 py-2`}
                                />
                            </label>
                        )}
                    </DetailsForm>
                    <DetailsForm
                        title="Returns"
                        fields={['returnsPolicy']}
                        values={details}
                    >
                        {({ data, set }) => (
                            <label className="block text-sm font-medium">
                                What you accept back, and how long shoppers have
                                <textarea
                                    rows={4}
                                    maxLength={2000}
                                    value={data.returns_policy ?? ''}
                                    onChange={(event) =>
                                        set(
                                            'returns_policy',
                                            event.target.value,
                                        )
                                    }
                                    className={`${fieldClass} mt-1 py-2`}
                                />
                            </label>
                        )}
                    </DetailsForm>
                </div>
            )}

            {tab === 'link' && (
                <Panel title="Your shop link">
                    {link ? (
                        <>
                            <p className="rounded-lg bg-page px-3 py-2 text-sm break-all">
                                {link}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <CopyButton text={link} />
                                <a
                                    href={`https://wa.me/?text=${message}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={outlineButton}
                                >
                                    <ExternalLink
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    WhatsApp
                                </a>
                            </div>
                            <div className="mt-4 border-t border-line pt-4">
                                <p className="mb-2 text-sm font-semibold">
                                    Your shop QR code
                                </p>
                                <ShopQrPanel
                                    url={link}
                                    shopName={shopName}
                                    logo={shopLogo}
                                />
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-muted-ink">
                            Your shop link will appear here.
                        </p>
                    )}
                </Panel>
            )}
        </div>
    );
}
