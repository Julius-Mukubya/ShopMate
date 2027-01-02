import { Link, router } from '@inertiajs/react';
import { LayoutGrid, Package, Plus, Rows3 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import { ShareProductDialog } from '@/components/share-product-dialog';
import DuplicateProduct from '@/components/supplier/products/duplicate-product';
import ProductImport from '@/components/supplier/products/product-import';
import {
    EmptyPanel,
    MoreButton,
    SearchField,
    Tabs,
    useMore,
} from '@/components/supplier/kit';
import { Badge, Table } from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import {
    buttonClass,
    label,
    money,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';

type Row = {
    id: number;
    name: string;
    link: string;
    sku: string | null;
    price: number;
    image: string | null;
    status: string;
    visibility: string;
    moderationNote: string | null;
    stock: number | null;
    lowStockThreshold: number | null;
    options: number;
};

type Props = {
    shop: { name: string; logo: string | null };
    products: Row[];
    archived: boolean;
};

type View =
    | 'all'
    | 'active'
    | 'review'
    | 'low'
    | 'out'
    | 'request'
    | 'archived';

/** The warning level a shop chose, or 5 when it chose none. */
const lowLevel = (product: Row) => product.lowStockThreshold ?? 5;

export default function SellerProducts({ products, archived, shop }: Props) {
    const [sharing, setSharing] = useState<Row | null>(null);
    const [view, setView] = useState<View>(archived ? 'archived' : 'all');
    const [search, setSearch] = useState('');
    // Cards or one row per product. The choice is remembered on this device.
    const [layout, setLayout] = useState<'cards' | 'table'>('cards');
    useEffect(() => {
        try {
            const saved = window.localStorage.getItem(
                'aire.seller.products.layout',
            );

            if (saved === 'table' || saved === 'cards') {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setLayout(saved);
            }
        } catch {
            // Storage can be blocked; the default layout is fine.
        }
    }, []);
    const chooseLayout = (next: 'cards' | 'table') => {
        setLayout(next);

        try {
            window.localStorage.setItem('aire.seller.products.layout', next);
        } catch {
            // Not remembered; it still changes now.
        }
    };
    const change = (product: Row, action: 'archive' | 'restore') =>
        router.post(
            `/seller/products/${product.id}/${action}`,
            {},
            { preserveScroll: true },
        );

    const state = (product: Row): [string, Tone] =>
        product.visibility === 'request_only'
            ? ['Request only', 'grey']
            : product.status === 'approved'
              ? ['Live', 'green']
              : product.status === 'incomplete'
                ? ['Incomplete', 'red']
                : product.status === 'pending_review'
                  ? ['Waiting for review', 'amber']
                  : product.status === 'rejected'
                    ? ['Needs changes', 'red']
                    : [label(product.status), 'grey'];

    const liveList = useMemo(
        () =>
            products.filter((product) => {
                const needle = search.trim().toLowerCase();
                const stock = product.stock;

                const privateProduct = product.visibility !== 'public';

                // Products made for one request are kept apart from the shop's own range.
                if (!archived && (view === 'request') !== privateProduct) {
                    return false;
                }

                return (
                    (!needle ||
                        `${product.name} ${product.sku ?? ''}`
                            .toLowerCase()
                            .includes(needle)) &&
                    (view === 'all' ||
                        view === 'archived' ||
                        (view === 'active' && product.status === 'approved') ||
                        view === 'request' ||
                        (view === 'review' && product.status !== 'approved') ||
                        (view === 'low' &&
                            stock !== null &&
                            stock > 0 &&
                            stock <= lowLevel(product)) ||
                        (view === 'out' && stock === 0))
                );
            }),
        [products, search, view],
    );
    const liveMore = useMore(liveList, 12);

    const tabs: { id: View; label: string }[] = [
        { id: 'all', label: 'All' },
        { id: 'active', label: 'Active' },
        { id: 'review', label: 'In review' },
        { id: 'low', label: 'Low stock' },
        { id: 'out', label: 'Out of stock' },
        { id: 'request', label: 'Request only' },
        { id: 'archived', label: 'Archived' },
    ];

    const pick = (next: View) => {
        // Archived products come from the server, so that view reloads the page.
        if ((next === 'archived') !== archived) {
            router.visit(
                next === 'archived'
                    ? '/seller/products?archived=1'
                    : '/seller/products',
            );

            return;
        }

        setView(next);
    };

    /** The buttons a product offers; `fill` stretches them across a card. */
    const actions = (product: Row, fill: boolean) => {
        const button = `${secondaryButtonClass} ${fill ? 'flex-1' : ''}`;

        return archived ? (
            <button
                type="button"
                onClick={() => change(product, 'restore')}
                className={button}
            >
                Put back on sale
            </button>
        ) : (
            <>
                <Link
                    href={`/seller/products/${product.id}/edit`}
                    className={button}
                >
                    Edit
                </Link>
                {product.status === 'approved' && (
                    <button
                        type="button"
                        onClick={() => setSharing(product)}
                        className={button}
                    >
                        Share
                    </button>
                )}
                <DuplicateProduct
                    productId={product.id}
                    hasPhotos={product.image !== null}
                    className={button}
                />
                <button
                    type="button"
                    onClick={() =>
                        window.confirm(
                            `Stop selling ${product.name}? Past orders are kept.`,
                        ) && change(product, 'archive')
                    }
                    className={button}
                >
                    Archive
                </button>
            </>
        );
    };

    const stockText = (product: Row) =>
        product.stock === null
            ? 'Not entered'
            : product.stock === 0
              ? 'Out of stock'
              : `${product.stock} in stock`;

    const tableRows = liveMore.visible.map((product) => {
        const [text, tone] = state(product);

        return [
            <div key="p" className="flex min-w-48 items-center gap-3">
                <Photo
                    src={product.image}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg"
                />
                <div className="min-w-0">
                    <p className="line-clamp-2 font-medium">{product.name}</p>
                    <p className="text-xs text-muted-ink">
                        {product.sku ? `SKU ${product.sku}` : 'No SKU'}
                        {product.options > 0 && ` · ${product.options} options`}
                    </p>
                </div>
            </div>,
            <p key="pr" className="font-bold whitespace-nowrap">
                {money(product.price)}
            </p>,
            <p
                key="s"
                className={`whitespace-nowrap ${product.stock === 0 ? 'font-medium text-red-700' : ''}`}
            >
                {stockText(product)}
            </p>,
            <div key="st" className="max-w-52">
                <Badge tone={tone}>{text}</Badge>
                {product.moderationNote && (
                    <p className="mt-1 text-xs text-red-700">
                        {product.moderationNote}
                    </p>
                )}
            </div>,
            <div key="a" className="flex flex-wrap gap-2">
                {actions(product, false)}
            </div>,
        ];
    });

    const tablePhone = liveMore.visible.map((product) => {
        const [text, tone] = state(product);

        return (
            <div key={product.id} className="space-y-3">
                <div className="flex items-start gap-3">
                    <Photo
                        src={product.image}
                        alt=""
                        className="h-14 w-14 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-medium">
                            {product.name}
                        </p>
                        <p className="text-xs text-muted-ink">
                            {product.sku ? `SKU ${product.sku} · ` : ''}
                            {stockText(product)}
                        </p>
                    </div>
                    <Badge tone={tone}>{text}</Badge>
                </div>
                <p className="font-bold">{money(product.price)}</p>
                {product.moderationNote && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                        {product.moderationNote}
                    </p>
                )}
                <div className="flex gap-2 [&>*]:flex-1">
                    {actions(product, true)}
                </div>
            </div>
        );
    });

    return (
        <SellerShell
            title={archived ? 'Archived products' : 'Products'}
            subtitle={`${products.length} ${products.length === 1 ? 'product' : 'products'}`}
            active="products"
        >
            <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
                <ProductImport />
                <Link href="/seller/products/create" className={buttonClass}>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add product
                </Link>
            </div>

            <div className="space-y-4">
                <Tabs
                    label="Product views"
                    value={view}
                    onChange={pick}
                    tabs={tabs}
                />
                <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                        <SearchField
                            value={search}
                            onChange={setSearch}
                            placeholder="Search by name or SKU"
                            className=""
                        />
                    </div>
                    <div
                        role="group"
                        aria-label="Show products as"
                        className="flex shrink-0 overflow-hidden rounded-lg border border-line bg-white"
                    >
                        {(
                            [
                                ['table', Rows3, 'Rows'],
                                ['cards', LayoutGrid, 'Cards'],
                            ] as const
                        ).map(([id, Icon, text]) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={layout === id}
                                aria-label={`Show as ${text.toLowerCase()}`}
                                title={text}
                                onClick={() => chooseLayout(id)}
                                className={`flex h-11 w-11 items-center justify-center ${layout === id ? 'bg-brand text-white' : 'text-ink hover:bg-page'}`}
                            >
                                <Icon aria-hidden="true" className="h-4 w-4" />
                            </button>
                        ))}
                    </div>
                </div>

                {liveList.length === 0 ? (
                    <EmptyPanel
                        icon={Package}
                        title={
                            archived
                                ? 'Nothing archived'
                                : products.length === 0
                                  ? 'No products yet'
                                  : 'No products match'
                        }
                    >
                        {products.length === 0 && !archived
                            ? 'Add your first product. It goes live as soon as you save it with a description, a photo and a price.'
                            : 'Try another view or clear the search.'}
                    </EmptyPanel>
                ) : (
                    <>
                        {layout === 'table' ? (
                            <Table
                                head={[
                                    'Product',
                                    'Price',
                                    'Stock',
                                    'Status',
                                    'Actions',
                                ]}
                                rows={tableRows}
                                phone={tablePhone}
                                dense
                            />
                        ) : (
                            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {liveMore.visible.map((product) => {
                                    const [text, tone] = state(product);

                                    return (
                                        <li
                                            key={product.id}
                                            className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white"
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
                                                    <Badge tone={tone}>
                                                        {text}
                                                    </Badge>
                                                </div>
                                                <p className="mt-1 text-lg font-bold text-brand">
                                                    {money(product.price)}
                                                </p>
                                                <p className="text-xs text-muted-ink">
                                                    {product.sku &&
                                                        `SKU ${product.sku} · `}
                                                    {product.stock === null
                                                        ? 'Stock not entered'
                                                        : product.stock === 0
                                                          ? 'Out of stock'
                                                          : `${product.stock} in stock`}
                                                    {product.options > 0 &&
                                                        ` · ${product.options} options`}
                                                </p>
                                                {product.status ===
                                                    'incomplete' && (
                                                    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                                        Open it, add what is
                                                        missing (a description,
                                                        a photo and a price) and
                                                        save. Then it goes live.
                                                    </p>
                                                )}
                                                {product.moderationNote && (
                                                    <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                                                        {product.moderationNote}
                                                    </p>
                                                )}
                                                {product.visibility ===
                                                    'request_only' &&
                                                    !archived && (
                                                        <p className="bg-surface mt-2 rounded-lg px-3 py-2 text-xs text-muted-ink">
                                                            Made for one
                                                            customer request.
                                                            Only the people on
                                                            that request can see
                                                            it.
                                                            <button
                                                                type="button"
                                                                className="ml-1 font-semibold text-brand underline"
                                                                onClick={() =>
                                                                    router.post(
                                                                        `/request-products/${product.id}/publish`,
                                                                        {},
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                Send for public
                                                                review
                                                            </button>
                                                        </p>
                                                    )}
                                                <div className="mt-auto flex gap-2 pt-4">
                                                    {actions(product, true)}
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        <MoreButton more={liveMore} />
                    </>
                )}
            </div>
            {sharing && (
                <ShareProductDialog
                    product={{
                        name: sharing.name,
                        priceText: money(sharing.price),
                        image: sharing.image,
                        link: sharing.link,
                        shopName: shop.name,
                        shopLogo: shop.logo,
                    }}
                    onClose={() => setSharing(null)}
                />
            )}
        </SellerShell>
    );
}
