import { Link, router } from '@inertiajs/react';
import SellerShell from '@/components/seller/seller-shell';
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
    const change = (product: Row, action: 'archive' | 'restore') =>
        router.post(
            `/seller/products/${product.id}/${action}`,
            {},
            { preserveScroll: true },
        );

    return (
        <SellerShell title="My Products" active="products">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-bold">
                    {archived ? 'Archived products' : 'My Products'}
                </h1>
                <div className="flex gap-2">
                    <Link
                        href={
                            archived
                                ? '/seller/products'
                                : '/seller/products?archived=1'
                        }
                        className={secondaryButtonClass}
                    >
                        {archived ? 'Current' : 'Archived'}
                    </Link>
                    <Link
                        href="/seller/products/create"
                        className={buttonClass}
                    >
                        Add product
                    </Link>
                </div>
            </div>

            {products.length === 0 && (
                <EmptyState
                    title={archived ? 'Nothing archived' : 'No products yet'}
                />
            )}

            <ul className="space-y-3">
                {products.map((product) => (
                    <li
                        key={product.id}
                        className="flex gap-3 rounded-xl border border-gray-200 bg-white p-3"
                    >
                        <Photo
                            src={product.image}
                            alt={product.name}
                            className="h-20 w-20 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold">{product.name}</p>
                            <p className="text-sm font-bold text-primary">
                                {money(product.price)}
                            </p>
                            <p className="text-xs text-gray-600">
                                {product.status === 'approved'
                                    ? 'Published'
                                    : label(product.status)}
                                {' · '}
                                {product.stock === null
                                    ? 'Stock not entered'
                                    : `${product.stock} available`}
                                {product.options > 0 &&
                                    ` · ${product.options} options`}
                            </p>
                            {product.moderationNote && (
                                <p className="text-xs text-red-600">
                                    {product.moderationNote}
                                </p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-2">
                                {archived ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            change(product, 'restore')
                                        }
                                        className={secondaryButtonClass}
                                    >
                                        Restore
                                    </button>
                                ) : (
                                    <>
                                        <Link
                                            href={`/seller/products/${product.id}/edit`}
                                            className={secondaryButtonClass}
                                        >
                                            Edit
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                window.confirm(
                                                    `Stop selling ${product.name}? Past orders are kept.`,
                                                ) && change(product, 'archive')
                                            }
                                            className={secondaryButtonClass}
                                        >
                                            Archive
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        </SellerShell>
    );
}
