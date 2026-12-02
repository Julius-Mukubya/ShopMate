import ShopDetailsForm from '@/components/shop-details-form';
import type { ShopDetails } from '@/components/shop-details-form';
import WorkspaceShell from '@/components/workspace-shell';
import type { Category } from '@/lib/shop';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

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
            <Card
                aria-labelledby="details-heading"
                className="mt-8 max-w-2xl rounded-2xl"
            >
                <CardHeader>
                    <CardTitle>
                        <h2
                            id="details-heading"
                            className="text-lg font-semibold"
                        >
                            Shop details
                        </h2>
                    </CardTitle>
                    <CardDescription className="leading-relaxed">
                        You are the shop owner. Updating these details keeps
                        ownership and stock with your account.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <ShopDetailsForm shop={shop} categories={categories} />
                </CardContent>
            </Card>
        </WorkspaceShell>
    );
}
