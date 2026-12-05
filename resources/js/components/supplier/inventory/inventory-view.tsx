import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    Boxes,
    PackageX,
    SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import {
    CentreError,
    centreRequest,
    useCentre,
} from '@/components/supplier/centre-api';
import {
    EmptyPanel,
    fieldClass,
    Metric,
    outlineButton,
    Panel,
    Pill,
    primaryButton,
    Tabs,
    dateTime,
} from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type Variant = {
    id: number;
    label: string;
    stock: number | null;
    free: number | null;
};

type Row = {
    id: number;
    name: string;
    sku: string | null;
    image: string | null;
    status: string;
    archived: boolean;
    stock: number | null;
    free: number | null;
    held: number;
    threshold: number | null;
    low: boolean;
    variants: Variant[];
};

type Movement = {
    id: number;
    at: string | null;
    product: string;
    type: string;
    quantity: number;
    balanceAfter: number | null;
    note: string | null;
    by: string | null;
};

type Data = {
    products: Row[];
    movements: Movement[];
    summary: { products: number; untracked: number; low: number; out: number };
};

const typeLabels: Record<string, string> = {
    initial: 'Starting stock',
    adjustment: 'Adjusted by you',
    sale: 'Sold',
    return: 'Returned',
    correction: 'Corrected',
};

type Tab = 'stock' | 'history';
type Filter = 'all' | 'low' | 'out' | 'untracked';

