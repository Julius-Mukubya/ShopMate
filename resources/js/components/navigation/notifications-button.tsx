import { Bell } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/** ShopMate has no notifications yet, so there is no unread marker. */
export default function NotificationsButton() {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Notifications"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-page active:bg-page"
                >
                    <Bell aria-hidden="true" className="h-5.5 w-5.5" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-white p-4">
                <p className="text-sm font-semibold text-ink">
                    No notifications
                </p>
                <p className="mt-1 text-sm text-muted-ink">
                    Notifications are not available yet. Check My orders for
                    order updates.
                </p>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
