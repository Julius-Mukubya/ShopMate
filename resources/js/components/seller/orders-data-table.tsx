import {
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table';
import type { ColumnDef, SortingState } from '@tanstack/react-table';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Download,
    Search,
    ShoppingBag,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { label, money } from '@/lib/shop';
import type { SellerOrder } from '@/types/seller-order';

const statuses = [
    'pending_payment',
    'needs_attention',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'disputed',
];
const payments = ['pending', 'successful', 'failed'];

/** Only exports rows already supplied to the UI; never fetches extra order data. */
function downloadOrders(orders: SellerOrder[]) {
    const escape = (value: string | number | null) => {
        const text = String(value ?? '');
        const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
        return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = [
        [
            'Order number',
            'Date',
            'Product',
            'Variant',
            'Quantity',
            'Customer',
            'Broker',
            'Delivery address',
            'Payment status',
            'Fulfilment status',
            'Seller net amount (UGX)',
        ],
        ...orders.map((order) => [
            order.orderNumber,
            order.createdAt,
            order.productName,
            order.variantLabel,
            order.quantity,
            order.buyerName,
            order.brokerName,
            order.delivery,
            order.paymentStatus,
            order.status,
            order.sellerNetAmount,
        ]),
    ];
    const url = URL.createObjectURL(
        new Blob(
            [
                '\uFEFF',
                rows.map((row) => row.map(escape).join(',')).join('\r\n'),
            ],
            { type: 'text/csv;charset=utf-8;' },
        ),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `shopmate-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function OrdersDataTable({
    orders,
    renderAction,
    unavailable = false,
}: {
    orders: SellerOrder[];
    renderAction?: (order: SellerOrder) => ReactNode;
    unavailable?: boolean;
}) {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [payment, setPayment] = useState('all');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [sorting, setSorting] = useState<SortingState>([
        { id: 'createdAt', desc: true },
    ]);
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });
    const invalidDates = Boolean(from && to && from > to);
    const filtered = useMemo(
        () =>
            orders.filter(
                (order) =>
                    order.orderNumber
                        .toLowerCase()
                        .includes(search.trim().toLowerCase()) &&
                    (status === 'all' || order.status === status) &&
                    (payment === 'all' || order.paymentStatus === payment) &&
                    (!from ||
                        (order.createdAt !== null &&
                            order.createdAt >= from)) &&
                    (!to ||
                        (order.createdAt !== null && order.createdAt <= to)) &&
                    !invalidDates,
            ),
        [orders, search, status, payment, from, to, invalidDates],
    );
    const columns: ColumnDef<SellerOrder>[] = [
        {
            accessorKey: 'orderNumber',
            header: 'Order number',
            cell: ({ row }) => (
                <div className="space-y-1">
                    <span className="font-semibold text-primary">
                        {row.original.orderNumber}
                    </span>
                    <p className="text-xs text-muted-foreground">
                        {row.original.buyerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {row.original.delivery ||
                            'Delivery address not provided'}
                    </p>
                </div>
            ),
        },
        {
            accessorKey: 'createdAt',
            header: 'Date',
            sortUndefined: 'last',
            accessorFn: (row) => row.createdAt ?? undefined,
            cell: ({ row }) => row.original.createdAt ?? 'Not provided',
        },
        {
            accessorKey: 'productName',
            header: 'Product',
            enableSorting: false,
            cell: ({ row }) => (
                <div className="space-y-1">
                    <p className="font-medium">{row.original.productName}</p>
                    <p className="text-xs text-muted-foreground">
                        Qty {row.original.quantity}
                        {row.original.variantLabel
                            ? ` · ${row.original.variantLabel}`
                            : ''}
                    </p>
                    {row.original.brokerName && (
                        <p className="text-xs text-muted-foreground">
                            Via {row.original.brokerName}
                        </p>
                    )}
                </div>
            ),
        },
        {
            accessorKey: 'status',
            header: 'Fulfilment',
            enableSorting: false,
            cell: ({ getValue }) => (
                <Badge variant="secondary" className="whitespace-normal">
                    {label(getValue<string>())}
                </Badge>
            ),
        },
        {
            accessorKey: 'paymentStatus',
            header: 'Payment',
            enableSorting: false,
            cell: ({ getValue }) => (
                <Badge
                    variant={
                        getValue() === 'successful' ? 'outline' : 'secondary'
                    }
                >
                    {label(getValue<string>())}
                </Badge>
            ),
        },
        {
            accessorKey: 'sellerNetAmount',
            header: 'Seller net',
            cell: ({ getValue }) => (
                <span className="font-semibold whitespace-nowrap">
                    {money(getValue<number>())}
                </span>
            ),
        },
        ...(renderAction
            ? [
                  {
                      id: 'actions',
                      header: 'Action',
                      enableSorting: false,
                      cell: ({ row }) => renderAction(row.original),
                  } satisfies ColumnDef<SellerOrder>,
              ]
            : []),
    ];
    const table = useReactTable({
        data: filtered,
        columns,
        state: { sorting, pagination },
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        getRowId: (row) => String(row.id),
    });
    const resetPage = () =>
        setPagination((current) => ({ ...current, pageIndex: 0 }));
    const clear = () => {
        setSearch('');
        setStatus('all');
        setPayment('all');
        setFrom('');
        setTo('');
        resetPage();
    };
    const hasFilters = Boolean(
        search || status !== 'all' || payment !== 'all' || from || to,
    );
    return (
        <Card className="min-w-0 gap-0 overflow-hidden py-0 shadow-none">
            <CardContent className="min-w-0 space-y-5 p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold">Shop orders</h2>
                        <p
                            id="orders-scope"
                            className="mt-1 max-w-xl text-sm text-muted-foreground"
                        >
                            Search by order number and manage recent orders.
                            Filters and exports cover up to 100 loaded orders.
                        </p>
                    </div>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        disabled={unavailable || filtered.length === 0}
                        onClick={() =>
                            downloadOrders(
                                table
                                    .getSortedRowModel()
                                    .rows.map((row) => row.original),
                            )
                        }
                    >
                        <Download aria-hidden="true" />
                        Export filtered CSV
                    </Button>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="order-search">Search by order number</Label>
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            id="order-search"
                            type="search"
                            placeholder="Enter an order number"
                            className="min-h-11 pl-10"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                resetPage();
                            }}
                            aria-describedby="order-search-help"
                            disabled={unavailable}
                        />
                    </div>
                    <p
                        id="order-search-help"
                        className="text-xs text-muted-foreground"
                    >
                        Matches order numbers only, including partial numbers.
                    </p>
                </div>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="order-status">Fulfilment status</Label>
                        <Select
                            value={status}
                            onValueChange={(value) => {
                                setStatus(value);
                                resetPage();
                            }}
                            disabled={unavailable}
                        >
                            <SelectTrigger
                                id="order-status"
                                className="min-h-11 w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    All statuses
                                </SelectItem>
                                {statuses.map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {label(value)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="order-payment">Payment status</Label>
                        <Select
                            value={payment}
                            onValueChange={(value) => {
                                setPayment(value);
                                resetPage();
                            }}
                            disabled={unavailable}
                        >
                            <SelectTrigger
                                id="order-payment"
                                className="min-h-11 w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    All payments
                                </SelectItem>
                                {payments.map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {label(value)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="order-from">From date</Label>
                        <Input
                            id="order-from"
                            type="date"
                            className="min-h-11"
                            value={from}
                            max={to || undefined}
                            disabled={unavailable}
                            onChange={(event) => {
                                setFrom(event.target.value);
                                resetPage();
                            }}
                            aria-invalid={invalidDates}
                            aria-describedby={
                                invalidDates ? 'order-date-error' : undefined
                            }
                        />
                    </div>
                    <div className="min-w-0 space-y-2">
                        <Label htmlFor="order-to">To date</Label>
                        <Input
                            id="order-to"
                            type="date"
                            className="min-h-11"
                            value={to}
                            min={from || undefined}
                            disabled={unavailable}
                            onChange={(event) => {
                                setTo(event.target.value);
                                resetPage();
                            }}
                            aria-invalid={invalidDates}
                            aria-describedby={
                                invalidDates ? 'order-date-error' : undefined
                            }
                        />
                    </div>
                </div>
                {invalidDates && (
                    <p
                        id="order-date-error"
                        role="alert"
                        className="text-sm text-destructive"
                    >
                        The end date must be on or after the start date.
                    </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p role="status" className="text-sm text-muted-foreground">
                        {unavailable
                            ? 'Order data is not connected.'
                            : `${filtered.length} of ${orders.length} loaded orders`}
                    </p>
                    {hasFilters && (
                        <Button
                            variant="ghost"
                            onClick={clear}
                            className="min-h-11"
                        >
                            Clear filters
                        </Button>
                    )}
                </div>
                <div
                    role="region"
                    aria-label="Shop orders table"
                    tabIndex={0}
                    className="max-w-full overflow-x-auto rounded-lg border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <Table
                        className={
                            filtered.length
                                ? 'min-w-[880px] table-fixed'
                                : 'table-fixed'
                        }
                    >
                        <TableCaption className="sr-only">
                            Loaded shop orders. Sort using the order number,
                            date or seller net column headings.
                        </TableCaption>
                        <TableHeader
                            className={filtered.length ? undefined : 'sr-only'}
                        >
                            <TableRow>
                                {table
                                    .getHeaderGroups()[0]
                                    .headers.map((header) => (
                                        <TableHead
                                            key={header.id}
                                            scope="col"
                                            aria-sort={
                                                header.column.getCanSort()
                                                    ? header.column.getIsSorted() ===
                                                      'asc'
                                                        ? 'ascending'
                                                        : header.column.getIsSorted() ===
                                                            'desc'
                                                          ? 'descending'
                                                          : 'none'
                                                    : undefined
                                            }
                                        >
                                            {header.column.getCanSort() ? (
                                                <Button
                                                    variant="ghost"
                                                    className="-ml-3 min-h-11 px-3"
                                                    onClick={header.column.getToggleSortingHandler()}
                                                >
                                                    {flexRender(
                                                        header.column.columnDef
                                                            .header,
                                                        header.getContext(),
                                                    )}
                                                    {header.column.getIsSorted() ===
                                                    'asc' ? (
                                                        <ArrowUp aria-hidden="true" />
                                                    ) : header.column.getIsSorted() ===
                                                      'desc' ? (
                                                        <ArrowDown aria-hidden="true" />
                                                    ) : (
                                                        <ArrowUpDown aria-hidden="true" />
                                                    )}
                                                </Button>
                                            ) : (
                                                flexRender(
                                                    header.column.columnDef
                                                        .header,
                                                    header.getContext(),
                                                )
                                            )}
                                        </TableHead>
                                    ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {table.getRowModel().rows.length ? (
                                table.getRowModel().rows.map((row) => (
                                    <TableRow key={row.id}>
                                        {row.getVisibleCells().map((cell) => (
                                            <TableCell
                                                key={cell.id}
                                                className="break-words"
                                            >
                                                {flexRender(
                                                    cell.column.columnDef.cell,
                                                    cell.getContext(),
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell
                                        colSpan={columns.length}
                                        className="h-44 text-center"
                                    >
                                        <ShoppingBag
                                            className="mx-auto mb-3 size-7 text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                        <p className="font-medium">
                                            {unavailable
                                                ? 'Seller orders are not connected yet'
                                                : hasFilters
                                                  ? 'No matching orders'
                                                  : 'No orders yet'}
                                        </p>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            {unavailable
                                                ? 'Your orders will appear here once the workspace order feed is available.'
                                                : hasFilters
                                                  ? 'Try another order number or clear your filters.'
                                                  : 'New orders will appear here when customers place them.'}
                                        </p>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                        Page{' '}
                        {table.getPageCount() ? pagination.pageIndex + 1 : 0} of{' '}
                        {table.getPageCount()}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            className="min-h-11"
                            disabled={!table.getCanPreviousPage()}
                            onClick={() => table.previousPage()}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            className="min-h-11"
                            disabled={!table.getCanNextPage()}
                            onClick={() => table.nextPage()}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
