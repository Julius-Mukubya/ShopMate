import { Link, router } from '@inertiajs/react';
import { AlertTriangle, Bell } from 'lucide-react';
import { centreRequest, useCentre } from '@/components/supplier/centre-api';
import {
    dateTime,
    EmptyPanel,
    outlineButton,
    Panel,
} from '@/components/supplier/kit';

type Data = {
    unread: number;
    items: {
        id: string;
        kind: string;
        title: string;
        message: string;
        url: string | null;
        read: boolean;
        at: string | null;
    }[];
};

/** The shop's notifications: new paid orders, low stock, product reviews, shop and application decisions. */
export default function NotificationsView() {
    const { data, error, reload } = useCentre<Data>(
        '/seller/centre/notifications',
    );

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Notifications could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return (
            <p className="p-4 text-sm text-muted-ink">Loading notifications…</p>
        );
    }

    const markRead = async () => {
        await centreRequest('/notifications/read', 'POST', {});
        await reload();
        router.reload({ only: ['unreadNotifications'] });
    };

    return (
        <div className="space-y-4">
            {data.unread > 0 && (
                <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-muted-ink">{data.unread} new</p>
                    <button
                        type="button"
                        onClick={markRead}
                        className={outlineButton}
                    >
                        Mark all as read
                    </button>
                </div>
            )}
            {data.items.length === 0 ? (
                <EmptyPanel icon={Bell} title="No notifications yet">
                    You are told here about paid orders, low stock, product
                    decisions and your shop.
                </EmptyPanel>
            ) : (
                <Panel flush>
                    <ul className="divide-y divide-line">
                        {data.items.map((item) => {
                            const body = (
                                <>
                                    <p
                                        className={`text-sm ${item.read ? 'font-medium' : 'font-bold'}`}
                                    >
                                        {item.title}
                                    </p>
                                    <p className="text-sm text-muted-ink">
                                        {item.message}
                                    </p>
                                    {item.at && (
                                        <p className="mt-0.5 text-xs text-muted-ink">
                                            {dateTime.format(new Date(item.at))}
                                        </p>
                                    )}
                                </>
                            );

                            return (
                                <li key={item.id}>
                                    {item.url ? (
                                        <Link
                                            href={item.url}
                                            className="block px-3 py-3 hover:bg-page sm:px-5"
                                        >
                                            {body}
                                        </Link>
                                    ) : (
                                        <div className="px-3 py-3 sm:px-5">
                                            {body}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </Panel>
            )}
        </div>
    );
}
