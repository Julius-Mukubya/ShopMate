import { Check, Image as ImageIcon, X } from 'lucide-react';
import { useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    Allocation,
    Block,
    CardLine,
    count,
    DataTable,
    day,
    Facts,
    Figure,
    Grid,
    LiveTag,
    money,
    NotYet,
    PageIntro,
    Pill,
    RecordHeader,
    Ref,
    SampleNotice,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import {
    OrderList,
    ProductThumb,
} from '@/components/admin-centre/modules/shared';
import { RankBars } from '@/components/supplier/charts';
import { Review } from '@/components/admin/live';
import {
    brokerListings,
    categoryNames,
    nameOfBroker,
    nameOfSupplier,
    productById,
    sampleProducts,
    sampleSuppliers,
    shopOfBroker,
    shopOfSupplier,
} from '@/data/admin/base';
import type { SampleProduct } from '@/data/admin/base';
import {
    reservedOf,
    sampleOrders,
    stockMovements,
} from '@/data/admin/commerce';
import {
    auditLog,
    categoryTree,
    globalAttributes,
    moderationCases,
    reviews,
} from '@/data/admin/platform';
import type { CategoryNode } from '@/data/admin/platform';

const available = (product: SampleProduct) =>
    Math.max(product.stock - reservedOf(product.id), 0);

const stockState = (product: SampleProduct) => {
    const free = available(product);

    return free === 0 ? 'out' : free <= 5 ? 'low' : 'ok';
};

const stockPill = (product: SampleProduct) => {
    const state = stockState(product);

    return state === 'out' ? (
        <Pill tone="red">Out of stock</Pill>
    ) : state === 'low' ? (
        <Pill tone="amber">Low stock</Pill>
    ) : (
        <Pill tone="green">In stock</Pill>
    );
};

/* -------------------------------------------------------------- products */

export function Products({ live, record }: ModuleProps) {
    const [tab, setTab] = useState<'queue' | 'all' | 'listings' | 'history'>(
        'queue',
    );
    const product = record ? productById(record) : undefined;

    if (product) {
        return <ProductDetail product={product} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Products"
                description="Every product, who owns the stock, who sells it, and moderation."
                tag="mixed"
            />
            <Tabs
                label="Products"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'queue',
                        label: 'Waiting for review',
                        count: live.moderationProducts.length,
                    },
                    { id: 'all', label: 'All products (sample)' },
                    { id: 'listings', label: 'Broker listings (sample)' },
                    { id: 'history', label: 'Moderation history (sample)' },
                ]}
            />
            {tab === 'queue' && (
                <div className="space-y-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                        <LiveTag /> Real listings from sellers. Approving puts
                        them live; rejecting sends your reason to the seller.
                    </p>
                    {live.moderationProducts.length === 0 ? (
                        <NotYet>
                            No products waiting. New listings appear here before
                            they go live.
                        </NotYet>
                    ) : (
                        <div className="grid gap-4 xl:grid-cols-2">
                            {live.moderationProducts.map((item) => (
                                <Review key={item.id} product={item} />
                            ))}
                        </div>
                    )}
                </div>
            )}
            {tab === 'all' && <ProductDirectory />}
            {tab === 'listings' && <ListingDirectory />}
            {tab === 'history' && (
                <>
                    <SampleNotice />
                    <DataTable
                        rows={auditLog.filter(
                            (row) => row.category === 'Product moderation',
                        )}
                        rowKey={(row) => row.id}
                        columns={[
                            {
                                id: 'at',
                                header: 'When',
                                cell: (row) => when(row.at),
                            },
                            {
                                id: 'what',
                                header: 'Decision',
                                cell: (row) => row.action,
                            },
                            {
                                id: 'product',
                                header: 'Product',
                                cell: (row) => (
                                    <Ref to="products" id={row.record.id}>
                                        {productById(row.record.id)?.name}
                                    </Ref>
                                ),
                            },
                            {
                                id: 'by',
                                header: 'By',
                                cell: (row) => row.actor,
                            },
                            {
                                id: 'why',
                                header: 'Reason',
                                cell: (row) => row.reason,
                                wide: true,
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                title={row.action}
                                meta={`${productById(row.record.id)?.name} · ${row.actor} · ${when(row.at)}`}
                            />
                        )}
                    />
                </>
            )}
        </div>
    );
}

