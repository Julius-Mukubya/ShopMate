import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import PushSettings from '@/components/push-settings';
import { primaryButton, Panel } from '@/components/supplier/kit';

export type NotificationTopic = {
    topic: string;
    label: string;
    essential: boolean;
    inApp: boolean;
    push: boolean;
};

/** Which notices you want in the app. Email and text messages are not sent. */
export default function PreferencesView({
    topics,
}: {
    topics: NotificationTopic[];
}) {
    const [values, setValues] = useState<
        Record<string, { in_app: boolean; push: boolean }>
    >(() =>
        Object.fromEntries(
            topics.map((item) => [
                item.topic,
                { in_app: item.inApp, push: item.push },
            ]),
        ),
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
        <div className="space-y-4">
            <PushSettings />
            <Panel title="What you are told about">
                <p className="mb-3 text-sm text-muted-ink">
                    Choose the notices you want in the app and on your devices.
                    Notices about orders, payments, disputes, applications and
                    support tickets always appear in the app. Email and text
                    messages are not sent.
                </p>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-left text-xs text-muted-ink">
                            <th className="py-2 font-medium">Topic</th>
                            <th className="w-16 py-2 text-center font-medium">
                                In the app
                            </th>
                            <th className="w-16 py-2 text-center font-medium">
                                On devices
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {topics.map((item) => {
                            const choice = values[item.topic] ?? {
                                in_app: true,
                                push: true,
                            };
                            const set = (patch: Partial<typeof choice>) =>
                                setValues({
                                    ...values,
                                    [item.topic]: { ...choice, ...patch },
                                });

                            return (
                                <tr key={item.topic}>
                                    <td className="py-3 pr-2">{item.label}</td>
                                    <td className="text-center">
                                        <input
                                            type="checkbox"
                                            aria-label={`${item.label} in the app`}
                                            className="h-5 w-5"
                                            checked={choice.in_app}
                                            disabled={item.essential}
                                            onChange={(event) =>
                                                set({
                                                    in_app: event.target
                                                        .checked,
                                                })
                                            }
                                        />
                                    </td>
                                    <td className="text-center">
                                        <input
                                            type="checkbox"
                                            aria-label={`${item.label} on devices`}
                                            className="h-5 w-5"
                                            checked={choice.push}
                                            onChange={(event) =>
                                                set({
                                                    push: event.target.checked,
                                                })
                                            }
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                <button
                    type="button"
                    onClick={save}
                    disabled={busy}
                    className={`${primaryButton} mt-4 disabled:opacity-50`}
                >
                    {busy ? 'Saving…' : 'Save choices'}
                </button>
            </Panel>
        </div>
    );
}
