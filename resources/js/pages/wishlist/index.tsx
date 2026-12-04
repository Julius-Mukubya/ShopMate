import { Head, Link, useForm } from '@inertiajs/react';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { Photo } from '@/lib/shop';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';
import { openMiniCart } from '@/hooks/use-mini-cart';

type WishlistItemRow = {
    id: number;
    productId: number;
    name: string;
    category: string;
    slug: string | null;
    price: number;
    sellerName: string;
    image: string | null;
    available: boolean;
};

type Props = {
    items: WishlistItemRow[];
};

export default function WishlistIndexPage({ items }: Props) {
    const actionForm = useForm({});
    const cartForm = useForm({ product_id: 0, quantity: 1 });

    const addToCart = (productId: number) => {
        cartForm.transform(() => ({ product_id: productId, quantity: 1 }));
        cartForm.post('/cart', {
            preserveScroll: true,
            onSuccess: () => openMiniCart(),
        });
    };

    const removeItem = (id: number) => {
        actionForm.delete(`/wishlist/${id}`, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Wishlist — ShopMate" />
            <AccountSidebarLayout breadcrumbLabel="Wishlist">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">
                            Saved & Wishlist ({items.length})
                        </h1>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Products you saved for later.
                        </p>
                    </div>
                    <Link
                        href="/products"
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
                    >
                        Browse Products
                    </Link>
                </div>

                {items.length > 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((item) => (
                            <div
                                key={item.id}
                                className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                            >
                                <div>
                                    <Photo
                                        src={item.image}
                                        alt={item.name}
                                        className="mb-3 aspect-square w-full rounded-lg"
                                    />
                                    {item.available ? (
                                        <Link
                                            href={`/product/${item.productId}`}
                                            className="block font-semibold text-gray-900 hover:underline"
                                        >
                                            {item.name}
                                        </Link>
                                    ) : (
                                        <p className="font-semibold text-gray-500">
                                            {item.name} (no longer sold)
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-gray-500">
                                        Sold by {item.sellerName}
                                    </p>
                                    <p className="mt-3 text-base font-bold text-gray-900">
                                        UGX {item.price.toLocaleString()}
                                    </p>
                                </div>
                                <div className="mt-4 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            addToCart(item.productId)
                                        }
                                        disabled={!item.available}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                                    >
                                        <ShoppingCart className="h-3.5 w-3.5" />
                                        Add to Cart
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeItem(item.id)}
                                        aria-label="Remove from wishlist"
                                        className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50 hover:text-red-600"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                        <Heart className="mx-auto h-8 w-8 text-gray-300" />
                        <p className="mt-3 text-sm text-gray-600">
                            No saved products yet.
                        </p>
                        <Link
                            href="/products"
                            className="mt-4 inline-flex rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
                        >
                            Explore Products
                        </Link>
                    </div>
                )}
            </AccountSidebarLayout>
        </>
    );
}
