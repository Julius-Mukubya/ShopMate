import {
    CardLine,
    DataTable,
    day,
    money,
    Ref,
    Status,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import {
    nameOfBroker,
    nameOfShop,
    nameOfSupplier,
    nameOfUser,
    productById,
} from '@/data/admin/base';
import type { SampleProduct } from '@/data/admin/base';
import type {
    Payout,
    SampleOrder,
    Settlement,
    Transaction,
} from '@/data/admin/commerce';
import { reservedOf } from '@/data/admin/commerce';

/* Small record lists that several record pages share. */

export function ProductThumb({
    product,
    size = 'h-10 w-10',
}: {
    product: SampleProduct;
    size?: string;
}) {
    return (
        <img
            src={product.image}
            alt=""
            loading="lazy"
            className={`${size} shrink-0 rounded-lg border border-line bg-white object-contain p-0.5`}
        />
    );
}

export const orderTitle = (order: SampleOrder) => {
    const item = order.items[0];

    return `${productById(item.productId)?.name ?? 'Item'}${item.qty > 1 ? ` × ${item.qty}` : ''}`;
};

export function OrderList({
    orders,
    pageSize = 8,
}: {
    orders: SampleOrder[];
    pageSize?: number;
}) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={orders}
            rowKey={(row) => row.id}
            onOpen={(row) => go('orders', row.id)}
            pageSize={pageSize}
            empty="No orders."
            columns={[
                {
                    id: 'id',
                    header: 'Order',
                    cell: (row) => <Ref to="orders" id={row.id} />,
                    sort: (row) => row.id,
                },
                {
                    id: 'item',
                    header: 'Items',
                    cell: (row) => (
                        <span className="line-clamp-1">{orderTitle(row)}</span>
                    ),
                },
                {
                    id: 'customer',
                    header: 'Customer',
                    cell: (row) => nameOfUser(row.customerId),
                    wide: true,
                },
                {
                    id: 'total',
                    header: 'Total',
                    cell: (row) => (
                        <span className="font-semibold whitespace-nowrap">
                            {money(row.total)}
                        </span>
                    ),
                    sort: (row) => row.total,
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => <Status value={row.status} />,
                },
                {
                    id: 'date',
                    header: 'Placed',
                    cell: (row) => (
                        <span className="whitespace-nowrap text-muted-ink">
                            {day(row.placed)}
                        </span>
                    ),
                    sort: (row) => row.placed,
                },
            ]}
            mobile={(row) => (
                <CardLine
                    title={orderTitle(row)}
                    meta={`${row.id} · ${nameOfUser(row.customerId)} · ${day(row.placed)}`}
                    right={money(row.total)}
                    badges={<Status value={row.status} />}
                />
            )}
            initialSort={{ id: 'date', dir: 'desc' }}
        />
    );
}

export function ProductList({
    products,
    pageSize = 8,
}: {
    products: SampleProduct[];
    pageSize?: number;
}) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={products}
            rowKey={(row) => row.id}
            onOpen={(row) => go('products', row.id)}
            pageSize={pageSize}
            empty="No products."
            columns={[
                {
                    id: 'name',
                    header: 'Product',
                    cell: (row) => (
                        <span className="flex items-center gap-2.5">
                            <ProductThumb product={row} />
                            <span className="min-w-0">
                                <span className="block truncate font-medium">
                                    {row.name}
                                </span>
                                <span className="text-xs text-muted-ink">
                                    {row.id} · {row.sku}
                                </span>
                            </span>
                        </span>
                    ),
                    sort: (row) => row.name,
                },
                {
                    id: 'price',
                    header: 'Supplier price',
                    cell: (row) => money(row.price),
                    sort: (row) => row.price,
                },
                {
                    id: 'stock',
                    header: 'Available',
                    cell: (row) => Math.max(row.stock - reservedOf(row.id), 0),
                    sort: (row) => row.stock,
                },
                {
                    id: 'status',
                    header: 'Moderation',
                    cell: (row) => <Status value={row.moderation} />,
                },
            ]}
            mobile={(row) => (
                <CardLine
                    media={<ProductThumb product={row} />}
                    title={row.name}
                    meta={`${row.id} · ${row.stock} in stock`}
                    right={money(row.price)}
                    badges={<Status value={row.moderation} />}
                />
            )}
        />
    );
}

