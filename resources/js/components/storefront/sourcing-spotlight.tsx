import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import RequestCard from '@/components/marketplace/request-card';
import { mockRequests } from '@/data/mock-requests';

export default function SourcingSpotlight() {
    const activeRequests = mockRequests
        .filter(
            (req) =>
                req.status === 'open' || req.status === 'offers_received',
        )
        .slice(0, 3);

    return (
        <section className="bg-slate-50 py-10 sm:py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-6 flex flex-col justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                            Live Buyer Sourcing Requests
                        </h2>
                        <p className="mt-1 text-sm text-gray-600 sm:text-base">
                            Can&apos;t find an item? Post your budget and let
                            verified suppliers and brokers compete with offers.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Link
                            href="/requests"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                        >
                            Post or Bid on Requests
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
                    {activeRequests.map((request) => (
                        <RequestCard key={request.id} request={request} />
                    ))}
                </div>
            </div>
        </section>
    );
}
