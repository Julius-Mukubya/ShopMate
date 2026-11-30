import { Head, router } from '@inertiajs/react';
import SupplierCard from '@/components/marketplace/supplier-card';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import { EmptyState, Pagination } from '@/lib/shop';
import type { Paginated, ShopData } from '@/lib/shop';

type Props = {
    shops: Paginated<ShopData>;
    accepting: boolean;
};

export default function SuppliersPage({ shops, accepting }: Props) {
    return (
        <StorefrontPageLayout>
            <Head title="Shops and suppliers — ShopMate" />
            <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                    Shops and suppliers
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                    Buy from a shop, or apply to resell its products and earn
                    from your markup.
                </p>
                <label className="my-4 flex items-center gap-2 text-sm text-gray-800">
                    <input
                        type="checkbox"
                        checked={accepting}
                        onChange={(event) =>
                            router.get(
                                '/suppliers',
                                event.target.checked ? { accepting: '1' } : {},
                            )
                        }
                        className="h-5 w-5"
                    />
                    Only shops open to brokers
                </label>
                {shops.data.length === 0 ? (
                    <EmptyState title="No shops yet" />
                ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {shops.data.map((shop) => (
                            <SupplierCard key={shop.id} shop={shop} />
                        ))}
                    </div>
                )}
                <Pagination page={shops} />
            </div>
        </StorefrontPageLayout>
    );
}
