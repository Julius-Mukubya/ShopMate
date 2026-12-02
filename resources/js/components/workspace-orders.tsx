import { Link, usePage } from '@inertiajs/react';
import { Info } from 'lucide-react';
import OrdersDataTable from '@/components/seller/orders-data-table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import WorkspaceShell from '@/components/workspace-shell';
import type { WorkspaceContext } from '@/types/workspace';

export default function WorkspaceOrders() {
    const { workspaceContext } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>().props;

    return (
        <WorkspaceShell title="Orders" active="orders">
            <div className="mb-6">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Orders
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Review your shop orders and find them by order number.
                </p>
            </div>
            <Alert role="status" className="mb-6">
                <Info aria-hidden="true" />
                <AlertTitle>
                    {workspaceContext?.shop
                        ? 'Order history unavailable'
                        : 'Open a shop to receive orders'}
                </AlertTitle>
                <AlertDescription>
                    {workspaceContext?.shop ? (
                        <p>
                            Your shop&apos;s order history is not connected to
                            this workspace yet. No orders can be shown or
                            exported here. This does not mean your shop has no
                            orders.
                        </p>
                    ) : (
                        <>
                            <p>
                                Use your existing account to open a shop and
                                start selling.
                            </p>
                            <Button asChild className="mt-2 min-h-11">
                                <Link href="/sell">Open my shop</Link>
                            </Button>
                        </>
                    )}
                </AlertDescription>
            </Alert>
            <OrdersDataTable orders={[]} unavailable />
        </WorkspaceShell>
    );
}
