import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Circle, Package, Plus, Store } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import WorkspaceShell from '@/components/workspace-shell';
import WorkspaceOrders from '@/components/workspace-orders';
import type { WorkspaceContext } from '@/types/workspace';

type Summary = { products: number; pendingProducts: number } | null;
export default function WorkspacePage({ summary }: { summary: Summary }) {
    const { url } = usePage();
    const view = new URLSearchParams(url.split('?')[1] ?? '').get('view');

    return view === 'orders' ? (
        <WorkspaceOrders />
    ) : (
        <WorkspaceOverview summary={summary} />
    );
}

function WorkspaceOverview({ summary }: { summary: Summary }) {
    const { workspaceContext } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>().props;
    const shop = workspaceContext?.shop;
    const productCount = summary?.products;
    const steps = workspaceContext
        ? [
              {
                  name: 'Create your shop',
                  detail: shop
                      ? shop.name
                      : 'Choose a shop name to get started.',
                  complete: Boolean(shop),
                  href: shop ? '/workspace/shop' : '/sell',
                  action: shop ? 'Shop settings' : 'Open my shop',
              },
              {
                  name: 'Add your first product',
                  detail: !shop
                      ? 'Open a shop first, then add a product.'
                      : productCount === undefined
                        ? 'Product information is currently unavailable.'
                        : productCount > 0
                          ? 'Your shop has products.'
                          : 'Add photos, a price, and the stock you have available.',
                  complete:
                      productCount === undefined ? null : productCount > 0,
                  href: shop ? '/seller/products' : null,
                  action:
                      productCount === 0 ? 'Add a product' : 'View products',
              },
          ]
        : [];
    return (
        <WorkspaceShell title="Overview" active="overview">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-medium text-primary">
                        My Workspace
                    </p>
                    <h1 className="mt-2 text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
                        {shop?.name ?? 'Welcome to your workspace'}
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {shop
                            ? 'Keep your shop details and products up to date.'
                            : 'Open a shop using the account you already have.'}
                    </p>
                </div>
                {shop && (
                    <Button asChild className="min-h-12">
                        <Link href="/seller/products/create">
                            <Plus aria-hidden="true" />
                            Add product
                        </Link>
                    </Button>
                )}
            </div>
            {shop && summary && (
                <div className="mb-8 grid gap-4 sm:grid-cols-2">
                    {[
                        { label: 'Products', count: summary.products },
                        {
                            label: 'Awaiting review',
                            count: summary.pendingProducts,
                        },
                    ].map((item) => (
                        <Card key={item.label} className="shadow-none">
                            <CardHeader>
                                <CardDescription>{item.label}</CardDescription>
                                <CardTitle className="text-3xl leading-normal tabular-nums">
                                    {item.count}
                                </CardTitle>
                            </CardHeader>
                        </Card>
                    ))}
                </div>
            )}
            <Card
                role="region"
                aria-labelledby="setup-heading"
                className="gap-0 overflow-hidden rounded-2xl py-0 shadow-none"
            >
                <CardHeader className="p-5 sm:p-6">
                    <CardTitle>
                        <h2
                            id="setup-heading"
                            className="text-lg leading-normal"
                        >
                            Set up your shop
                        </h2>
                    </CardTitle>
                    <CardDescription>
                        Start with your shop, then add the products you sell.
                    </CardDescription>
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                    {steps.length ? (
                        <ul className="divide-y divide-border">
                            {steps.map((step) => (
                                <li
                                    key={step.name}
                                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-4 sm:p-6"
                                >
                                    <div className="flex min-w-0 flex-1 gap-3">
                                        {step.complete ? (
                                            <Badge
                                                variant="secondary"
                                                role="img"
                                                aria-label="Complete"
                                                className="mt-0.5 size-6 shrink-0 justify-center rounded-full bg-brand-light p-0 text-primary"
                                            >
                                                <Check
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </Badge>
                                        ) : (
                                            <Circle
                                                className="mt-0.5 size-6 shrink-0 text-muted-foreground/40"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-semibold">
                                                {step.name}
                                                <span className="sr-only">
                                                    {step.complete
                                                        ? ', complete'
                                                        : step.complete ===
                                                                null && shop
                                                          ? ', status unavailable'
                                                          : ', not completed'}
                                                </span>
                                            </h3>
                                            <p className="mt-1 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted-foreground">
                                                {step.detail}
                                            </p>
                                        </div>
                                    </div>
                                    {step.href && (
                                        <Button
                                            asChild
                                            variant="link"
                                            className="min-h-11 shrink-0 self-start px-2"
                                        >
                                            <Link
                                                href={
                                                    step.name ===
                                                        'Add your first product' &&
                                                    productCount === 0
                                                        ? '/seller/products/create'
                                                        : step.href
                                                }
                                            >
                                                {step.action}
                                                <ArrowRight aria-hidden="true" />
                                            </Link>
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Alert className="m-5 w-auto">
                            <AlertTitle>Workspace unavailable</AlertTitle>
                            <AlertDescription>
                                Workspace details are currently unavailable.
                                Refresh the page to try again.
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>
            </Card>
            {workspaceContext && !shop && (
                <Alert
                    role="status"
                    className="mt-6 border-dashed bg-transparent"
                >
                    <Store aria-hidden="true" />
                    <AlertTitle>
                        <h2>Your shop starts here</h2>
                    </AlertTitle>
                    <AlertDescription>
                        Choose a name and tell customers what you offer. You can
                        finish the optional details later.
                    </AlertDescription>
                </Alert>
            )}
            {shop && productCount === 0 && (
                <Alert
                    role="status"
                    className="mt-6 border-dashed bg-transparent"
                >
                    <Package aria-hidden="true" />
                    <AlertTitle>
                        <h2>No products yet</h2>
                    </AlertTitle>
                    <AlertDescription>
                        Add your first product when you’re ready.
                    </AlertDescription>
                </Alert>
            )}
        </WorkspaceShell>
    );
}
