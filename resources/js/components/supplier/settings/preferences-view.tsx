import { useState } from 'react';
import {
    DemoNotice,
    fieldClass,
    Panel,
    previewToast,
    primaryButton,
} from '@/components/supplier/kit';

function Toggle({
    label,
    hint,
    defaultChecked = true,
}: {
    label: string;
    hint?: string;
    defaultChecked?: boolean;
}) {
    const [on, setOn] = useState(defaultChecked);

    return (
        <label className="flex min-h-12 items-center justify-between gap-4 py-2 text-sm">
            <span>
                <span className="block font-medium">{label}</span>
                {hint && (
                    <span className="block text-xs text-muted-ink">{hint}</span>
                )}
            </span>
            <input
                type="checkbox"
                role="switch"
                checked={on}
                onChange={(event) => setOn(event.target.checked)}
                className="h-5 w-5 shrink-0"
            />
        </label>
    );
}

export default function PreferencesView() {
    return (
        <div className="space-y-4">
            <DemoNotice>
                These preferences show what you will be able to choose. They are
                not saved yet.
            </DemoNotice>
            <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Notifications">
                    <div className="divide-y divide-line">
                        <Toggle
                            label="New orders"
                            hint="Tell me when an order arrives"
                        />
                        <Toggle
                            label="Low stock"
                            hint="Warn me before I run out"
                        />
                        <Toggle label="Broker requests" />
                        <Toggle label="Payments and payouts" />
                        <Toggle label="Messages" />
                        <Toggle
                            label="Offers and news from ShopMate"
                            defaultChecked={false}
                        />
                    </div>
                </Panel>
                <div className="space-y-4">
                    <Panel title="Payment details">
                        <label className="block text-sm font-medium">
                            Payout method
                            <select className={`${fieldClass} mt-1`}>
                                <option>MTN Mobile Money</option>
                                <option>Airtel Money</option>
                                <option>Bank account</option>
                            </select>
                        </label>
                        <label className="mt-3 block text-sm font-medium">
                            Account number
                            <input
                                defaultValue="0772 100 411"
                                className={`${fieldClass} mt-1`}
                            />
                        </label>
                    </Panel>
                    <Panel title="Delivery preferences">
                        <Toggle label="Offer delivery by boda rider" />
                        <Toggle label="Offer courier delivery upcountry" />
                        <Toggle
                            label="Allow customer pickup"
                            defaultChecked={false}
                        />
                    </Panel>
                    <Panel title="Language and privacy">
                        <label className="block text-sm font-medium">
                            Language
                            <select className={`${fieldClass} mt-1`}>
                                <option>English</option>
                                <option>Luganda</option>
                                <option>Swahili</option>
                            </select>
                        </label>
                        <Toggle label="Show my shop in search" />
                        <Toggle
                            label="Show my phone number on my shop page"
                            defaultChecked={false}
                        />
                    </Panel>
                </div>
            </div>
            <button
                type="button"
                onClick={() => previewToast('Saving preferences')}
                className={primaryButton}
            >
                Save preferences
            </button>
        </div>
    );
}
