import { Link } from '@inertiajs/react';
import {
    ChevronDown,
    LogOut,
    Palette,
    Settings,
    Shield,
    Store,
} from 'lucide-react';
import { useAccount } from '@/components/navigation/account-links';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useInitials } from '@/hooks/use-initials';

export default function WorkspaceProfileMenu() {
    const { user, brokerLink, canSell } = useAccount();
    const getInitials = useInitials();

    if (!user) return null;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Open workspace account menu"
                    className="flex min-h-11 items-center gap-1.5 rounded-full p-1 pr-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                    <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                            {getInitials(user.name)}
                        </AvatarFallback>
                    </Avatar>
                    <ChevronDown className="hidden h-4 w-4 text-gray-500 sm:block" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                        <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-gray-900">
                                {user.name}
                            </p>
                            {user.role && (
                                <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 capitalize">
                                    {user.role}
                                </span>
                            )}
                        </div>
                        <p className="truncate text-xs text-gray-500">
                            {user.email}
                        </p>
                    </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {canSell && (
                    <DropdownMenuItem asChild>
                        <Link
                            href="/seller/products"
                            className="flex min-h-11 w-full cursor-pointer items-center gap-2"
                        >
                            <Store className="size-4" />
                            <span>Seller Centre</span>
                        </Link>
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                    <Link
                        href={brokerLink.href}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-2"
                    >
                        <brokerLink.icon className="size-4" />
                        <span>{brokerLink.label}</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link
                        href="/"
                        className="flex w-full cursor-pointer items-center gap-2"
                    >
                        <Store className="h-4 w-4" />
                        <span>Storefront</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link
                        href="/settings/profile"
                        className="flex w-full cursor-pointer items-center gap-2"
                    >
                        <Settings className="h-4 w-4" />
                        <span>Profile Settings</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link
                        href="/settings/security"
                        className="flex w-full cursor-pointer items-center gap-2"
                    >
                        <Shield className="h-4 w-4" />
                        <span>Security & Passkeys</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link
                        href="/settings/appearance"
                        className="flex w-full cursor-pointer items-center gap-2"
                    >
                        <Palette className="h-4 w-4" />
                        <span>Appearance</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="flex w-full cursor-pointer items-center gap-2 text-red-600"
                    >
                        <LogOut className="h-4 w-4" />
                        <span>Log out</span>
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
