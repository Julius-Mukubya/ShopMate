import { Link, router } from '@inertiajs/react';
import { AlertTriangle, Bell } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { centreRequest } from '@/components/supplier/centre-api';
import {
    dateTime,
    EmptyPanel,
    outlineButton,
    Panel,
} from '@/components/supplier/kit';

type Item = {
    id: string;
    kind: string;
    title: string;
    message: string;
    url: string | null;
    read: boolean;
    at: string | null;
};

type Feed = {
    unread: number;
    page: number;
    hasMore: boolean;
    items: Item[];
};

/**
 * The signed-in person's notifications, newest first, with history. The Supplier Centre and the Broker Centre
 * both show this one view; it reads the same `/notifications/feed` for either.
 */
export default function NotificationsView({
    emptyText = 'You are told here about orders, requests, messages and decisions on your account.',
}: {
    emptyText?: string;
}) {
    const [items, setItems] = useState<Item[] | null>(null);
    const [unread, setUnread] = useState(0);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);

    const load = useCallback(async (next: number) => {
        try {
            const feed = await centreRequest<Feed>(
                `/notifications/feed?page=${next}`,
            );
            setItems((current) =>
                next === 1 || current === null
                    ? feed.items
                    : [
                          ...current,
                          ...feed.items.filter(
                              (item) => !current.some((c) => c.id === item.id),
                          ),
                      ],
            );
            setUnread(feed.unread);
            setPage(feed.page);
            setHasMore(feed.hasMore);
            setError(null);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'Notifications could not be loaded.',
            );
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load(1);
    }, [load]);

    const refreshBell = () => router.reload({ only: ['unreadNotifications'] });

    const markAll = async () => {
        try {
            await centreRequest('/notifications/read', 'POST', {});
            setItems((current) =>
                (current ?? []).map((item) => ({ ...item, read: true })),
            );
            setUnread(0);
            refreshBell();
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'Could not mark them as read.',
            );
        }
    };

    const markOne = async (item: Item) => {
        if (item.read) {
            return;
        }

        setItems((current) =>
            (current ?? []).map((row) =>
                row.id === item.id ? { ...row, read: true } : row,
            ),
        );
        setUnread((count) => Math.max(0, count - 1));

        try {
            await centreRequest(`/notifications/${item.id}/read`, 'POST', {});
            refreshBell();
        } catch {
            void load(1);
        }
    };

    const more = async () => {
        setLoadingMore(true);
        await load(page + 1);
        setLoadingMore(false);
    };

    if (error && items === null) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Notifications could not be loaded"
            >
                {error}{' '}
                <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => void load(1)}
                >
                    Try again
                </button>
            </EmptyPanel>
        );
    }

    if (items === null) {
        return (
            <p className="p-4 text-sm text-muted-ink">Loading notifications…</p>
        );
    }

    return (
        <div className="space-y-4">
            {error && (
                <p role="alert" className="text-sm font-medium text-red-700">
                    {error}
                </p>
            )}
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-ink">
                    {unread > 0 ? `${unread} unread` : 'All caught up'}
                </p>
                {unread > 0 && (
                    <button
                        type="button"
                        onClick={markAll}
                        className={outlineButton}
                    >
                        Mark all as read
                    </button>
                )}
            </div>
            {items.length === 0 ? (
                <EmptyPanel icon={Bell} title="No notifications yet">
                    {emptyText}
                </EmptyPanel>
            ) : (
                <Panel flush>
                    <ul className="divide-y divide-line">
                        {items.map((item) => {
                            const body = (
                                <span className="flex items-start gap-3">
                                    <span
                                        aria-hidden="true"
                                        className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-brand'}`}
                                    />
                                    <span className="min-w-0">
                                        <span
                                            className={`block text-sm ${item.read ? 'font-medium' : 'font-bold'}`}
                                        >
                                            {item.title}
                                            {!item.read && (
                                                <span className="sr-only">
                                                    {' '}
                                                    (unread)
                                                </span>
                                            )}
                                        </span>
                                        <span className="block text-sm text-muted-ink">
                                            {item.message}
                                        </span>
                                        {item.at && (
                                            <span className="mt-0.5 block text-xs text-muted-ink">
                                                {dateTime.format(
                                                    new Date(item.at),
                                                )}
                                            </span>
                                        )}
                                    </span>
                                </span>
                            );

                            return (
                                <li key={item.id}>
                                    {item.url ? (
                                        <Link
                                            href={item.url}
                                            onClick={() => void markOne(item)}
                                            className="block px-3 py-3 hover:bg-page sm:px-5"
                                        >
                                            {body}
                                        </Link>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => void markOne(item)}
                                            className="block w-full px-3 py-3 text-left hover:bg-page sm:px-5"
                                        >
                                            {body}
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </Panel>
            )}
            {hasMore && (
                <div className="text-center">
                    <button
                        type="button"
                        onClick={more}
                        disabled={loadingMore}
                        className={outlineButton}
                    >
                        {loadingMore ? 'Loading…' : 'Show older'}
                    </button>
                </div>
            )}
        </div>
    );
}