/** Stock for every product and option, with adjustments that keep their reason. */
export default function InventoryView() {
    const { data, error, replace } = useCentre<Data>(
        '/seller/centre/inventory',
    );
    const [tab, setTab] = useState<Tab>('stock');
    const [filter, setFilter] = useState<Filter>('all');
    const [query, setQuery] = useState('');
    const [adjusting, setAdjusting] = useState<{
        row: Row;
        variant: Variant | null;
    } | null>(null);

    if (error) {
        return (
            <EmptyPanel icon={AlertTriangle} title="Stock could not be loaded">
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading stock…</p>;
    }

    const rows = data.products.filter((row) => {
        const text = `${row.name} ${row.sku ?? ''}`.toLowerCase();

        return (
            text.includes(query.trim().toLowerCase()) &&
            (filter === 'all' ||
                (filter === 'low' && row.low && row.free !== 0) ||
                (filter === 'out' && row.free === 0) ||
                (filter === 'untracked' && row.stock === null))
        );
    });

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric
                    icon={Boxes}
                    label="Products"
                    value={data.summary.products}
                />
                <Metric
                    icon={AlertTriangle}
                    tone="bg-amber-50 text-amber-700"
                    label="Running low"
                    value={data.summary.low}
                    hint="At or under your warning level"
                />
                <Metric
                    icon={PackageX}
                    tone="bg-red-50 text-red-700"
                    label="Out of stock"
                    value={data.summary.out}
                />
                <Metric
                    icon={SlidersHorizontal}
                    label="Not counted"
                    value={data.summary.untracked}
                    hint="No stock number set, so never sold out"
                />
            </div>

            <Tabs
                label="Inventory"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'stock', label: 'Stock' },
                    { id: 'history', label: 'History' },
                ]}
            />

            {tab === 'stock' && (
                <Panel flush>
                    <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                        <input
                            type="search"
                            aria-label="Search products"
                            placeholder="Search by name or SKU"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            className={`${fieldClass} sm:max-w-xs`}
                        />
                        <select
                            aria-label="Show"
                            value={filter}
                            onChange={(event) =>
                                setFilter(event.target.value as Filter)
                            }
                            className={`${fieldClass} sm:max-w-44`}
                        >
                            <option value="all">All products</option>
                            <option value="low">Running low</option>
                            <option value="out">Out of stock</option>
                            <option value="untracked">Not counted</option>
                        </select>
                    </div>
                    {rows.length === 0 ? (
                        <div className="p-3">
                            <EmptyPanel
                                icon={Boxes}
                                title={
                                    data.products.length === 0
                                        ? 'No products yet'
                                        : 'Nothing matches'
                                }
                            >
                                {data.products.length === 0 ? (
                                    <Link
                                        href="/seller/products/create"
                                        className="font-semibold text-brand"
                                    >
                                        Add your first product
                                    </Link>
                                ) : (
                                    'Try another search or filter.'
                                )}
                            </EmptyPanel>
                        </div>
                    ) : (
                        <ul className="divide-y divide-line">
                            {rows.map((row) => (
                                <li key={row.id} className="px-3 py-3 sm:px-5">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-semibold">
                                                {row.name}
                                            </p>
                                            <p className="text-xs text-muted-ink">
                                                {row.sku
                                                    ? `SKU ${row.sku} · `
                                                    : ''}
                                                {row.stock === null
                                                    ? 'Stock not counted'
                                                    : `${row.stock} in stock${row.held > 0 ? `, ${row.held} held for unpaid orders` : ''}`}
                                            </p>
                                        </div>
                                        {row.archived && (
                                            <Pill tone="grey">Archived</Pill>
                                        )}
                                        {row.free === 0 && (
                                            <Pill tone="red">Out of stock</Pill>
                                        )}
                                        {row.low && row.free !== 0 && (
                                            <Pill tone="amber">
                                                Running low
                                            </Pill>
                                        )}
                                        {row.variants.length === 0 && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setAdjusting({
                                                        row,
                                                        variant: null,
                                                    })
                                                }
                                                className={outlineButton}
                                            >
                                                Adjust
                                            </button>
                                        )}
                                    </div>
                                    {row.variants.length > 0 && (
                                        <ul className="mt-2 space-y-1.5 rounded-xl bg-page p-2">
                                            {row.variants.map((variant) => (
                                                <li
                                                    key={variant.id}
                                                    className="flex items-center gap-3 text-sm"
                                                >
                                                    <span className="min-w-0 flex-1 truncate">
                                                        {variant.label}
                                                    </span>
                                                    <span className="text-muted-ink">
                                                        {variant.stock === null
                                                            ? 'Not counted'
                                                            : `${variant.stock} in stock`}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setAdjusting({
                                                                row,
                                                                variant,
                                                            })
                                                        }
                                                        className="min-h-9 rounded-lg px-3 font-semibold text-brand hover:bg-white"
                                                    >
                                                        Adjust
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}

            {tab === 'history' && (
                <Panel title="Every change to your stock" flush>
                    {data.movements.length === 0 ? (
                        <div className="p-3">
                            <EmptyPanel icon={Boxes} title="No changes yet">
                                Sales and your own adjustments are listed here.
                            </EmptyPanel>
                        </div>
                    ) : (
                        <ul className="divide-y divide-line">
                            {data.movements.map((movement) => (
                                <li
                                    key={movement.id}
                                    className="flex flex-wrap items-start gap-3 px-3 py-3 text-sm sm:px-5"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold">
                                            {movement.product}
                                        </p>
                                        <p className="text-xs text-muted-ink">
                                            {typeLabels[movement.type] ??
                                                movement.type}
                                            {movement.by
                                                ? ` · ${movement.by}`
                                                : ''}
                                            {movement.at
                                                ? ` · ${dateTime.format(new Date(movement.at))}`
                                                : ''}
                                        </p>
                                        {movement.note && (
                                            <p className="mt-0.5 text-xs">
                                                {movement.note}
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p
                                            className={`font-bold ${movement.quantity < 0 ? 'text-red-700' : 'text-emerald-700'}`}
                                        >
                                            {movement.quantity > 0 ? '+' : ''}
                                            {movement.quantity}
                                        </p>
                                        {movement.balanceAfter !== null && (
                                            <p className="text-xs text-muted-ink">
                                                now {movement.balanceAfter}
                                            </p>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
            )}

            {adjusting && (
                <AdjustDialog
                    target={adjusting}
                    onClose={() => setAdjusting(null)}
                    onDone={(next) => {
                        replace(next);
                        setAdjusting(null);
                    }}
                />
            )}
        </div>
    );
}

function AdjustDialog({
    target,
    onClose,
    onDone,
}: {
    target: { row: Row; variant: Variant | null };
    onClose: () => void;
    onDone: (data: Data) => void;
}) {
    const { row, variant } = target;
    const [mode, setMode] = useState<'add' | 'remove' | 'set'>('add');
    const [quantity, setQuantity] = useState('');
    const [reason, setReason] = useState('');
    const [threshold, setThreshold] = useState(String(row.threshold ?? ''));
    const [problem, setProblem] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setProblem(null);

        try {
            const next = await centreRequest<Data>(
                `/seller/centre/inventory/${row.id}/adjust`,
                'POST',
                {
                    mode,
                    quantity: Number(quantity),
                    reason,
                    variant_id: variant?.id ?? null,
                    threshold: threshold === '' ? null : Number(threshold),
                },
            );
            toast.success('Stock updated.');
            onDone(next);
        } catch (caught) {
            setProblem(
                caught instanceof CentreError
                    ? caught.message
                    : 'The change could not be saved.',
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>Adjust stock</DialogTitle>
                        <DialogDescription>
                            {row.name}
                            {variant ? `, ${variant.label}` : ''}. Now{' '}
                            {(variant ? variant.stock : row.stock) ??
                                'not counted'}
                            .
                        </DialogDescription>
                    </DialogHeader>
                    <div
                        role="radiogroup"
                        aria-label="Kind of change"
                        className="grid grid-cols-3 gap-1 rounded-xl bg-page p-1 text-sm font-semibold"
                    >
                        {(
                            [
                                ['add', 'Add'],
                                ['remove', 'Remove'],
                                ['set', 'Set to'],
                            ] as const
                        ).map(([id, text]) => (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={mode === id}
                                onClick={() => setMode(id)}
                                className={`min-h-10 rounded-lg ${mode === id ? 'bg-white shadow-sm ring-1 ring-line' : 'text-muted-ink'}`}
                            >
                                {text}
                            </button>
                        ))}
                    </div>
                    <label className="block text-sm font-medium">
                        Units
                        <input
                            type="number"
                            min={0}
                            required
                            value={quantity}
                            onChange={(event) =>
                                setQuantity(event.target.value)
                            }
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    <label className="block text-sm font-medium">
                        Reason
                        <input
                            required
                            minLength={3}
                            maxLength={500}
                            placeholder="For example: new delivery from the factory"
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            className={`${fieldClass} mt-1`}
                        />
                    </label>
                    {!variant && (
                        <label className="block text-sm font-medium">
                            Warn me at (optional)
                            <input
                                type="number"
                                min={0}
                                value={threshold}
                                onChange={(event) =>
                                    setThreshold(event.target.value)
                                }
                                className={`${fieldClass} mt-1`}
                            />
                        </label>
                    )}
                    {problem && (
                        <p
                            role="alert"
                            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
                        >
                            {problem}
                        </p>
                    )}
                    <DialogFooter>
                        <button
                            type="button"
                            onClick={onClose}
                            className={outlineButton}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={busy}
                            className={`${primaryButton} disabled:opacity-50`}
                        >
                            {busy ? 'Saving…' : 'Save change'}
                        </button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
