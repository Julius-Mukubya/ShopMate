import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { primaryButton, Panel } from '@/components/supplier/kit';

export type NotificationTopic = {
    topic: string;
    label: string;
    inApp: boolean;
};

/** Which notices you want in the app. Email and text messages are not sent. */
export default function PreferencesView({
    topics,
}: {
    topics: NotificationTopic[];
}) {
    const [values, setValues] = useState<Record<string, boolean>>(() =>
        Object.fromEntries(topics.map((item) => [item.topic, item.inApp])),
    );
    const [busy, setBusy] = useState(false);

    const save = () => {
        setBusy(true);
        router.patch(
            '/settings/notifications',
            { topics: values },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Notification choices saved.'),
                onFinish: () => setBusy(false),
            },
        );
    };

    return (
        <Panel title="Notifications in the app">
            <p className="mb-3 text-sm text-muted-ink">
                Choose which updates appear in your notifications. Email and
                text messages are not sent.
            </p>
            <ul className="divide-y divide-line">
                {topics.map((item) => (
                    <li key={item.topic}>
                        <label className="flex min-h-12 items-center justify-between gap-3 text-sm">
                            <span>{item.label}</span>
                            <input
                                type="checkbox"
                                className="h-5 w-5"
                                checked={values[item.topic] ?? true}
                                onChange={(event) =>
                                    setValues({
                                        ...values,
                                        [item.topic]: event.target.checked,
                                    })
                                }
                            />
                        </label>
                    </li>
                ))}
            </ul>
            <button
                type="button"
                onClick={save}
                disabled={busy}
                className={`${primaryButton} mt-4 disabled:opacity-50`}
            >
                {busy ? 'Saving…' : 'Save choices'}
            </button>
        </Panel>
    );
}
