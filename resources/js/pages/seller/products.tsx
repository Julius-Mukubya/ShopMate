import { Link, router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { label, money, Photo } from '@/lib/shop';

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
export default function SellerProducts({
    products,
    archived,
}: {
    products: Row[];
    archived: boolean;
}) {
    const [archiveTarget, setArchiveTarget] = useState<Row | null>(null);
    const archiveTrigger = useRef<HTMLButtonElement | null>(null);
    const change = (product: Row, action: 'archive' | 'restore') =>
        router.post(
            `/seller/products/${product.id}/${action}`,
            {},
            { preserveScroll: true },
        );
    return (
        <SellerShell title="My Products" active="products">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-bold">
                    {archived ? 'Archived products' : 'My Products'}
                </h1>
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" className="min-h-11">
                        <Link
                            href={
                                archived
                                    ? '/seller/products'
                                    : '/seller/products?archived=1'
                            }
                        >
                            {archived ? 'Current' : 'Archived'}
                        </Link>
                    </Button>
                    <Button asChild className="min-h-11">
                        <Link href="/seller/products/create">Add product</Link>
                    </Button>
                </div>
            </div>
            {products.length === 0 && (
                <Alert role="status">
                    <AlertTitle>
                        <h2>
                            {archived ? 'Nothing archived' : 'No products yet'}
                        </h2>
                    </AlertTitle>
                    <AlertDescription>
                        {archived
                            ? 'Products you archive will appear here.'
                            : 'Add a product when you’re ready to start your catalog.'}
                    </AlertDescription>
                </Alert>
            )}
            <ul className="space-y-4">
                {products.map((product) => (
                    <li key={product.id}>
                        <Card className="py-4 shadow-none">
                            <CardContent className="flex gap-3 px-4 sm:gap-5">
                                <Photo
                                    src={product.image}
                                    alt={product.name}
                                    className="size-20 shrink-0 rounded-lg"
                                />
                                <div className="min-w-0 flex-1">
                                    <h2 className="font-semibold [overflow-wrap:anywhere]">
                                        {product.name}
                                    </h2>
                                    <p className="mt-1 text-sm font-bold text-primary">
                                        {money(product.price)}
                                    </p>
                                    <div className="my-2 flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant={
                                                product.status === 'approved'
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                        >
                                            {product.status === 'approved'
                                                ? 'Published'
                                                : label(product.status)}
                                        </Badge>
                                        <span className="text-xs text-muted-foreground">
                                            {product.stock === null
                                                ? 'Stock not entered'
                                                : `${product.stock} available`}
                                            {product.options > 0 &&
                                                ` · ${product.options} options`}
                                        </span>
                                    </div>
                                    {product.moderationNote && (
                                        <Alert
                                            variant="destructive"
                                            className="my-3"
                                        >
                                            <AlertDescription>
                                                {product.moderationNote}
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                        {archived ? (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="min-h-11"
                                                onClick={() =>
                                                    change(product, 'restore')
                                                }
                                            >
                                                Restore
                                            </Button>
                                        ) : (
                                            <>
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    className="min-h-11"
                                                >
                                                    <Link
                                                        href={`/seller/products/${product.id}/edit`}
                                                    >
                                                        Edit
                                                    </Link>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="min-h-11"
                                                    onClick={(event) => {
                                                        archiveTrigger.current =
                                                            event.currentTarget;
                                                        setArchiveTarget(
                                                            product,
                                                        );
                                                    }}
                                                >
                                                    Archive
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </li>
                ))}
            </ul>
            <Dialog
                open={archiveTarget !== null}
                onOpenChange={(open) => {
                    if (!open) setArchiveTarget(null);
                }}
            >
                <DialogContent
                    onCloseAutoFocus={(event) => {
                        if (archiveTrigger.current?.isConnected) {
                            event.preventDefault();
                            archiveTrigger.current.focus();
                        }
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>Archive product?</DialogTitle>
                        <DialogDescription>
                            Stop selling {archiveTarget?.name}? Past orders are
                            kept.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            type="button"
                            className="min-h-11"
                            onClick={() => setArchiveTarget(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            className="min-h-11"
                            onClick={() => {
                                if (archiveTarget)
                                    change(archiveTarget, 'archive');
                                setArchiveTarget(null);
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
