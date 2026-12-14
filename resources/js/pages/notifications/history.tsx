import { Head } from '@inertiajs/react';
import NotificationsView from '@/components/supplier/notifications/notifications-view';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

/** Every notice, newest first, for any signed-in role. */
export default function NotificationHistory() {
    return (
        <>
            <Head title="Notifications" />
            <AccountSidebarLayout breadcrumbLabel="Notifications">
                <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="text-xl font-bold">Notifications</h1>
                        <a
                            href="/settings/notifications"
                            className="text-sm font-semibold text-brand underline"
                        >
                            Notification settings
                        </a>
                    </div>
                    <NotificationsView emptyText="You will be told here about orders, payments, messages, support and decisions on your account." />
                </div>
            </AccountSidebarLayout>
        </>
    );
}
