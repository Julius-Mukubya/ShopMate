import { Link } from '@inertiajs/react';
import type { ShopData } from '@/lib/shop';

export default function SupplierCard({ shop }: { shop: ShopData }) {
    return (
        <Link
            href={`/suppliers/${shop.id}`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:shadow-md"
        >
            <h3 className="font-semibold text-gray-900">{shop.name}</h3>
            <p className="mt-0.5 text-xs text-gray-600">
                {[shop.category, shop.location].filter(Boolean).join(' · ')}
            </p>
            {shop.isVerified && (
                <p className="mt-1 text-xs font-semibold text-primary">
                    ✓ Verified
                </p>
            )}
            <p className="mt-2 text-sm text-gray-700">
                {shop.productCount}{' '}
                {shop.productCount === 1 ? 'product' : 'products'}
            </p>
            {shop.isAcceptingBrokers && (
                <p className="mt-1 text-xs text-green-700">
                    Open to brokers · markup up to {shop.maxMarkupPercent}%
                </p>
            )}
        </Link>
    );
}
