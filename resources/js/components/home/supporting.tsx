import RequestProductButton from '@/components/marketplace/request-product-dialog';

export function MarketplaceEmptyState() {
    return (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white p-4 text-center sm:flex-row sm:text-left">
            <img
                src="/images/illustrations/banners/shops.svg"
                alt=""
                width={96}
                height={72}
                className="h-18 w-24 object-contain"
            />
            <div className="flex-1">
                <p className="font-semibold text-ink">No products yet.</p>
                <p className="text-sm text-muted-ink">
                    Can’t find what you need? Request a product.
                </p>
            </div>
            <RequestProductButton className="flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                Request a product
            </RequestProductButton>
        </div>
    );
}
