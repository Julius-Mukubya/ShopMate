import { Link } from '@inertiajs/react';
import { Info } from 'lucide-react';
import {
    ProductCardFrame,
    SaveButton,
} from '@/components/marketplace/product-card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import type { PreviewProduct } from '@/data/preview/preview-marketplace';

/** One clear statement, in place of a label on every picture. */
export function PreviewBanner() {
    return (
        <p
            role="note"
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900"
        >
            <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
                <strong>Preview.</strong> Products and shops marked “Preview”
                are illustrations to show the design. They are not for sale.
            </span>
        </p>
    );
}

/** Looks like a product card but only ever opens the preview notice. */
export function PreviewProductCard({
    product,
    onSelect,
}: {
    product: PreviewProduct;
    onSelect: (name: string) => void;
}) {
    return (
        <ProductCardFrame
            image={product.image}
            name={product.name}
            price={product.price}
            shop={product.shop}
            location={product.location}
            open={(content) => (
                <button
                    type="button"
                    onClick={() => onSelect(product.name)}
                    aria-label={`${product.name}, preview item, not for sale`}
                    className="block flex-1 text-left active:opacity-80"
                >
                    {content}
                </button>
            )}
            actions={
                <SaveButton
                    name={`${product.name} (preview)`}
                    onClick={() => onSelect(product.name)}
                />
            }
        />
    );
}

export function PreviewNotice({
    item,
    onClose,
}: {
    item: string | null;
    onClose: () => void;
}) {
    return (
        <Dialog
            open={item !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="bg-white text-ink">
                <DialogTitle>This is a preview</DialogTitle>
                <DialogDescription>
                    “{item}” is an illustration used to show the design. It is
                    not a real listing and cannot be saved or bought.
                </DialogDescription>
                <div className="grid gap-2 sm:grid-cols-2">
                    <Link
                        href="/requests"
                        className="flex min-h-11 items-center justify-center rounded-lg bg-brand text-sm font-semibold text-white"
                    >
                        Request a real product
                    </Link>
                    <Link
                        href="/products"
                        className="flex min-h-11 items-center justify-center rounded-lg border border-line text-sm font-semibold"
                    >
                        Browse real listings
                    </Link>
                </div>
            </DialogContent>
        </Dialog>
    );
}
