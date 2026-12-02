import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import WorkspaceShell from '@/components/workspace-shell';
import type { WorkspaceContext } from '@/types/workspace';

export default function BrokeringWorkspace() {
    const { workspaceContext } = usePage<{
        workspaceContext: WorkspaceContext;
    }>().props;
    return (
        <WorkspaceShell title="Brokering" active="brokering">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Brokering
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Your shop and broker access can live on the same ShopMate
                account.
            </p>
            <section className="mt-8 max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 sm:p-8">
                <div className="mb-5 flex size-12 items-center justify-center rounded-xl bg-accent text-primary">
                    <Handshake className="size-6" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold">
                    {workspaceContext.canBroker
                        ? 'Your broker access is active'
                        : 'Explore brokering on ShopMate'}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">
                    {workspaceContext.canBroker
                        ? 'You can keep running your own shop with this account. Browse shops to explore your supplier relationships.'
                        : 'Browse shops to find suppliers accepting broker applications. Opening your own shop does not automatically activate broker access.'}
                </p>
                <Button asChild variant="outline" className="mt-6 min-h-11">
                    <Link href="/suppliers">
                        Browse shops
                        <ArrowRight aria-hidden="true" />
                    </Link>
                </Button>
            </section>
        </WorkspaceShell>
    );
}
