import { Head, useForm } from '@inertiajs/react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Topic = { topic: string; label: string; inApp: boolean };

export default function NotificationChoices({ topics }: { topics: Topic[] }) {
    const form = useForm<{ topics: Record<string, boolean> }>({
        topics: Object.fromEntries(
            topics.map((topic) => [topic.topic, topic.inApp]),
        ),
    });

    return (
        <>
            <Head title="Notifications" />
            <AccountSidebarLayout breadcrumbLabel="Notifications">
                <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <Heading
                        variant="small"
                        title="Notifications"
                        description="Choose which notices appear under the bell. Email and SMS are not sent."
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
                        <ul className="divide-y divide-gray-200">
                            {topics.map((topic) => (
                                <li key={topic.topic}>
                                    <label className="flex min-h-12 items-center justify-between gap-3 text-sm">
                                        {topic.label}
                                        <input
                                            type="checkbox"
                                            checked={
                                                form.data.topics[topic.topic] ??
                                                true
                                            }
                                            onChange={(event) =>
                                                form.setData('topics', {
                                                    ...form.data.topics,
                                                    [topic.topic]:
                                                        event.target.checked,
                                                })
                                            }
                                            className="h-5 w-5"
                                        />
                                    </label>
                                </li>
                            ))}
                        </ul>
                        <div className="flex items-center gap-3">
                            <Button type="submit" disabled={form.processing}>
                                Save choices
                            </Button>
                            {form.recentlySuccessful && (
                                <span className="text-sm text-green-700">
                                    Saved.
                                </span>
                            )}
                        </div>
                    </form>
                </div>
            </AccountSidebarLayout>
        </>
    );
}
