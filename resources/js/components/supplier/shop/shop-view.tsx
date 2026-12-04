import { Eye, ExternalLink, ImagePlus, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    CopyButton,
    DemoNotice,
    fieldClass,
    outlineButton,
    Panel,
    previewToast,
    primaryButton,
    Tabs,
} from '@/components/supplier/kit';

const days = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
];

export default function ShopView({
    live,
    shopId,
    shopName,
}: {
    /** The real shop form: name, category, location, description, logo and broker settings. */
    live: ReactNode;
    shopId: number | null;
    shopName: string;
}) {
    const [tab, setTab] = useState<
        'profile' | 'contact' | 'delivery' | 'visibility'
    >('profile');
    const [cover, setCover] = useState<string | null>(null);
    const [visible, setVisible] = useState(true);
    const link = shopId ? `${window.location.origin}/suppliers/${shopId}` : '';
    const message = encodeURIComponent(
        `Visit ${shopName} on ShopMate: ${link}`,
    );

    return (
        <div className="space-y-4">
            <Tabs
                label="My shop sections"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'profile', label: 'Profile and branding' },
                    { id: 'contact', label: 'Contact and hours' },
                    { id: 'delivery', label: 'Delivery and returns' },
                    { id: 'visibility', label: 'Visibility and link' },
                ]}
            />

            {tab === 'profile' && (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
                    <div>{live}</div>
                    <Panel title="Cover photo" sample>
                        <div className="relative flex aspect-[3/1] items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-light to-sky-100">
                            {cover ? (
                                <img
                                    src={cover}
                                    alt="Cover photo preview"
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <ImagePlus
                                    aria-hidden="true"
                                    className="h-8 w-8 text-brand/60"
                                />
                            )}
                        </div>
                        <label className="mt-3 block text-sm font-medium">
                            Choose a cover photo
                            <input
                                type="file"
                                accept="image/*"
                                className="mt-1 block w-full text-sm"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) {
                                        setCover(URL.createObjectURL(file));
                                        previewToast('Saving a cover photo');
                                    }
                                }}
                            />
                            <span className="block text-xs font-normal text-muted-ink">
                                A wide picture works best. The preview is only
                                on your screen.
                            </span>
                        </label>
                    </Panel>
                </div>
            )}

            {tab === 'contact' && (
                <div className="space-y-4">
                    <DemoNotice>
                        These details are not saved yet. They show what the shop
                        page will ask for.
                    </DemoNotice>
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Panel title="Contact">
                            <div className="space-y-3">
                                {[
                                    ['Business phone', '+256 772 100 411'],
                                    ['WhatsApp', '+256 772 100 411'],
                                    [
                                        'Business email',
                                        'orders@nakawastyle.example',
                                    ],
                                    [
                                        'Address',
                                        'Plot 88, Jinja Road, Nakawa, Kampala',
                                    ],
                                ].map(([name, value]) => (
                                    <label
                                        key={name}
                                        className="block text-sm font-medium"
                                    >
                                        {name}
                                        <input
                                            defaultValue={value}
                                            className={`${fieldClass} mt-1`}
                                        />
                                    </label>
                                ))}
                                <button
                                    type="button"
                                    onClick={() =>
                                        previewToast('Saving contact details')
                                    }
                                    className={primaryButton}
                                >
                                    Save contact details
                                </button>
                            </div>
                        </Panel>
                        <Panel title="Operating hours">
                            <ul className="divide-y divide-line text-sm">
                                {days.map((day) => (
                                    <li
                                        key={day}
                                        className="flex items-center justify-between gap-3 py-2"
                                    >
                                        <span className="font-medium">
                                            {day}
                                        </span>
                                        <span className="text-muted-ink">
                                            {day === 'Sunday'
                                                ? 'Closed'
                                                : day === 'Saturday'
                                                  ? '9:00 – 15:00'
                                                  : '8:00 – 18:00'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                onClick={() =>
                                    previewToast('Saving operating hours')
                                }
                                className={`${outlineButton} mt-3`}
                            >
                                Edit hours
                            </button>
                        </Panel>
                    </div>
                </div>
            )}

            {tab === 'delivery' && (
                <div className="space-y-4">
                    <DemoNotice>These policies are not saved yet.</DemoNotice>
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Panel title="Delivery information">
                            <label className="block text-sm font-medium">
                                Areas you deliver to
                                <textarea
                                    rows={3}
                                    defaultValue="Kampala, Wakiso, Mukono and Entebbe by boda rider. Other districts by courier."
                                    className={`${fieldClass} mt-1 py-2`}
                                />
                            </label>
                            <label className="mt-3 block text-sm font-medium">
                                Usual delivery time
                                <input
                                    defaultValue="Within 1–2 days in Kampala, 3–5 days upcountry"
                                    className={`${fieldClass} mt-1`}
                                />
                            </label>
                        </Panel>
                        <Panel title="Return policy">
                            <label className="block text-sm font-medium">
                                What customers can return
                                <textarea
                                    rows={3}
                                    defaultValue="Faulty or wrong items can be returned within 7 days with the receipt. Items must be unused and in the original box."
                                    className={`${fieldClass} mt-1 py-2`}
                                />
                            </label>
                            <button
                                type="button"
                                onClick={() => previewToast('Saving policies')}
                                className={`${primaryButton} mt-3`}
                            >
                                Save policies
                            </button>
                        </Panel>
                    </div>
                </div>
            )}

            {tab === 'visibility' && (
                <div className="grid gap-4 lg:grid-cols-2">
                    <Panel title="Shop link">
                        {link ? (
                            <>
                                <p className="rounded-lg bg-page px-3 py-2.5 text-sm break-all">
                                    {link}
                                </p>
                                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <a
                                        href={`/suppliers/${shopId}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={outlineButton}
                                    >
                                        <Eye
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        Preview
                                    </a>
                                    <CopyButton text={link} label="Copy link" />
                                    <a
                                        href={`https://wa.me/?text=${message}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={outlineButton}
                                    >
                                        <Share2
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        WhatsApp
                                    </a>
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-2">
                                    <a
                                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={outlineButton}
                                    >
                                        <ExternalLink
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        Facebook
                                    </a>
                                    <a
                                        href={`https://twitter.com/intent/tweet?text=${message}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={outlineButton}
                                    >
                                        <ExternalLink
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        X
                                    </a>
                                </div>
                            </>
                        ) : (
                            <p className="text-sm text-muted-ink">
                                Your shop link will appear here.
                            </p>
                        )}
                    </Panel>
                    <Panel title="Who can see my shop" sample>
                        <label className="flex min-h-11 items-center gap-3 text-sm">
                            <input
                                type="checkbox"
                                checked={visible}
                                onChange={(event) => {
                                    setVisible(event.target.checked);
                                    previewToast('Changing visibility');
                                }}
                                className="h-5 w-5"
                            />
                            <span>
                                <strong className="block">
                                    Show my shop to shoppers
                                </strong>
                                <span className="text-muted-ink">
                                    Turn off to hide the shop and its products
                                    while you are away.
                                </span>
                            </span>
                        </label>
                    </Panel>
                </div>
            )}
        </div>
    );
}