function ProductDirectory() {
    const { go } = useCentre();

    return (
        <div className="space-y-3">
            <SampleNotice />
            <DataTable
                rows={sampleProducts}
                rowKey={(row) => row.id}
                onOpen={(row) => go('products', row.id)}
                search={(row) =>
                    `${row.name} ${row.id} ${row.sku} ${nameOfSupplier(row.supplierId)}`
                }
                searchLabel="Name, SKU or PRD-…"
                exportName="products-sample"
                bulk={[
                    { label: 'Hide from marketplace', danger: true },
                    { label: 'Ask for changes' },
                ]}
                filters={[
                    {
                        id: 'category',
                        label: 'Category',
                        options: [
                            ...new Set(
                                sampleProducts.map((row) => row.category),
                            ),
                        ].map((value) => ({
                            value,
                            label: categoryNames[value],
                        })),
                        test: (row, value) => row.category === value,
                    },
                    {
                        id: 'supplier',
                        label: 'Supplier',
                        options: sampleSuppliers.map((row) => ({
                            value: row.id,
                            label: row.business,
                        })),
                        test: (row, value) => row.supplierId === value,
                    },
                    {
                        id: 'broker',
                        label: 'Sold by broker',
                        options: [
                            ...new Set(
                                brokerListings.map((row) => row.brokerId),
                            ),
                        ].map((value) => ({
                            value,
                            label: nameOfBroker(value),
                        })),
                        test: (row, value) =>
                            brokerListings.some(
                                (listing) =>
                                    listing.productId === row.id &&
                                    listing.brokerId === value,
                            ),
                    },
                    {
                        id: 'stock',
                        label: 'Stock',
                        options: [
                            { value: 'ok', label: 'In stock' },
                            { value: 'low', label: 'Low stock' },
                            { value: 'out', label: 'Out of stock' },
                        ],
                        test: (row, value) => stockState(row) === value,
                    },
                    {
                        id: 'price',
                        label: 'Price',
                        options: [
                            { value: '0-100000', label: 'Under 100K' },
                            { value: '100000-500000', label: '100K to 500K' },
                            { value: '500000-99999999', label: 'Over 500K' },
                        ],
                        test: (row, value) => {
                            const [low, high] = value.split('-').map(Number);

                            return row.price >= low && row.price < high;
                        },
                    },
                    {
                        id: 'moderation',
                        label: 'Moderation',
                        options: [
                            'approved',
                            'pending',
                            'changes_requested',
                            'restricted',
                        ].map((value) => ({
                            value,
                            label: value.replace('_', ' '),
                        })),
                        test: (row, value) => row.moderation === value,
                    },
                ]}
                columns={[
                    {
                        id: 'name',
                        header: 'Product',
                        cell: (row) => (
                            <span className="flex items-center gap-2.5">
                                <ProductThumb product={row} />
                                <span className="min-w-0">
                                    <span className="block max-w-64 truncate font-medium">
                                        {row.name}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {row.id} · {row.sku}
                                    </span>
                                </span>
                            </span>
                        ),
                        sort: (row) => row.name,
                        csv: (row) => row.name,
                    },
                    {
                        id: 'category',
                        header: 'Category',
                        cell: (row) => categoryNames[row.category],
                        csv: (row) => categoryNames[row.category],
                        wide: true,
                    },
                    {
                        id: 'owner',
                        header: 'Inventory owner',
                        cell: (row) => nameOfSupplier(row.supplierId),
                        sort: (row) => nameOfSupplier(row.supplierId),
                        csv: (row) => nameOfSupplier(row.supplierId),
                    },
                    {
                        id: 'shops',
                        header: 'Sold in',
                        cell: (row) => {
                            const brokers = brokerListings.filter(
                                (listing) =>
                                    listing.productId === row.id &&
                                    listing.status === 'active',
                            ).length;

                            return brokers > 0
                                ? `Own shop + ${brokers} broker${brokers === 1 ? '' : 's'}`
                                : 'Own shop';
                        },
                        wide: true,
                    },
                    {
                        id: 'price',
                        header: 'Price',
                        cell: (row) => (
                            <span className="whitespace-nowrap">
                                {money(row.price)}
                            </span>
                        ),
                        sort: (row) => row.price,
                        csv: (row) => row.price,
                    },
                    {
                        id: 'stock',
                        header: 'Available',
                        cell: (row) => (
                            <span className="flex items-center gap-1.5">
                                {available(row)}
                                {stockState(row) !== 'ok' && stockPill(row)}
                            </span>
                        ),
                        sort: (row) => available(row),
                        csv: (row) => available(row),
                    },
                    {
                        id: 'moderation',
                        header: 'Status',
                        cell: (row) => (
                            <span className="flex flex-wrap gap-1">
                                <Status value={row.moderation} />
                                {row.visibility === 'hidden' && (
                                    <Status value="hidden" />
                                )}
                            </span>
                        ),
                        csv: (row) => row.moderation,
                    },
                    {
                        id: 'published',
                        header: 'Published',
                        cell: (row) => day(row.published),
                        sort: (row) => row.published ?? '',
                        csv: (row) => row.published ?? '',
                        wide: true,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        media={<ProductThumb product={row} />}
                        title={row.name}
                        meta={`${nameOfSupplier(row.supplierId)} · ${available(row)} available`}
                        right={money(row.price)}
                        badges={
                            <>
                                <Status value={row.moderation} />
                                {stockState(row) !== 'ok' && stockPill(row)}
                            </>
                        }
                    />
                )}
            />
        </div>
    );
}

function ListingDirectory() {
    const { go } = useCentre();

    return (
        <div className="space-y-3">
            <SampleNotice>
                A broker listing is the same physical product sold from the
                broker’s shop at the supplier’s price plus the broker’s markup.
                The stock is the supplier’s and is counted once.
            </SampleNotice>
            <DataTable
                rows={brokerListings}
                rowKey={(row) => row.id}
                onOpen={(row) => go('products', row.productId)}
                search={(row) =>
                    `${row.id} ${productById(row.productId)?.name} ${nameOfBroker(row.brokerId)}`
                }
                searchLabel="Product, broker or LST-…"
                exportName="broker-listings-sample"
                filters={[
                    {
                        id: 'flag',
                        label: 'Markup',
                        options: [
                            { value: 'violation', label: 'Above the limit' },
                            { value: 'ok', label: 'Within the limit' },
                        ],
                        test: (row, value) =>
                            value === 'violation'
                                ? !!row.violation
                                : !row.violation,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: ['active', 'paused', 'removed'].map(
                            (value) => ({
                                value,
                                label: value,
                            }),
                        ),
                        test: (row, value) => row.status === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Listing',
                        cell: (row) => row.id,
                        csv: (row) => row.id,
                    },
                    {
                        id: 'product',
                        header: 'Product',
                        cell: (row) => productById(row.productId)?.name,
                        csv: (row) => productById(row.productId)?.name ?? '',
                    },
                    {
                        id: 'owner',
                        header: 'Owner',
                        cell: (row) =>
                            nameOfSupplier(
                                productById(row.productId)?.supplierId,
                            ),
                        wide: true,
                    },
                    {
                        id: 'broker',
                        header: 'Selling shop',
                        cell: (row) => nameOfBroker(row.brokerId),
                        csv: (row) => nameOfBroker(row.brokerId),
                    },
                    {
                        id: 'base',
                        header: 'Supplier price',
                        cell: (row) =>
                            money(productById(row.productId)?.price ?? 0),
                        wide: true,
                    },
                    {
                        id: 'markup',
                        header: 'Markup',
                        cell: (row) => (
                            <span
                                className={
                                    row.violation
                                        ? 'font-semibold text-red-700'
                                        : ''
                                }
                            >
                                {money(row.markup)}
                            </span>
                        ),
                        sort: (row) => row.markup,
                        csv: (row) => row.markup,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => (
                            <span className="flex gap-1">
                                <Status value={row.status} />
                                {row.violation && (
                                    <Pill tone="red">Above limit</Pill>
                                )}
                            </span>
                        ),
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={productById(row.productId)?.name}
                        meta={`${nameOfBroker(row.brokerId)} · +${money(row.markup)}`}
                        badges={
                            <>
                                <Status value={row.status} />
                                {row.violation && (
                                    <Pill tone="red">Above limit</Pill>
                                )}
                            </>
                        }
                    />
                )}
            />
        </div>
    );
}

const photoSlots = [
    'front',
    'back',
    'left',
    'right',
    'top',
    'bottom',
    'detail',
];

type ProductTab =
    | 'details'
    | 'photos'
    | 'pricing'
    | 'ownership'
    | 'sales'
    | 'reviews'
    | 'reports'
    | 'history';

function ProductDetail({ product }: { product: SampleProduct }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<ProductTab>('details');
    const listings = brokerListings.filter(
        (row) => row.productId === product.id,
    );
    const orders = sampleOrders.filter((row) =>
        row.items.some((item) => item.productId === product.id),
    );
    const productReviews = reviews.filter(
        (row) => row.productId === product.id,
    );
    const reports = moderationCases.filter(
        (row) => row.target.id === product.id,
    );
    const reserved = reservedOf(product.id);
    const shop = shopOfSupplier(product.supplierId);
    const history = auditLog.filter((row) => row.record.id === product.id);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('products', null)}
                backLabel="All products"
                title={product.name}
                reference={product.id}
                subtitle={`SKU ${product.sku} · ${categoryNames[product.category]}`}
                media={<ProductThumb product={product} size="h-20 w-20" />}
                statuses={
                    <>
                        <Status value={product.moderation} />
                        <Status value={product.visibility} />
                        {stockPill(product)}
                        {product.reports > 0 && (
                            <Pill tone="red">{product.reports} reports</Pill>
                        )}
                    </>
                }
                actions={
                    <>
                        {product.moderation === 'pending' && (
                            <ActionButton
                                label="Approve"
                                variant="primary"
                                needsReason={false}
                            />
                        )}
                        <ActionButton
                            label="Ask for changes"
                            description="The supplier sees your reason and the product stays hidden until fixed."
                        />
                        {product.moderation === 'restricted' ||
                        product.visibility === 'hidden' ? (
                            <ActionButton label="Restore" variant="primary" />
                        ) : (
                            <ActionButton
                                label="Restrict"
                                variant="danger"
                                danger
                                description="Hides the product and every broker listing of it."
                            />
                        )}
                        <ActionButton
                            label="Remove as prohibited"
                            variant="danger"
                            danger
                            description="Takes the product off the marketplace for good. The supplier is told why."
                        />
                    </>
                }
            />
            <Tabs
                label="Product record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'details', label: 'Details' },
                    {
                        id: 'photos',
                        label: 'Photos',
                        count: product.photos.length,
                    },
                    { id: 'pricing', label: 'Variations and stock' },
                    {
                        id: 'ownership',
                        label: 'Ownership and listings',
                        count: listings.length,
                    },
                    { id: 'sales', label: 'Sales', count: orders.length },
                    {
                        id: 'reviews',
                        label: 'Reviews',
                        count: productReviews.length,
                    },
                    { id: 'reports', label: 'Reports', count: reports.length },
                    { id: 'history', label: 'History' },
                ]}
            />
            {tab === 'details' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Description">
                        <p className="text-sm">{product.description}</p>
                        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                            {product.specs.map(([term, value]) => (
                                <div key={term}>
                                    <dt className="text-xs text-muted-ink">
                                        {term}
                                    </dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </Block>
                    <Block title="Listing">
                        <Facts
                            columns="sm:grid-cols-2"
                            items={[
                                [
                                    'Category',
                                    `${categoryNames[product.category]} › ${product.subcategory}`,
                                ],
                                ['Dimensions and weight', product.dimensions],
                                ['Published', day(product.published)],
                                ['Last updated', when(product.updated)],
                                ['Views, 30 days', count(product.views)],
                                [
                                    'Brokers may sell it',
                                    product.brokerAllowed
                                        ? `Yes, up to ${Math.round(product.maxMarkup * 100)}% markup`
                                        : 'No',
                                ],
                            ]}
                        />
                    </Block>
                </div>
            )}
            {tab === 'photos' && (
                <Block title="Guided photos">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
                        {photoSlots.map((slot) => {
                            const has = product.photos.includes(slot);

                            return (
                                <figure
                                    key={slot}
                                    className="rounded-xl border border-line p-2"
                                >
                                    {has ? (
                                        <img
                                            src={product.image}
                                            alt={`${product.name}, ${slot}`}
                                            className="aspect-square w-full rounded-lg bg-page object-contain p-2"
                                        />
                                    ) : (
                                        <div className="flex aspect-square w-full flex-col items-center justify-center rounded-lg border border-dashed border-line bg-page text-xs text-muted-ink">
                                            <ImageIcon
                                                aria-hidden="true"
                                                className="mb-1 h-5 w-5"
                                            />
                                            Not added
                                        </div>
                                    )}
                                    <figcaption className="mt-1.5 flex items-center gap-1 text-xs font-medium capitalize">
                                        {has ? (
                                            <Check
                                                aria-hidden="true"
                                                className="h-3.5 w-3.5 text-green-600"
                                            />
                                        ) : (
                                            <X
                                                aria-hidden="true"
                                                className="h-3.5 w-3.5 text-muted-ink"
                                            />
                                        )}
                                        {slot}
                                    </figcaption>
                                </figure>
                            );
                        })}
                    </div>
                    <p className="mt-3 text-xs text-muted-ink">
                        The sample uses one illustration for every slot.
                    </p>
                </Block>
            )}
            {tab === 'pricing' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Pricing">
                        <Facts
                            columns="sm:grid-cols-2"
                            items={[
                                ['Supplier price', money(product.price)],
                                [
                                    'Highest broker price allowed',
                                    product.brokerAllowed
                                        ? money(
                                              Math.round(
                                                  product.price *
                                                      (1 + product.maxMarkup),
                                              ),
                                          )
                                        : '—',
                                ],
                            ]}
                        />
                    </Block>
                    <Block title="Stock">
                        <Facts
                            columns="sm:grid-cols-3"
                            items={[
                                ['Total', product.stock],
                                ['Reserved', reserved],
                                [
                                    'Available',
                                    Math.max(product.stock - reserved, 0),
                                ],
                            ]}
                        />
                        {product.variants.length > 0 && (
                            <ul className="mt-4 divide-y divide-line text-sm">
                                {product.variants.map((variant) => (
                                    <li
                                        key={variant.sku}
                                        className="flex justify-between py-2"
                                    >
                                        <span>
                                            {variant.label}{' '}
                                            <span className="text-xs text-muted-ink">
                                                {variant.sku}
                                            </span>
                                        </span>
                                        <span>{variant.stock} units</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Block>
                </div>
            )}
            {tab === 'ownership' && (
                <div className="space-y-5">
                    <Block title="Who owns it and who sells it">
                        <Facts
                            items={[
                                [
                                    'Inventory owner',
                                    <Ref
                                        key="o"
                                        to="suppliers"
                                        id={product.supplierId}
                                    >
                                        {nameOfSupplier(product.supplierId)}
                                    </Ref>,
                                ],
                                [
                                    'Direct listing',
                                    shop ? (
                                        <Ref key="s" to="shops" id={shop.id}>
                                            {shop.name}
                                        </Ref>
                                    ) : (
                                        '—'
                                    ),
                                ],
                                [
                                    'Fulfilled by',
                                    `${nameOfSupplier(product.supplierId)}, for every listing`,
                                ],
                                [
                                    'Shared stock',
                                    `${Math.max(product.stock - reserved, 0)} units, counted once for all ${listings.length + 1} listings`,
                                ],
                            ]}
                        />
                    </Block>
                    <Block title="Every listing of this product">
                        <ul className="divide-y divide-line text-sm">
                            <li className="flex flex-wrap items-center gap-3 py-2.5">
                                <span className="min-w-40 font-medium">
                                    {shop?.name ?? 'Supplier shop'}
                                </span>
                                <Pill tone="green">Direct</Pill>
                                <span className="ml-auto font-semibold">
                                    {money(product.price)}
                                </span>
                            </li>
                            {listings.map((listing) => (
                                <li
                                    key={listing.id}
                                    className="flex flex-wrap items-center gap-3 py-2.5"
                                >
                                    <Ref
                                        to="brokers"
                                        id={listing.brokerId}
                                        className="min-w-40"
                                    >
                                        {shopOfBroker(listing.brokerId)?.name}
                                    </Ref>
                                    <Pill tone="blue">
                                        Broker listing {listing.id}
                                    </Pill>
                                    <Status value={listing.status} />
                                    {listing.violation && (
                                        <Pill tone="red">Above limit</Pill>
                                    )}
                                    <span className="ml-auto text-right">
                                        <span className="block font-semibold">
                                            {money(
                                                product.price + listing.markup,
                                            )}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {money(product.price)} +{' '}
                                            {money(listing.markup)} markup
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Block>
                    {listings[0] && (
                        <Block
                            title={`One unit sold through ${nameOfBroker(listings[0].brokerId)}`}
                        >
                            <Allocation
                                rows={[
                                    {
                                        label: 'Customer pays',
                                        amount:
                                            product.price + listings[0].markup,
                                        strong: true,
                                    },
                                    {
                                        label: 'Supplier price, goes to the supplier',
                                        amount: product.price,
                                    },
                                    {
                                        label: 'Markup, goes to the broker',
                                        amount: listings[0].markup,
                                    },
                                ]}
                            />
                            <p className="mt-2 text-xs text-muted-ink">
                                Platform charges come out of the supplier’s
                                share once a rate is approved. See Fees and
                                Commissions.
                            </p>
                        </Block>
                    )}
                </div>
            )}
            {tab === 'sales' && <OrderList orders={orders} />}
            {tab === 'reviews' && (
                <Block title="Customer reviews">
                    {productReviews.length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            No reviews yet.
                        </p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {productReviews.map((row) => (
                                <li key={row.id} className="py-2">
                                    <span className="font-semibold">
                                        {row.rating} ★
                                    </span>{' '}
                                    {row.text} <Ref to="reviews" id={row.id} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
            {tab === 'reports' && (
                <Block title="Reported issues">
                    {reports.length === 0 ? (
                        <p className="text-sm text-muted-ink">No reports.</p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {reports.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 py-2"
                                >
                                    <Ref to="moderation" id={row.id} />{' '}
                                    {row.reason} <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
            {tab === 'history' && (
                <Block title="Publication history">
                    <Timeline
                        events={[
                            ...(product.published
                                ? [
                                      {
                                          at: product.published,
                                          text: 'Approved and published',
                                          by: 'Esther Nabirye',
                                      },
                                  ]
                                : [
                                      {
                                          at: product.updated,
                                          text: 'Sent for review',
                                          by: nameOfSupplier(
                                              product.supplierId,
                                          ),
                                      },
                                  ]),
                            ...history.map((row) => ({
                                at: row.at,
                                text: row.action,
                                by: row.actor,
                                note: row.reason,
                            })),
                            {
                                at: product.updated,
                                text: 'Details updated',
                                by: nameOfSupplier(product.supplierId),
                            },
                        ].sort((a, b) => a.at.localeCompare(b.at))}
                    />
                </Block>
            )}
        </div>
    );
}

/* ------------------------------------------------------------ categories */

export function Categories({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'tree' | 'attributes'>('tree');
    const category = record
        ? categoryTree.find((row) => row.id === record)
        : undefined;

    if (category) {
        return <CategoryDetail category={category} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Categories and attributes"
                description="The catalogue tree, what each category asks sellers for, and which categories are restricted."
                tag="sample"
                actions={
                    <ActionButton
                        label="Add category"
                        variant="primary"
                        needsReason={false}
                    />
                }
            />
            <SampleNotice>
                The storefront’s categories are set in code today. This page
                shows how they will be managed here.
            </SampleNotice>
            <Tabs
                label="Catalogue"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'tree',
                        label: 'Categories',
                        count: categoryTree.length,
                    },
                    {
                        id: 'attributes',
                        label: 'Attributes',
                        count: globalAttributes.length,
                    },
                ]}
            />
            {tab === 'tree' ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {categoryTree.map((row) => (
                        <button
                            key={row.id}
                            type="button"
                            onClick={() => go('categories', row.id)}
                            className="flex gap-3 rounded-2xl border border-line bg-white p-3 text-left hover:shadow-md"
                        >
                            <img
                                src={row.image}
                                alt=""
                                className="h-20 w-20 shrink-0 rounded-xl object-cover"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-1.5 font-semibold">
                                    {row.order}. {row.name}
                                    {row.featured && (
                                        <Pill tone="blue">Featured</Pill>
                                    )}
                                    {row.restricted && (
                                        <Pill tone="amber">Restricted</Pill>
                                    )}
                                </span>
                                <span className="mt-1 block text-xs text-muted-ink">
                                    {row.subcategories.join(' · ')}
                                </span>
                                <span className="mt-1 block text-xs text-muted-ink">
                                    {
                                        row.attributes.filter(
                                            (item) => item.required,
                                        ).length
                                    }{' '}
                                    required attributes ·{' '}
                                    {
                                        sampleProducts.filter(
                                            (product) =>
                                                product.category === row.id,
                                        ).length
                                    }{' '}
                                    products
                                </span>
                            </span>
                        </button>
                    ))}
                </div>
            ) : (
                <DataTable
                    rows={globalAttributes}
                    rowKey={(row) => row.name}
                    toolbar={
                        <ActionButton
                            label="Add attribute"
                            needsReason={false}
                        />
                    }
                    columns={[
                        {
                            id: 'name',
                            header: 'Attribute',
                            cell: (row) => (
                                <span className="font-medium">{row.name}</span>
                            ),
                        },
                        { id: 'type', header: 'Type', cell: (row) => row.type },
                        {
                            id: 'used',
                            header: 'Used in',
                            cell: (row) => `${row.usedIn} categories`,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.name}
                            meta={`${row.type} · ${row.usedIn} categories`}
                        />
                    )}
                />
            )}
        </div>
    );
}

function CategoryDetail({ category }: { category: CategoryNode }) {
    const { go } = useCentre();

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('categories')}
                backLabel="All categories"
                title={category.name}
                reference={category.id}
                subtitle={`Position ${category.order}`}
                media={
                    <img
                        src={category.image}
                        alt=""
                        className="h-16 w-16 rounded-xl object-cover"
                    />
                }
                statuses={
                    <>
                        <Status
                            value={category.visible ? 'visible' : 'hidden'}
                        />
                        {category.featured && <Pill tone="blue">Featured</Pill>}
                        {category.restricted && (
                            <Pill tone="amber">
                                Restricted: needs a licence
                            </Pill>
                        )}
                    </>
                }
                actions={
                    <>
                        <ActionButton label="Save changes" variant="primary" />
                        <ActionButton
                            label={
                                category.visible
                                    ? 'Hide category'
                                    : 'Show category'
                            }
                        />
                    </>
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Category">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            ['Name', category.name],
                            ['Description', category.description],
                            ['Display order', category.order],
                            [
                                'Featured on the homepage',
                                category.featured ? 'Yes' : 'No',
                            ],
                            ['Most photos per product', category.maxImages],
                            [
                                'Restricted',
                                category.restricted
                                    ? 'Sellers need a licence document'
                                    : 'No',
                            ],
                        ]}
                    />
                </Block>
                <Block title="Subcategories">
                    <ul className="divide-y divide-line text-sm">
                        {category.subcategories.map((name) => (
                            <li
                                key={name}
                                className="flex justify-between py-2"
                            >
                                {name}
                                <span className="text-muted-ink">
                                    {
                                        sampleProducts.filter(
                                            (row) =>
                                                row.category === category.id &&
                                                row.subcategory === name,
                                        ).length
                                    }{' '}
                                    products
                                </span>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block title="Attributes sellers fill in">
                    <ul className="divide-y divide-line text-sm">
                        {category.attributes.map((attribute) => (
                            <li
                                key={attribute.name}
                                className="flex flex-wrap items-center gap-2 py-2"
                            >
                                <span className="font-medium">
                                    {attribute.name}
                                </span>
                                {attribute.values && (
                                    <span className="text-xs text-muted-ink">
                                        {attribute.values.join(', ')}
                                    </span>
                                )}
                                <span className="ml-auto">
                                    <Pill
                                        tone={
                                            attribute.required ? 'blue' : 'grey'
                                        }
                                    >
                                        {attribute.required
                                            ? 'Required'
                                            : 'Optional'}
                                    </Pill>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block title="Photos required">
                    <div className="flex flex-wrap gap-2">
                        {photoSlots.map((slot) => (
                            <Pill
                                key={slot}
                                tone={
                                    category.requiredPhotos.includes(slot)
                                        ? 'blue'
                                        : 'grey'
                                }
                            >
                                {slot}
                                {category.requiredPhotos.includes(slot)
                                    ? ' · required'
                                    : ''}
                            </Pill>
                        ))}
                    </div>
                </Block>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------- inventory */

export function Inventory({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'stock' | 'investigations'>('stock');
    const product = record ? productById(record) : undefined;

    if (product) {
        return <InventoryDetail product={product} />;
    }

    const total = sampleProducts.reduce((sum, row) => sum + row.stock, 0);
    const reserved = sampleProducts.reduce(
        (sum, row) => sum + reservedOf(row.id),
        0,
    );
    const low = sampleProducts.filter((row) => stockState(row) === 'low');
    const out = sampleProducts.filter((row) => stockState(row) === 'out');
    const byCategory = Object.entries(
        sampleProducts.reduce<Record<string, number>>((sums, row) => {
            sums[row.category] = (sums[row.category] ?? 0) + row.stock;

            return sums;
        }, {}),
    ).sort((a, b) => b[1] - a[1]);
    const shortages = sampleSuppliers
        .map((supplier) => ({
            supplier,
            short: sampleProducts.filter(
                (row) =>
                    row.supplierId === supplier.id && stockState(row) !== 'ok',
            ).length,
        }))
        .filter((row) => row.short > 0)
        .sort((a, b) => b.short - a.short);
    const rows = sampleProducts.flatMap((row) =>
        row.variants.length > 0
            ? row.variants.map((variant) => ({
                  product: row,
                  variant: variant.label,
                  sku: variant.sku,
                  stock: variant.stock,
              }))
            : [{ product: row, variant: '—', sku: row.sku, stock: row.stock }],
    );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Inventory oversight"
                description="Stock across every supplier. Suppliers manage their own stock; admins watch and investigate."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                <Figure
                    label="Units in stock"
                    value={count(total)}
                    note="Counted once, however many shops sell them"
                />
                <Figure
                    label="Reserved"
                    value={count(reserved)}
                    note="Held for unsent orders"
                />
                <Figure label="Available" value={count(total - reserved)} />
                <Figure
                    label="Low stock"
                    value={low.length}
                    tone={low.length ? 'warn' : 'default'}
                />
                <Figure
                    label="Out of stock"
                    value={out.length}
                    tone={out.length ? 'bad' : 'default'}
                />
            </Grid>
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Stock by category" tag="sample">
                    <RankBars
                        rows={byCategory.map(([id, units]) => ({
                            label: categoryNames[id],
                            value: units,
                        }))}
                        format={(value) => `${count(value)} units`}
                    />
                </Block>
                <Block title="Suppliers short of stock" tag="sample">
                    <ul className="divide-y divide-line text-sm">
                        {shortages.map(({ supplier, short }) => (
                            <li
                                key={supplier.id}
                                className="flex justify-between py-2"
                            >
                                <Ref to="suppliers" id={supplier.id}>
                                    {supplier.business}
                                </Ref>
                                <span>{short} products low or out</span>
                            </li>
                        ))}
                    </ul>
                </Block>
            </div>
            <Tabs
                label="Inventory"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'stock', label: 'Stock list' },
                    { id: 'investigations', label: 'Investigations' },
                ]}
            />
            {tab === 'stock' ? (
                <DataTable
                    rows={rows}
                    rowKey={(row) => row.sku}
                    onOpen={(row) => go('inventory', row.product.id)}
                    search={(row) =>
                        `${row.product.name} ${row.sku} ${nameOfSupplier(row.product.supplierId)}`
                    }
                    searchLabel="Product, SKU or supplier"
                    exportName="inventory-sample"
                    tabsFrom="state"
                    initialFilters={{ state: 'attention' }}
                    filters={[
                        {
                            id: 'state',
                            label: 'Stock',
                            options: [
                                {
                                    value: 'attention',
                                    label: 'Low or out of stock',
                                },
                                { value: 'low', label: 'Low stock' },
                                { value: 'out', label: 'Out of stock' },
                                { value: 'ok', label: 'In stock' },
                            ],
                            test: (row, value) =>
                                value === 'attention'
                                    ? stockState(row.product) !== 'ok'
                                    : stockState(row.product) === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'product',
                            header: 'Product',
                            cell: (row) => (
                                <span className="flex items-center gap-2.5">
                                    <ProductThumb
                                        product={row.product}
                                        size="h-9 w-9"
                                    />
                                    <span className="max-w-56 truncate font-medium">
                                        {row.product.name}
                                    </span>
                                </span>
                            ),
                            sort: (row) => row.product.name,
                            csv: (row) => row.product.name,
                        },
                        {
                            id: 'sku',
                            header: 'SKU',
                            cell: (row) => (
                                <span className="font-mono text-xs">
                                    {row.sku}
                                </span>
                            ),
                            csv: (row) => row.sku,
                        },
                        {
                            id: 'variant',
                            header: 'Variation',
                            cell: (row) => row.variant,
                            csv: (row) => row.variant,
                            wide: true,
                        },
                        {
                            id: 'owner',
                            header: 'Owner',
                            cell: (row) =>
                                nameOfSupplier(row.product.supplierId),
                            csv: (row) =>
                                nameOfSupplier(row.product.supplierId),
                        },
                        {
                            id: 'total',
                            header: 'Total',
                            cell: (row) => row.stock,
                            sort: (row) => row.stock,
                            csv: (row) => row.stock,
                        },
                        {
                            id: 'reserved',
                            header: 'Reserved',
                            cell: (row) =>
                                row.variant === '—'
                                    ? reservedOf(row.product.id)
                                    : '—',
                            wide: true,
                        },
                        {
                            id: 'listings',
                            header: 'Broker listings',
                            cell: (row) =>
                                brokerListings.filter(
                                    (listing) =>
                                        listing.productId === row.product.id &&
                                        listing.status === 'active',
                                ).length,
                            wide: true,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => stockPill(row.product),
                        },
                        {
                            id: 'updated',
                            header: 'Updated',
                            cell: (row) => day(row.product.updated),
                            sort: (row) => row.product.updated,
                            wide: true,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            media={<ProductThumb product={row.product} />}
                            title={row.product.name}
                            meta={`${row.sku} · ${row.variant} · ${nameOfSupplier(row.product.supplierId)}`}
                            right={`${row.stock} units`}
                            badges={stockPill(row.product)}
                        />
                    )}
                />
            ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Adjustments and discrepancies" tag="sample">
                        <ul className="divide-y divide-line text-sm">
                            {stockMovements
                                .filter((row) =>
                                    row.reason.startsWith('Adjusted'),
                                )
                                .map((row) => (
                                    <li key={row.id} className="py-2">
                                        <Ref to="inventory" id={row.productId}>
                                            {productById(row.productId)?.name}
                                        </Ref>
                                        <span className="block text-xs text-muted-ink">
                                            {row.change} units · {row.reason} ·{' '}
                                            {row.by} · {when(row.at)}
                                        </span>
                                    </li>
                                ))}
                        </ul>
                    </Block>
                    <Block title="Overselling incidents" tag="sample">
                        <p className="text-sm">
                            <Ref to="inventory" id="PRD-5004">
                                Wireless over-ear headphones
                            </Ref>
                            : two orders were paid for the last unit within a
                            minute. One was refunded.
                        </p>
                        <p className="mt-2 text-xs text-muted-ink">
                            Stock is reserved when an order is placed, for every
                            shop that sells the product, to stop this.
                        </p>
                    </Block>
                    <Block
                        title="Reservations from cancelled orders"
                        tag="sample"
                    >
                        <p className="text-sm">
                            {
                                sampleOrders.filter(
                                    (row) => row.status === 'cancelled',
                                ).length
                            }{' '}
                            cancelled orders released their reserved units back
                            to stock.
                        </p>
                    </Block>
                    <Block title="Returned stock" tag="sample">
                        <p className="text-sm">
                            {
                                sampleOrders.filter(
                                    (row) => row.status === 'returned',
                                ).length
                            }{' '}
                            returned orders: units go back to the supplier’s
                            stock after inspection.
                        </p>
                    </Block>
                </div>
            )}
        </div>
    );
}

function InventoryDetail({ product }: { product: SampleProduct }) {
    const { go } = useCentre();
    const reserved = reservedOf(product.id);
    const listings = brokerListings.filter(
        (row) => row.productId === product.id,
    );

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('inventory')}
                backLabel="Inventory"
                title={product.name}
                reference={product.id}
                subtitle={`Owned by ${nameOfSupplier(product.supplierId)}`}
                media={<ProductThumb product={product} size="h-16 w-16" />}
                statuses={stockPill(product)}
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => go('products', product.id)}
                            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-page"
                        >
                            Open product
                        </button>
                        <ActionButton
                            label="Adjust stock"
                            description="Only for exceptional cases, such as a confirmed count error. Needs the Restrict permission on Products, and the supplier is told."
                        />
                    </>
                }
            />
            <Grid className="grid-cols-3">
                <Figure label="Total" value={product.stock} />
                <Figure label="Reserved" value={reserved} />
                <Figure
                    label="Available"
                    value={Math.max(product.stock - reserved, 0)}
                />
            </Grid>
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Stock movements">
                    <ul className="divide-y divide-line text-sm">
                        {stockMovements
                            .filter((row) => row.productId === product.id)
                            .map((row) => (
                                <li
                                    key={row.id}
                                    className="flex justify-between gap-2 py-2"
                                >
                                    <span>
                                        {row.reason}
                                        <span className="block text-xs text-muted-ink">
                                            {row.by} · {when(row.at)}
                                        </span>
                                    </span>
                                    <span
                                        className={
                                            row.change < 0
                                                ? 'text-red-700'
                                                : 'text-green-700'
                                        }
                                    >
                                        {row.change > 0 ? '+' : ''}
                                        {row.change}
                                    </span>
                                </li>
                            ))}
                    </ul>
                </Block>
                <Block title="Shops drawing on this stock">
                    <ul className="divide-y divide-line text-sm">
                        <li className="py-2">
                            {shopOfSupplier(product.supplierId)?.name} (owner)
                        </li>
                        {listings.map((row) => (
                            <li
                                key={row.id}
                                className="flex justify-between py-2"
                            >
                                {nameOfBroker(row.brokerId)}
                                <Status value={row.status} />
                            </li>
                        ))}
                    </ul>
                </Block>
            </div>
        </div>
    );
}
