import { Link } from '@inertiajs/react';
import type { Supplier } from '@/data/mock-suppliers';

type Props = {
    supplier: Supplier;
};

export default function SupplierCard({ supplier }: Props) {
    return (
        <Link
            href={`/suppliers/${supplier.id}`}
            aria-label={`View supplier details for ${supplier.name}`}
            className="group block overflow-hidden rounded-xl border border-gray-200 bg-white text-left transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
            <article className="relative aspect-[4/3] bg-gray-100">
                <img
                    src={supplier.logo}
                    alt={supplier.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                <span className="absolute top-2 right-2 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                    {supplier.commissionRate}% Commission
                </span>
                <div className="absolute right-0 bottom-0 left-0 p-4">
                    <div className="mb-1 flex items-start gap-2">
                        <h3 className="line-clamp-1 font-bold text-white transition-colors group-hover:text-gray-200">
                            {supplier.name}
                        </h3>
                        {supplier.isVerified && (
                            <svg
                                className="mt-0.5 h-4 w-4 shrink-0 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                                aria-label="Verified supplier"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                    clipRule="evenodd"
                                />
                            </svg>
                        )}
                    </div>
                    <p className="mb-1 text-xs text-gray-200 capitalize">
                        {supplier.category.replace('-', ' ')}
                    </p>
                    <div className="flex items-center gap-1">
                        <span className="text-xs text-yellow-400">★</span>
                        <span className="text-xs font-medium text-white">
                            {supplier.rating.toFixed(1)}
                        </span>
                        <span className="text-xs text-gray-300">
                            ({supplier.reviewCount.toLocaleString()})
                        </span>
                    </div>
                </div>
            </article>
        </Link>
    );
}
