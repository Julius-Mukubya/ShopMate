import { Link, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge, card, Chips } from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import {
    buttonClass,
    EmptyState,
    label,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';

type Row = {
    id: number;
    name: string;
    price: number;
    image: string | null;
    status: string;
    moderationNote: string | null;
    stock: number | null;
    options: number;
};

type Props = {
    products: Row[];
    archived: boolean;
};

export default function SellerProducts({ products, archived }: Props) {
    const [archiveProduct, setArchiveProduct] = useState<Row | null>(null);
    const [archiving, setArchiving] = useState(false);
    const change = (product: Row, action: 'archive' | 'restore') =>
        router.post(
            `/seller/products/${product.id}/${action}`,
            {},
            { preserveScroll: true },
        );

    const state = (product: Row): [string, Tone] =>
        product.status === 'approved'
            ? ['Live', 'green']
            : product.status === 'pending_review'
              ? ['Waiting for review', 'amber']
              : product.status === 'rejected'
                ? ['Needs changes', 'red']
                : [label(product.status), 'grey'];

    return (
        <SellerShell
            title={archived ? 'Archived products' : 'Products'}
            subtitle={`${products.length} ${products.length === 1 ? 'product' : 'products'}`}
            active="products"
        >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <Chips
                    value={archived ? 'archived' : 'current'}
                    onChange={(value) =>
                        router.visit(
                            value === 'archived'
                                ? '/seller/products?archived=1'
                                : '/seller/products',
                        )
                    }
                    options={[
                        { value: 'current', label: 'On sale' },
                        { value: 'archived', label: 'Archived' },
                    ]}
                />
                <Link href="/seller/products/create" className={buttonClass}>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add product
                </Link>
            </div>

            {products.length === 0 && (
                <EmptyState
                    title={archived ? 'Nothing archived' : 'No products yet'}
                >
                    {!archived &&
                        'Add your first product and we will check it before it goes live.'}
                </EmptyState>
            )}

            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => {
                    const [text, tone] = state(product);
                    return (
                        <li
                            key={product.id}
                            className={`${card} flex flex-col overflow-hidden`}
                        >
                            <Photo
                                src={product.image}
                                alt={product.name}
                                className="aspect-[4/3] w-full"
                            />
                            <div className="flex flex-1 flex-col p-4">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="line-clamp-2 font-semibold">
                                        {product.name}
                                    </p>
                                    <Badge tone={tone}>{text}</Badge>
                                </div>
                                <p className="mt-1 text-lg font-bold text-brand">
                                    {money(product.price)}
                                </p>
                                <p className="text-xs text-muted-ink">
                                    {product.stock === null
                                        ? 'Stock not entered'
                                        : product.stock === 0
                                          ? 'Out of stock'
                                          : `${product.stock} in stock`}
                                    {product.options > 0 &&
                                        ` · ${product.options} options`}
                                </p>
                                {product.moderationNote && (
                                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                                        {product.moderationNote}
                                    </p>
                                )}
                                <div className="mt-auto flex gap-2 pt-4">
                                    {archived ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                change(product, 'restore')
                                            }
                                            className={`${secondaryButtonClass} flex-1`}
                                        >
                                            Put back on sale
                                        </button>
                                    ) : (
                                        <>
                                            <Link
                                                href={`/seller/products/${product.id}/edit`}
                                                className={`${secondaryButtonClass} flex-1`}
                                            >
                                                Edit
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setArchiveProduct(product)
                                                }
                                                className={`${secondaryButtonClass} flex-1`}
                                            >
                                                Archive
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>
            <Dialog
                open={archiveProduct !== null}
                onOpenChange={(open) => {
                    if (!open && !archiving) setArchiveProduct(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            Archive {archiveProduct?.name}?
                        </DialogTitle>
                        <DialogDescription>
                            This product will be removed from sale. Past orders
                            are kept, and you can restore the product later.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={archiving}
                            onClick={() => setArchiveProduct(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={!archiveProduct || archiving}
                            onClick={() => {
                                if (!archiveProduct) return;
                                router.post(
                                    `/seller/products/${archiveProduct.id}/archive`,
                                    {},
                                    {
                                        preserveScroll: true,
                                        onStart: () => setArchiving(true),
                                        onSuccess: () =>
                                            setArchiveProduct(null),
                                        onFinish: () => setArchiving(false),
                                    },
                                );
                            }}
                        >
                            Archive product
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </SellerShell>
    );
}
