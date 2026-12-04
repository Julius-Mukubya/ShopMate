import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    Circle,
    Clock,
    Package,
    Plus,
    Store,
} from 'lucide-react';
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
import type { WorkspaceContext } from '@/types/workspace';

type Summary = { products: number; pendingProducts: number } | null;
type SetupStep = {
    name: string;
    detail: string;
    complete: boolean | null;
    href?: string | null;
    action?: string;
};

export default function WorkspaceOverview({ summary }: { summary: Summary }) {
    const { workspaceContext } = usePage<{
        workspaceContext?: WorkspaceContext | null;
    }>().props;
    const shop = workspaceContext?.shop;
    const productCount = summary?.products;
    const steps: SetupStep[] = [
        {
            name: 'Create your shop',
            detail: shop ? shop.name : 'Choose a shop name to get started.',
            complete: workspaceContext ? Boolean(shop) : null,
            href: workspaceContext
                ? shop
                    ? '/workspace/shop'
                    : '/sell'
                : null,
            action: shop ? 'Shop settings' : 'Open my shop',
        },
        {
            name: 'Add logo and cover',
            detail: 'Shop image uploads will be available here.',
            complete: null,
        },
        {
            name: 'Add contact and description',
            detail: 'Public shop contact details will be available here.',
            complete: null,
        },
        {
            name: 'Set your shipping location',
            detail: 'A separate shipping location will be available in Shop settings.',
            complete: null,
        },
        {
            name: 'Set delivery fees',
            detail: 'Delivery fee settings will be available here.',
            complete: null,
        },
        {
            name: 'Add your first product',
            detail:
                productCount === undefined
                    ? 'Product information is not available yet.'
                    : productCount > 0
                      ? 'Your shop has products.'
                      : 'Add photos, a price and the stock you have available.',
            complete: productCount === undefined ? null : productCount > 0,
            href:
                shop && productCount !== undefined ? '/seller/products' : null,
            action: productCount === 0 ? 'Add a product' : 'View products',
        },
        {
            name: 'Verify your shop',
            detail: 'Shop verification will be available here once the requirements are defined.',
            complete: null,
        },
    ];
    const available = steps.filter((step) => step.complete !== null);
    const completed = available.filter((step) => step.complete).length;
    const comingSoon = steps.length - available.length;

    return (
        <WorkspaceShell title="Overview" active="overview">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
                        {shop?.name ?? 'Welcome to your workspace'}
                    </h1>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {shop
                            ? 'Keep your shop details and products up to date.'
                            : 'Open a shop using the account you already have.'}
                    </p>
                </div>
                {workspaceContext?.canSell && (
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" className="min-h-12">
                            <Link href="/seller/dashboard">
                                Seller dashboard
                            </Link>
                        </Button>
                        <Button asChild className="min-h-12">
                            <Link href="/seller/products/create">
                                <Plus aria-hidden="true" />
                                Add product
                            </Link>
                        </Button>
                    </div>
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
                        Complete the available steps. More setup options are
                        coming soon.
                    </CardDescription>
                    {available.length ? (
                        <div className="mt-3 space-y-2">
                            <p
                                className="text-sm font-medium"
                                id="setup-progress-text"
                            >
                                {completed} of {available.length} available
                                steps complete
                            </p>
                            <div
                                role="progressbar"
                                aria-label="Shop setup progress"
                                aria-valuemin={0}
                                aria-valuemax={available.length}
                                aria-valuenow={completed}
                                aria-valuetext={`${completed} of ${available.length} available steps complete`}
                                className="h-2 overflow-hidden rounded-full bg-muted"
                            >
                                <div
                                    className="h-full rounded-full bg-primary transition-[width]"
                                    style={{
                                        width: `${(completed / available.length) * 100}%`,
                                    }}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {comingSoon} more setup{' '}
                                {comingSoon === 1 ? 'step is' : 'steps are'}{' '}
                                coming soon and{' '}
                                {comingSoon === 1 ? 'is' : 'are'} not counted in
                                your progress.
                            </p>
                        </div>
                    ) : (
                        <p
                            role="status"
                            className="mt-2 text-sm text-muted-foreground"
                        >
                            Setup progress is currently unavailable.
                        </p>
                    )}
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                    <ul className="divide-y divide-border">
                        {steps.map((step) => (
                            <li
                                key={step.name}
                                aria-disabled={
                                    step.complete === null ? true : undefined
                                }
                                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-4 sm:p-6"
                            >
                                <div className="flex min-w-0 flex-1 gap-3">
                                    {step.complete === null ? (
                                        <Clock
                                            className="mt-0.5 size-6 shrink-0 text-muted-foreground/60"
                                            aria-hidden="true"
                                        />
                                    ) : step.complete ? (
                                        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-light text-primary">
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    ) : (
                                        <Circle
                                            className="mt-0.5 size-6 shrink-0 text-muted-foreground/60"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-semibold">
                                            {step.name}
                                            <span className="sr-only">
                                                {step.complete === null
                                                    ? ', coming soon'
                                                    : step.complete
                                                      ? ', complete'
                                                      : ', not completed'}
                                            </span>
                                        </h3>
                                        <p className="mt-1 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted-foreground">
                                            {step.detail}
                                        </p>
                                    </div>
                                </div>
                                {step.complete === null ? (
                                    <Badge
                                        variant="secondary"
                                        className="self-start"
                                    >
                                        Coming soon
                                    </Badge>
                                ) : (
                                    step.href && (
                                        <Button
                                            asChild
                                            variant="link"
                                            className="min-h-11 shrink-0 self-start px-2"
                                        >
                                            <Link href={step.href}>
                                                {step.action}
                                                <ArrowRight aria-hidden="true" />
                                            </Link>
                                        </Button>
                                    )
                                )}
                            </li>
                        ))}
                    </ul>
                </CardContent>
            </Card>

            {!workspaceContext && (
                <Alert role="status" className="mt-6">
                    <AlertTitle>Workspace unavailable</AlertTitle>
                    <AlertDescription>
                        Workspace details are currently unavailable. Refresh the
                        page to try again.
                    </AlertDescription>
                </Alert>
            )}
            {workspaceContext && !shop && (
                <Alert
                    role="status"
                    className="mt-6 border-dashed bg-transparent"
                >
                    <Store aria-hidden="true" />
                    <AlertTitle>No shop yet</AlertTitle>
                    <AlertDescription>
                        Choose a shop name to start selling with your existing
                        account.
                    </AlertDescription>
                </Alert>
            )}
            {shop && productCount === 0 && (
                <Alert
                    role="status"
                    className="mt-6 border-dashed bg-transparent"
                >
                    <Package aria-hidden="true" />
                    <AlertTitle>No products yet</AlertTitle>
                    <AlertDescription>
                        Add your first product when you’re ready.
                    </AlertDescription>
                </Alert>
            )}
        </WorkspaceShell>
    );
}
