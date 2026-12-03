import { Link } from '@inertiajs/react';
import RequestProductButton from '@/components/marketplace/request-product-dialog';
import type { RequestData } from '@/lib/shop';

/**
 * Breaks up the product rows: shoppers who scrolled this far without finding
 * what they want can ask shops for it instead of leaving.
 */
export function RequestBreak({ requests }: { requests: RequestData[] }) {
    return (
        <section
            aria-label="Request a product"
            className="flex flex-col gap-3 rounded-xl border border-brand-soft bg-brand-light p-4 md:flex-row md:items-center md:gap-5 md:p-5"
        >
            <img
                src="/images/illustrations/banners/requests.svg"
                alt=""
                width={96}
                height={72}
                loading="lazy"
                className="hidden h-18 w-24 shrink-0 object-contain md:block"
            />
            <div className="min-w-0 flex-1">
                <h2 className="text-[17px] font-bold text-ink md:text-lg">
                    Haven’t seen what you’re looking for?
                </h2>
                <p className="text-sm text-slate-600">
                    Describe it once. Shops that have it send you offers with
                    their price.
                </p>
                {requests.length > 0 && (
                    <div className="mt-2 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto text-[13px] [&::-webkit-scrollbar]:hidden">
                        <span className="shrink-0 text-slate-600">
                            Others asked for:
                        </span>
                        {requests.map((request) => (
                            <Link
                                key={request.id}
                                href={`/requests/${request.id}`}
                                className="flex h-8 max-w-56 shrink-0 items-center rounded-full border border-brand-soft bg-white px-3 text-ink hover:border-brand"
                            >
                                <span className="truncate">
                                    {request.title}
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
            <RequestProductButton className="flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
                Request a product
            </RequestProductButton>
        </section>
    );
}
