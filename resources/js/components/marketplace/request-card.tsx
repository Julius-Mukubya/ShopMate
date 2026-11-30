import { Link } from '@inertiajs/react';
import { label, money } from '@/lib/shop';
import type { RequestData } from '@/lib/shop';

export default function RequestCard({ request }: { request: RequestData }) {
    return (
        <Link
            href={`/requests/${request.id}`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md"
        >
            <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-gray-900">{request.title}</h3>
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
        </Link>
    );
}
