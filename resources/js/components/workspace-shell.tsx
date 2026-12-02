import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    LayoutDashboard,
    Package,
    ShoppingBag,
    Store,
} from 'lucide-react';
import type { ReactNode } from 'react';
import WorkspaceProfileMenu from '@/components/workspace-profile-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarTrigger,
    useSidebar,
} from '@/components/ui/sidebar';
import type { WorkspaceContext } from '@/types/workspace';

type Area = 'overview' | 'shop' | 'products' | 'orders' | 'brokering';
type Props = { title: string; active: Area; children: ReactNode };

function WorkspaceFrame({ title, active, children }: Props) {
    const { workspaceContext } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>().props;
    const { setOpenMobile, isMobile, openMobile, open } = useSidebar();
    const shop = workspaceContext?.shop;
    const links = [
        {
            key: 'overview',
            label: 'Overview',
            icon: LayoutDashboard,
            href: '/workspace',
        },
        {
            key: 'products',
            label: 'Products',
            icon: Package,
            href:
                shop || workspaceContext?.canSell
                    ? '/seller/products'
                    : '/sell',
        },
        { key: 'orders', label: 'Orders', icon: ShoppingBag, href: null },
        {
            key: 'shop',
            label: 'Shop settings',
            icon: Store,
            href: shop ? '/workspace/shop' : '/sell',
        },
    ];
    const expanded = isMobile ? openMobile : open;
    return (
        <>
            <Head title={`${title} — ShopMate`} />
            <Sidebar collapsible="offcanvas" className="border-line">
                <SidebarHeader className="gap-4 p-4">
                    <div className="flex min-h-11 items-center justify-between gap-2">
                        <Link
                            href="/workspace"
                            className="flex min-h-11 items-center gap-2 rounded-md font-bold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                        >
                            <span
                                className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground"
                                aria-hidden="true"
                            >
                                S
                            </span>
                            My Workspace
                        </Link>
                        <SidebarTrigger
                            className="size-11 md:hidden"
                            aria-label="Close workspace navigation"
                        />
                    </div>
                    <Card className="min-w-0 gap-0 py-4 shadow-none">
                        <CardHeader className="gap-1 px-4">
                            <CardDescription className="text-xs">
                                Your shop
                            </CardDescription>
                            <CardTitle
                                className="truncate text-sm leading-normal"
                                title={shop?.name}
                            >
                                {shop?.name ?? 'No shop yet'}
                            </CardTitle>
                        </CardHeader>
                    </Card>
                </SidebarHeader>
                <SidebarContent>
                    <SidebarGroup className="px-3">
                        <SidebarGroupLabel>Workspace</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <nav aria-label="Workspace navigation">
                                <SidebarMenu>
                                    {links.map((item) => (
                                        <SidebarMenuItem key={item.key}>
                                            {item.href ? (
                                                <SidebarMenuButton
                                                    asChild
                                                    size="lg"
                                                    isActive={
                                                        active === item.key
                                                    }
                                                    className="rounded-lg data-[active=true]:bg-brand-light data-[active=true]:text-brand-hover"
                                                >
                                                    <Link
                                                        href={item.href}
                                                        onClick={() =>
                                                            setOpenMobile(false)
                                                        }
                                                        aria-current={
                                                            active === item.key
                                                                ? 'page'
                                                                : undefined
                                                        }
                                                    >
                                                        <item.icon aria-hidden="true" />
                                                        <span>
                                                            {item.label}
                                                        </span>
                                                    </Link>
                                                </SidebarMenuButton>
                                            ) : (
                                                <SidebarMenuButton
                                                    size="lg"
                                                    disabled
                                                    className="rounded-lg"
                                                >
                                                    <item.icon aria-hidden="true" />
                                                    <span>{item.label}</span>
                                                    <Badge
                                                        variant="secondary"
                                                        className="ml-auto text-[10px] font-normal"
                                                    >
                                                        Coming soon
                                                    </Badge>
                                                </SidebarMenuButton>
                                            )}
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </nav>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>
                <SidebarFooter className="border-t border-line p-3">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton asChild size="lg">
                                <Link href="/">
                                    <ArrowUpRight aria-hidden="true" />
                                    <span>Shop as customer</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            </Sidebar>
            <SidebarInset className="min-w-0 bg-page">
                <header className="sticky top-0 z-20 flex min-h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-white px-3 sm:px-6">
                    <div className="flex min-w-0 items-center gap-2">
                        <SidebarTrigger
                            className="size-11 shrink-0"
                            aria-label={
                                expanded
                                    ? 'Close workspace navigation'
                                    : 'Open workspace navigation'
                            }
                            aria-expanded={expanded}
                        />
                        <Separator
                            orientation="vertical"
                            className="hidden h-5 sm:block"
                        />
                        <Link
                            href="/workspace"
                            className="hidden truncate text-sm font-semibold sm:block"
                        >
                            My Workspace
                        </Link>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                        <Button
                            asChild
                            variant="ghost"
                            className="min-h-11 px-2 text-xs text-primary sm:text-sm"
                        >
                            <Link href="/">
                                Shop as customer
                                <ArrowUpRight aria-hidden="true" />
                            </Link>
                        </Button>
                        <WorkspaceProfileMenu />
                    </div>
                </header>
                <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
                    {children}
                </div>
            </SidebarInset>
        </>
    );
}

export default function WorkspaceShell(props: Props) {
    const { sidebarOpen } = usePage<{ sidebarOpen?: boolean }>().props;
    return (
        <SidebarProvider
            className="min-w-0 bg-page"
            defaultOpen={sidebarOpen ?? true}
        >
            <WorkspaceFrame {...props} />
        </SidebarProvider>
    );
}
