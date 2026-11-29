import { Link } from '@inertiajs/react';
import type { ProductRequest } from '@/data/mock-requests';

type Props = {
    request: ProductRequest;
};

const statusConfig: Record<
    ProductRequest['status'],
    { label: string; className: string }
> = {
    open: { label: 'Open', className: 'bg-green-100 text-green-700' },
    offers_received: {
        label: 'Offers Received',
        className: 'bg-primary text-primary-foreground',
    },
    accepted: { label: 'Accepted', className: 'bg-gray-200 text-gray-900' },
    expired: { label: 'Expired', className: 'bg-gray-100 text-gray-700' },
    closed: { label: 'Closed', className: 'bg-gray-200 text-gray-600' },
};

export default function RequestCard({ request }: Props) {
    const status = statusConfig[request.status];
    const expiry = new Date(`${request.expiryDate}T23:59:59`).getTime();
    const daysRemaining = Math.ceil(
        (expiry - Date.now()) / (1000 * 60 * 60 * 24),
    );
    const image = request.images[0];

    return (
        <Link
            href={`/requests/${request.id}`}
            aria-label={`View details for ${request.title}`}
            className="group block overflow-hidden rounded-xl border border-gray-200 bg-white transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
            <article>
                <div className="relative aspect-video bg-gray-100">
                    {image && (
                        <img
                            src={image}
                            alt={request.title}
                            className="h-full w-full object-cover"
                            loading="lazy"
                        />
                    )}
                    <span
                        className={`absolute top-2 left-2 rounded px-2 py-1 text-xs font-medium ${status.className}`}
                    >
                        {status.label}
                    </span>
                    {request.offerCount > 0 && (
                        <span className="absolute top-2 right-2 rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">
                            {request.offerCount}{' '}
                            {request.offerCount === 1 ? 'offer' : 'offers'}
                        </span>
                    )}
                </div>
                <div className="p-4 sm:p-6">
                    <h3 className="mb-3 line-clamp-2 text-sm font-medium text-gray-900">
                        {request.title}
                    </h3>
                    <div className="mb-4 rounded-lg bg-gray-50 p-3">
                        <p className="mb-1 text-xs text-gray-600">
                            Budget Range
                        </p>
                        <p className="text-sm font-semibold text-gray-900">
                            UGX {request.budgetMin} - {request.budgetMax}
                        </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                        <span className="rounded bg-gray-100 px-2 py-1 capitalize">
                            {request.category.replace('-', ' ')}
                        </span>
                        <span className="font-medium">
                            {daysRemaining > 0
                                ? `${daysRemaining} days left`
                                : 'Expired'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 sm:px-6">
                    <span className="text-xs text-gray-500">
                        Posted{' '}
                        {new Date(
                            `${request.postedDate}T00:00:00`,
                        ).toLocaleDateString()}
                    </span>
                    <span className="text-xs font-semibold text-primary group-hover:underline">
                        View Details →
                    </span>
                </div>
            </article>
        </Link>
    );
}
