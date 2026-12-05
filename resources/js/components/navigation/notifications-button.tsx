import { Link, router, usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type Item = {
    id: string;
    title: string;
    message: string;
    url: string | null;
    read: boolean;
    at: string | null;
};

/** The bell: a marker when something is unread, and the messages when it opens. */
export default function NotificationsButton() {
    const { auth, unreadNotifications } = usePage<{
        auth: { user: unknown };
        unreadNotifications?: number;
    }>().props;
    const unread = unreadNotifications ?? 0;
    const [items, setItems] = useState<Item[] | null>(null);

    const load = async () => {
        try {
            const response = await fetch('/notifications', {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });
            const body = (await response.json()) as { items: Item[] };
            setItems(body.items);

            if (unread > 0) {
                const token = decodeURIComponent(
                    document.cookie
                        .split('; ')
                        .find((row) => row.startsWith('XSRF-TOKEN='))
                        ?.split('=')[1] ?? '',
                );
                await fetch('/notifications/read', {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': token,
                    },
                    credentials: 'same-origin',
                });
                router.reload({
                    only: ['unreadNotifications'],
                    headers: LOCAL_SPINNER,
                });
            }
        } catch {
            setItems([]);
        }
    };

    return (
        <DropdownMenu onOpenChange={(open) => open && auth.user && void load()}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={
                        unread > 0
                            ? `Notifications, ${unread} new`
                            : 'Notifications'
                    }
                    className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-page active:bg-page"
                >
                    <Bell aria-hidden="true" className="h-5.5 w-5.5" />
                    {unread > 0 && (
                        <span className="absolute top-2 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                            {unread > 9 ? '9+' : unread}
                        </span>
                    )}
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="max-h-96 w-72 overflow-y-auto bg-white p-2"
            >
                {!auth.user ? (
                    <p className="p-2 text-sm text-muted-ink">
                        <Link
                            href="/login"
                            className="font-semibold text-brand"
                        >
                            Sign in
                        </Link>{' '}
                        to see your notifications.
                    </p>
                ) : items === null ? (
                    <p className="p-2 text-sm text-muted-ink">Loading…</p>
                ) : items.length === 0 ? (
                    <div className="p-2">
                        <p className="text-sm font-semibold text-ink">
                            No notifications
                        </p>
                        <p className="mt-1 text-sm text-muted-ink">
                            Updates about your application will appear here.
                        </p>
                    </div>
                ) : (
                    <ul className="divide-y divide-line">
                        {items.map((item) => {
                            const body = (
                                <>
                                    <p
                                        className={`text-sm ${item.read ? 'font-medium' : 'font-bold'} text-ink`}
                                    >
                                        {item.title}
                                    </p>
                                    <p className="mt-0.5 text-sm text-muted-ink">
                                        {item.message}
                                    </p>
                                </>
                            );

                            return (
                                <li key={item.id}>
                                    {item.url ? (
                                        <Link
                                            href={item.url}
                                            className="block rounded-xl p-2 hover:bg-page"
                                        >
                                            {body}
                                        </Link>
                                    ) : (
                                        <div className="p-2">{body}</div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
