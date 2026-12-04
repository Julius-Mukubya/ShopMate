import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/** ShopMate has no notifications yet, so there is no unread marker. */
export default function NotificationsButton({
    description = 'Notifications are not available yet. Check My orders for order updates.',
}: {
    description?: string;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Notifications"
                    className="size-11 rounded-full text-ink hover:bg-page active:bg-page"
                >
                    <Bell aria-hidden="true" className="h-5.5 w-5.5" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-white p-4">
                <p className="text-sm font-semibold text-ink">Notifications</p>
                <p className="mt-1 text-sm text-muted-ink">{description}</p>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
