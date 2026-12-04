import { Link, router } from '@inertiajs/react';
import { Package, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import {
    dateOnly,
    DemoNotice,
    EmptyPanel,
    MoreButton,
    Pill,
    previewToast,
    SearchField,
    SelectField,
    SourceSwitch,
    Tabs,
    useDataSource,
    useMore,
} from '@/components/supplier/kit';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import { stockOf } from '@/data/supplier/business-stats';
import { addDays, NOW, sampleProducts } from '@/data/supplier/business';
import {
    ordersIn,
    periodFor,
    productStats,
} from '@/data/supplier/business-stats';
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

type View = 'all' | 'active' | 'review' | 'low' | 'out' | 'archived';

const LOW = 5;

export default function SellerProducts({ products, archived }: Props) {
    const [archiveProduct, setArchiveProduct] = useState<Row | null>(null);
    const [archiving, setArchiving] = useState(false);
    const [source, setSource] = useDataSource();
    const [view, setView] = useState<View>(archived ? 'archived' : 'all');
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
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

    const liveList = useMemo(
        () =>
            products.filter((product) => {
                const needle = search.trim().toLowerCase();
                const stock = product.stock;

                return (
                    (!needle || product.name.toLowerCase().includes(needle)) &&
                    (view === 'all' ||
                        view === 'archived' ||
                        (view === 'active' && product.status === 'approved') ||
                        (view === 'review' && product.status !== 'approved') ||
                        (view === 'low' &&
                            stock !== null &&
                            stock > 0 &&
                            stock <= LOW) ||
                        (view === 'out' && stock === 0))
                );
            }),
        [products, search, view],
    );
    const liveMore = useMore(liveList, 12);

    const month = useMemo(
        () => productStats(ordersIn(periodFor('30d')), 30),
        [],
    );
    const sampleRows = sampleProducts.filter((item) => {
        const needle = search.trim().toLowerCase();
        const stock = stockOf(item.id);

        return (
            (!needle ||
                `${item.name} ${item.sku}`.toLowerCase().includes(needle)) &&
            (category === 'all' || item.category === category) &&
            (view === 'all'
                ? item.status !== 'archived'
                : view === 'active'
                  ? item.status === 'active'
                  : view === 'review'
                    ? item.status === 'draft' || item.status === 'review'
                    : view === 'low'
                      ? item.status === 'active' && stock.state === 'low'
                      : view === 'out'
                        ? item.status === 'active' && stock.state === 'out'
                        : item.status === 'archived')
        );
    });
    const sampleMore = useMore(sampleRows, 12);

    const tabs: { id: View; label: string }[] = [
        { id: 'all', label: 'All' },
        { id: 'active', label: 'Active' },
        {
            id: 'review',
            label: source === 'sample' ? 'Drafts and review' : 'In review',
        },
        { id: 'low', label: 'Low stock' },
        { id: 'out', label: 'Out of stock' },
        { id: 'archived', label: 'Archived' },
    ];

    const pick = (next: View) => {
        // Archived products come from the server, so that view reloads the page.
        if (source === 'live' && (next === 'archived') !== archived) {
            router.visit(
                next === 'archived'
                    ? '/seller/products?archived=1'
                    : '/seller/products',
            );

            return;
        }

        setView(next);
    };

    return (
        <SellerShell
            title={archived ? 'Archived products' : 'Products'}
            subtitle={
                source === 'live'
                    ? `${products.length} ${products.length === 1 ? 'product' : 'products'}`
                    : `${sampleProducts.length} sample products`
            }
            active="products"
        >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <SourceSwitch
                    value={source}
                    onChange={setSource}
                    liveLabel="My products"
                />
                <Link href="/seller/products/create" className={buttonClass}>
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add product
                </Link>
            </div>
            {source === 'sample' && (
                <div className="mb-4">
                    <DemoNotice>
                        These products are examples. Add or edit real products
                        from My products.
                    </DemoNotice>
                </div>
            )}

            <div className="space-y-4">
                <Tabs
                    label="Product views"
                    value={view}
                    onChange={pick}
                    tabs={tabs}
                />
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
                    <SearchField
                        value={search}
                        onChange={setSearch}
                        placeholder={
                            source === 'sample'
                                ? 'Search name or SKU'
                                : 'Search products'
                        }
                        className=""
                    />
                    {source === 'sample' && (
                        <SelectField
                            label="Category"
                            value={category}
                            onChange={setCategory}
                            options={[
                                { value: 'all', label: 'All categories' },
                                { value: 'gadget', label: 'Electronics' },
                                {
                                    value: 'home-living',
                                    label: 'Home & Living',
                                },
                                {
                                    value: 'tools-hardware',
                                    label: 'Tools & Hardware',
                                },
                            ]}
                        />
                    )}
                </div>

                {source === 'live' ? (
                    liveList.length === 0 ? (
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
                                ? 'Add your first product and we will check it before it goes live.'
                                : 'Try another view or clear the search.'}
                        </EmptyPanel>
                    ) : (
                        <>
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
                                                                change(
                                                                    product,
                                                                    'restore',
                                                                )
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
                                                                    setArchiveProduct(
                                                                        product,
                                                                    )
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
                            <MoreButton more={liveMore} />
                        </>
                    )
                ) : sampleRows.length === 0 ? (
                    <EmptyPanel icon={Package} title="No products match" />
                ) : (
                    <>
                        <div className="hidden overflow-hidden rounded-2xl border border-line bg-white lg:block">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-line bg-page/60 text-xs font-semibold tracking-wide text-muted-ink uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Product</th>
                                        <th className="px-3 py-3">Category</th>
                                        <th className="px-3 py-3 text-right">
                                            Price
                                        </th>
                                        <th className="px-3 py-3 text-right">
                                            Stock
                                        </th>
                                        <th className="px-3 py-3">Status</th>
                                        <th className="px-3 py-3 text-right">
                                            Sold, 30d
                                        </th>
                                        <th className="px-3 py-3">Brokers</th>
                                        <th className="px-3 py-3">Updated</th>
                                        <th className="px-4 py-3">
                                            <span className="sr-only">
                                                Actions
                                            </span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {sampleMore.visible.map((item) => {
                                        const stock = stockOf(item.id);
                                        const sold =
                                            month.find(
                                                (row) => row.id === item.id,
                                            )?.units ?? 0;

                                        return (
                                            <tr
                                                key={item.id}
                                                className="hover:bg-page/50"
                                            >
                                                <td className="px-4 py-2.5">
                                                    <div className="flex items-center gap-3">
                                                        <img
                                                            src={item.image}
                                                            alt=""
                                                            className="h-11 w-11 shrink-0 rounded-lg bg-page object-contain p-1"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="max-w-[14rem] truncate font-medium">
                                                                {item.name}
                                                            </p>
                                                            <p className="text-xs text-muted-ink">
                                                                SKU {item.sku}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2.5 text-muted-ink">
                                                    {item.categoryLabel}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-semibold">
                                                    {money(
                                                        item.promoPrice ??
                                                            item.price,
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    <span
                                                        className={
                                                            stock.state ===
                                                            'out'
                                                                ? 'font-semibold text-red-700'
                                                                : stock.state ===
                                                                    'low'
                                                                  ? 'font-semibold text-amber-700'
                                                                  : ''
                                                        }
                                                    >
                                                        {stock.available}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <Pill
                                                        tone={
                                                            item.status ===
                                                            'active'
                                                                ? 'green'
                                                                : item.status ===
                                                                    'archived'
                                                                  ? 'grey'
                                                                  : 'amber'
                                                        }
                                                    >
                                                        {item.status ===
                                                        'active'
                                                            ? 'Active'
                                                            : item.status ===
                                                                'draft'
                                                              ? 'Draft'
                                                              : item.status ===
                                                                  'review'
                                                                ? 'In review'
                                                                : 'Archived'}
                                                    </Pill>
                                                </td>
                                                <td className="px-3 py-2.5 text-right">
                                                    {sold}
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    {item.brokerAvailable ? (
                                                        <Pill tone="blue">
                                                            Available
                                                        </Pill>
                                                    ) : (
                                                        <span className="text-muted-ink">
                                                            Off
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted-ink">
                                                    {dateOnly.format(
                                                        addDays(
                                                            NOW,
                                                            -item.updatedDaysAgo,
                                                        ),
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            previewToast(
                                                                'Editing a sample product',
                                                            )
                                                        }
                                                        className="min-h-11 rounded-lg px-3 font-semibold text-brand hover:bg-brand-light"
                                                    >
                                                        Edit
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <ul className="space-y-3 lg:hidden">
                            {sampleMore.visible.map((item) => {
                                const stock = stockOf(item.id);

                                return (
                                    <li
                                        key={item.id}
                                        className="rounded-2xl border border-line bg-white p-3 sm:p-4"
                                    >
                                        <div className="flex gap-3">
                                            <img
                                                src={item.image}
                                                alt=""
                                                className="h-16 w-16 shrink-0 rounded-lg bg-page object-contain p-1"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-semibold">
                                                    {item.name}
                                                </p>
                                                <p className="text-xs text-muted-ink">
                                                    SKU {item.sku} ·{' '}
                                                    {item.categoryLabel}
                                                </p>
                                                <p className="mt-1 font-bold text-brand">
                                                    {money(
                                                        item.promoPrice ??
                                                            item.price,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                            <Pill
                                                tone={
                                                    item.status === 'active'
                                                        ? 'green'
                                                        : item.status ===
                                                            'archived'
                                                          ? 'grey'
                                                          : 'amber'
                                                }
                                            >
                                                {item.status === 'active'
                                                    ? 'Active'
                                                    : item.status === 'draft'
                                                      ? 'Draft'
                                                      : item.status === 'review'
                                                        ? 'In review'
                                                        : 'Archived'}
                                            </Pill>
                                            <Pill
                                                tone={
                                                    stock.state === 'ok'
                                                        ? 'green'
                                                        : stock.state === 'low'
                                                          ? 'amber'
                                                          : 'red'
                                                }
                                            >
                                                {stock.available} available
                                            </Pill>
                                            {item.brokerAvailable && (
                                                <Pill tone="blue">Brokers</Pill>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        <MoreButton more={sampleMore} />
                    </>
                )}
            </div>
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
