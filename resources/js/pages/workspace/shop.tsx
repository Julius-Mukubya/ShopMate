import ShopDetailsForm from '@/components/shop-details-form';
import type { ShopDetails } from '@/components/shop-details-form';
import WorkspaceShell from '@/components/workspace-shell';
import type { Category } from '@/lib/shop';

export default function ShopSettings({
    shop,
    categories,
}: {
    shop: ShopDetails;
    categories: Category[];
}) {
    return (
        <WorkspaceShell title="Shop settings" active="shop">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Shop settings
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
                Make it easy for customers to get to know your business.
            </p>
            <section
                aria-labelledby="details-heading"
                className="mt-8 max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-8"
            >
                <h2 id="details-heading" className="text-lg font-semibold">
                    Shop details
                </h2>
                <p className="mt-2 mb-6 text-sm leading-relaxed text-gray-600">
                    You are the shop owner. Updating these details keeps
                    ownership and stock with your account.
                </p>
                <ShopDetailsForm shop={shop} categories={categories} />
            </section>
        </WorkspaceShell>
    );
}
