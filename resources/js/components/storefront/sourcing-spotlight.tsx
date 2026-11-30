import { Link } from '@inertiajs/react';
import RequestCard from '@/components/marketplace/request-card';
import { buttonClass, EmptyState } from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

export default function SourcingSpotlight({
    requests,
}: {
    requests: RequestData[];
}) {
    return (
        <section className="bg-slate-50 py-6 sm:py-10">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                        Buyers are looking for
                    </h2>
                    <Link href="/requests" className={buttonClass}>
                        Request a product
                    </Link>
                </div>
                {requests.length > 0 ? (
                    <div className="grid gap-3 md:grid-cols-3">
                        {requests.map((request) => (
                            <RequestCard key={request.id} request={request} />
                        ))}
                    </div>
                ) : (
                    <EmptyState title="No open requests right now" />
                )}
            </div>
        </section>
    );
}
