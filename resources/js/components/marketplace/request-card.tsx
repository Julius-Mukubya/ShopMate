import { Link } from '@inertiajs/react';
import { categoryPhoto } from '@/lib/category-photos';
import { label, money } from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

export default function RequestCard({
    request,
    href = `/requests/${request.id}`,
}: {
    request: RequestData;
    href?: string;
}) {
    const photo = categoryPhoto(request.categoryId, 'square');

    return (
        <Link
            href={href}
            className="flex gap-3 rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md"
        >
            {/* Buyers do not add pictures, so the category's photo hints at what is wanted. */}
            {photo && (
                <img
                    src={photo}
                    alt=""
                    width={64}
                    height={64}
                    loading="lazy"
                    className="h-16 w-16 shrink-0 rounded-lg bg-gray-100 object-cover"
                />
            )}
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-900">
                        {request.title}
                    </h3>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                        {label(request.status)}
                    </span>
                </div>
                <p className="mt-1 text-xs text-gray-600">
                    {request.category} · Quantity {request.quantity}
                </p>
                <p className="mt-2 text-sm font-semibold text-primary">
                    {money(request.budgetMin)} – {money(request.budgetMax)}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                    {request.offersCount}{' '}
                    {request.offersCount === 1 ? 'offer' : 'offers'}
                    {request.createdAt && ` · Posted ${request.createdAt}`}
                </p>
            </div>
        </Link>
    );
}
