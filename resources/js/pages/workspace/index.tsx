import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Circle, Package, Plus, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import WorkspaceShell from '@/components/workspace-shell';
import type { WorkspaceContext } from '@/types/workspace';

type Summary = { products: number; pendingProducts: number } | null;
export default function WorkspaceOverview({ summary }: { summary: Summary }) {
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
                    <p className="mt-2 text-sm leading-relaxed text-muted-ink">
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
                        <div
                            key={item.label}
                            className="rounded-xl border border-line bg-white p-5"
                        >
                            <p className="text-sm text-muted-ink">
                                {item.label}
                            </p>
                            <p className="mt-3 text-3xl font-bold tabular-nums">
                                {item.count}
                            </p>
                        </div>
                    ))}
                </div>
            )}
            <section
                aria-labelledby="setup-heading"
                className="overflow-hidden rounded-2xl border border-line bg-white"
            >
                <div className="border-b border-line p-5 sm:p-6">
                    <h2 id="setup-heading" className="text-lg font-semibold">
                        Set up your shop
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted-ink">
                        Start with your shop, then add the products you sell.
                    </p>
                </div>
                {steps.length ? (
                    <ul className="divide-y divide-line">
                        {steps.map((step) => (
                            <li
                                key={step.name}
                                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-4 sm:p-6"
                            >
                                <div className="flex min-w-0 flex-1 gap-3">
                                    {step.complete ? (
                                        <span
                                            className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-light text-primary"
                                            aria-label="Complete"
                                        >
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    ) : (
                                        <Circle
                                            className="mt-0.5 size-6 shrink-0 text-gray-300"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-semibold">
                                            {step.name}
                                            <span className="sr-only">
                                                {step.complete
                                                    ? ', complete'
                                                    : step.complete === null &&
                                                        shop
                                                      ? ', status unavailable'
                                                      : ', not completed'}
                                            </span>
                                        </h3>
                                        <p className="mt-1 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted-ink">
                                            {step.detail}
                                        </p>
                                    </div>
                                </div>
                                {step.href && (
                                    <Link
                                        href={
                                            step.name ===
                                                'Add your first product' &&
                                            productCount === 0
                                                ? '/seller/products/create'
                                                : step.href
                                        }
                                        className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg px-2 text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                                    >
                                        {step.action}
                                        <ArrowRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="p-6 text-sm text-muted-ink">
                        Workspace details are currently unavailable. Refresh the
                        page to try again.
                    </p>
                )}
            </section>
            {workspaceContext && !shop && (
                <section className="mt-6 flex items-start gap-4 rounded-xl border border-dashed border-line p-5">
                    <Store
                        className="mt-1 size-7 shrink-0 text-gray-400"
                        aria-hidden="true"
                    />
                    <div>
                        <h2 className="font-semibold">Your shop starts here</h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-ink">
                            Choose a name and tell customers what you offer. You
                            can finish the optional details later.
                        </p>
                    </div>
                </section>
            )}
            {shop && productCount === 0 && (
                <section className="mt-6 flex items-start gap-4 rounded-xl border border-dashed border-line p-5">
                    <Package
                        className="mt-1 size-7 shrink-0 text-gray-400"
                        aria-hidden="true"
                    />
                    <div>
                        <h2 className="font-semibold">No products yet</h2>
                        <p className="mt-1 text-sm leading-relaxed text-muted-ink">
                            Add your first product when you’re ready.
                        </p>
                    </div>
                </section>
            )}
        </WorkspaceShell>
    );
}
