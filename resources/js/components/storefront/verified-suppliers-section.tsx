import { Link } from '@inertiajs/react';
import SupplierCard from '@/components/marketplace/supplier-card';
import type { ShopData } from '@/lib/shop';

export default function VerifiedSuppliersSection({
    shops,
}: {
    shops: ShopData[];
}) {
    if (shops.length === 0) {
        return null;
    }

    return (
        <section className="py-6 sm:py-10">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                        Shops
                    </h2>
                    <Link
                        href="/suppliers"
                        className="text-sm font-semibold whitespace-nowrap underline"
                    >
                        View all
                    </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {shops.map((shop) => (
                        <SupplierCard key={shop.id} shop={shop} />
                    ))}
                </div>
            </div>
        </section>
    );
}
