import ShopDetailsForm from '@/components/shop-details-form';
import type { ShopDetails } from '@/components/shop-details-form';
import ShopShippingSettings from '@/components/shop-shipping-settings';
import WorkspaceShell from '@/components/workspace-shell';
import type { Category } from '@/lib/shop';
import { Button } from '@/components/ui/button';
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
                Manage your shop details, shipping zone and addresses.
            </p>
            <nav
                aria-label="Shop settings sections"
                className="mt-6 flex flex-wrap gap-2"
            >
                <Button asChild variant="outline" className="min-h-11">
                    <a href="#shop-details">Shop details</a>
                </Button>
                <Button asChild variant="outline" className="min-h-11">
                    <a href="#shipping-settings">Shipping and returns</a>
                </Button>
            </nav>
            <Card
                id="shop-details"
                aria-labelledby="details-heading"
                className="mt-8 max-w-2xl scroll-mt-24 rounded-2xl"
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
            <ShopShippingSettings />
        </WorkspaceShell>
    );
}