export const beneficiaryName = (row: {
    kind: 'supplier' | 'broker';
    id: string;
}) => (row.kind === 'supplier' ? nameOfSupplier(row.id) : nameOfBroker(row.id));

export function SettlementList({
    rows,
    pageSize = 8,
}: {
    rows: Settlement[];
    pageSize?: number;
}) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={rows}
            rowKey={(row) => row.id}
            onOpen={(row) => go('settlements', row.id)}
            pageSize={pageSize}
            empty="No settlements."
            columns={[
                {
                    id: 'id',
                    header: 'Settlement',
                    cell: (row) => <Ref to="settlements" id={row.id} />,
                },
                {
                    id: 'order',
                    header: 'Order',
                    cell: (row) => <Ref to="orders" id={row.orderId} />,
                },
                {
                    id: 'amount',
                    header: 'Amount',
                    cell: (row) => (
                        <span className="font-semibold">
                            {money(row.amount)}
                        </span>
                    ),
                    sort: (row) => row.amount,
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => <Status value={row.status} />,
                },
                {
                    id: 'eligible',
                    header: 'Can be paid from',
                    cell: (row) => day(row.eligibleOn),
                    sort: (row) => row.eligibleOn ?? '',
                    wide: true,
                },
            ]}
            mobile={(row) => (
                <CardLine
                    title={row.id}
                    meta={`${row.orderId} · from ${day(row.eligibleOn)}`}
                    right={money(row.amount)}
                    badges={<Status value={row.status} />}
                />
            )}
        />
    );
}

export function PayoutList({ rows }: { rows: Payout[] }) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={rows}
            rowKey={(row) => row.id}
            onOpen={(row) => go('payouts', row.id)}
            pageSize={6}
            empty="No payouts."
            columns={[
                {
                    id: 'id',
                    header: 'Payout',
                    cell: (row) => <Ref to="payouts" id={row.id} />,
                },
                {
                    id: 'amount',
                    header: 'Amount',
                    cell: (row) => (
                        <span className="font-semibold">
                            {money(row.amount)}
                        </span>
                    ),
                },
                {
                    id: 'dest',
                    header: 'To',
                    cell: (row) => row.destination,
                    wide: true,
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => <Status value={row.status} />,
                },
                {
                    id: 'at',
                    header: 'Requested',
                    cell: (row) => day(row.requested),
                },
            ]}
            mobile={(row) => (
                <CardLine
                    title={row.id}
                    meta={`${row.destination} · ${day(row.requested)}`}
                    right={money(row.amount)}
                    badges={<Status value={row.status} />}
                />
            )}
        />
    );
}

export function TransactionList({ rows }: { rows: Transaction[] }) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={rows}
            rowKey={(row) => row.id}
            onOpen={(row) => go('transactions', row.id)}
            pageSize={6}
            empty="No transactions."
            columns={[
                {
                    id: 'id',
                    header: 'Transaction',
                    cell: (row) => <Ref to="transactions" id={row.id} />,
                },
                {
                    id: 'kind',
                    header: 'Type',
                    cell: (row) =>
                        row.kind === 'refund' ? 'Refund' : 'Payment',
                },
                {
                    id: 'gross',
                    header: 'Amount',
                    cell: (row) => (
                        <span className="font-semibold">
                            {row.gross < 0 ? '− ' : ''}
                            {money(Math.abs(row.gross))}
                        </span>
                    ),
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => <Status value={row.status} />,
                },
                {
                    id: 'at',
                    header: 'When',
                    cell: (row) => when(row.at),
                },
            ]}
            mobile={(row) => (
                <CardLine
                    title={row.providerRef}
                    meta={`${row.id} · ${when(row.at)}`}
                    right={money(row.gross)}
                    badges={<Status value={row.status} />}
                />
            )}
        />
    );
}

export const shopName = nameOfShop;
