import { Head, useForm } from '@inertiajs/react';
import Heading from '@/components/heading';
import PushSettings from '@/components/push-settings';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Topic = {
    topic: string;
    label: string;
    essential: boolean;
    inApp: boolean;
    push: boolean;
};

type Choice = { in_app: boolean; push: boolean };

export default function NotificationChoices({ topics }: { topics: Topic[] }) {
    const form = useForm<{ topics: Record<string, Choice> }>({
        topics: Object.fromEntries(
            topics.map((topic) => [
                topic.topic,
                { in_app: topic.inApp, push: topic.push },
            ]),
        ),
    });

    return (
        <>
            <Head title="Notifications" />
            <AccountSidebarLayout breadcrumbLabel="Notifications">
                <div className="space-y-6">
                    <PushSettings />
                    <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                        <Heading
                            variant="small"
                            title="What you are told about"
                            description="Choose the notices you want in the app and on your devices. Notices about orders, payments, disputes, applications and support tickets always appear in the app. Email and SMS are not sent."
                        />
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.patch('/settings/notifications', {
                                    preserveScroll: true,
                                });
                            }}
                            className="space-y-4"
                        >
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-xs text-gray-500">
                                        <th className="py-2 font-medium">
                                            Topic
                                        </th>
                                        <th className="w-16 py-2 text-center font-medium">
                                            In the app
                                        </th>
                                        <th className="w-16 py-2 text-center font-medium">
                                            On devices
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {topics.map((topic) => {
                                        const choice = form.data.topics[
                                            topic.topic
                                        ] ?? { in_app: true, push: true };
                                        const set = (patch: Partial<Choice>) =>
                                            form.setData('topics', {
                                                ...form.data.topics,
                                                [topic.topic]: {
                                                    ...choice,
                                                    ...patch,
                                                },
                                            });

                                        return (
                                            <tr key={topic.topic}>
                                                <td className="py-3 pr-2">
                                                    {topic.label}
                                                </td>
                                                <td className="text-center">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`${topic.label} in the app`}
                                                        checked={choice.in_app}
                                                        disabled={
                                                            topic.essential
                                                        }
                                                        onChange={(event) =>
                                                            set({
                                                                in_app: event
                                                                    .target
                                                                    .checked,
                                                            })
                                                        }
                                                        className="h-5 w-5"
                                                    />
                                                </td>
                                                <td className="text-center">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`${topic.label} on devices`}
                                                        checked={choice.push}
                                                        onChange={(event) =>
                                                            set({
                                                                push: event
                                                                    .target
                                                                    .checked,
                                                            })
                                                        }
                                                        className="h-5 w-5"
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            <div className="flex items-center gap-3">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    Save choices
                                </Button>
                                {form.recentlySuccessful && (
                                    <span
                                        role="status"
                                        className="text-sm text-green-700"
                                    >
                                        Saved.
                                    </span>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            </AccountSidebarLayout>
        </>
    );
}
