import { Link, useForm } from '@inertiajs/react';
import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
    buttonClass,
    Errors,
    inputClass,
    label,
    money,
    secondaryButtonClass,
} from '@/lib/shop';

export type Offer = {
    id: number;
    sellerName: string | null;
    shopName: string | null;
    rating: number | null;
    reviewCount: number;
    total: number;
    outsideBudget: boolean;
    selected: boolean;
    holdExpiresAt: string | null;
    awaitingStock: boolean;
    readyToBuy: boolean;
    canSelect: boolean;
    offererType: string;
    kind: string;
    kindLabel: string;
    name: string | null;
    description: string | null;
    specifications: { label: string; value: string }[];
    quantity: number | null;
    unitPrice: number;
    deliveryEstimate: string;
    sourcingDays: number | null;
    notes: string | null;
    images: { url: string; thumb: string }[];
    productId: number | null;
    variant: string | null;
    status: string;
    statusLabel: string;
    needsReconfirmation: boolean;
    mine: boolean;
    publication: string | null;
    supplierId: number | null;
    supplierName: string | null;
    supplierStatus: string | null;
    brokerName?: string;
};

/** Counts down to the end of a hold, so the customer always sees how long a choice is kept for. */
function Hold({ until }: { until: string }) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30000);

        return () => window.clearInterval(timer);
    }, []);

    const left = Math.max(0, new Date(until).getTime() - now);
    const hours = Math.floor(left / 3600000);
    const minutes = Math.floor((left % 3600000) / 60000);

    return (
        <span>{left === 0 ? 'ending now' : `${hours}h ${minutes}m left`}</span>
    );
}

/**
 * One offer, side by side with the others: what it is, who stands behind it, what it costs in total and how soon it
 * can arrive. Existing products and products still to be sourced are labelled differently, and nothing here is
 * invented: a rating appears only when the product has real reviews.
 */
export default function OfferCard({
    requestId,
    offer,
    isOwner,
    canChoose,
    onAct,
    inWorkspace = false,
}: {
    requestId: number;
    offer: Offer;
    isOwner: boolean;
    canChoose: boolean;
    onAct: (url: string, message?: string) => void;
    /** Opened from the Supplier or Broker Centre: stay there instead of linking into the shop. */
    inWorkspace?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const sourced = offer.kind === 'sourced';
    const base = `/requests/${requestId}/offers/${offer.id}`;

    return (
        <article
            className={`space-y-2 rounded-lg border p-3 text-sm ${offer.selected ? 'border-primary bg-primary/5' : 'border-gray-200'}`}
        >
            <div className="flex gap-3">
                {offer.images[0] ? (
                    <img
                        src={offer.images[0].thumb}
                        alt=""
                        width={80}
                        height={80}
                        className="size-20 shrink-0 rounded-lg bg-gray-100 object-cover"
                    />
                ) : (
                    <div className="size-20 shrink-0 rounded-lg bg-gray-100" />
                )}
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${sourced ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}
                        >
                            {sourced
                                ? 'We source it for you'
                                : 'In stock — ready now'}
                        </span>
                        {offer.outsideBudget && (
                            <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                                Above your budget
                            </span>
                        )}
                    </div>
                    <p className="mt-1 truncate font-semibold text-gray-900">
                        {offer.name ?? 'Offer'}
                        {offer.variant && ` · ${offer.variant}`}
                    </p>
                    <p className="truncate text-xs text-gray-600">
                        {offer.mine
                            ? 'Your offer'
                            : (offer.shopName ?? offer.sellerName)}
                        {offer.rating !== null && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-gray-700">
                                <Star
                                    aria-hidden="true"
                                    className="size-3 fill-amber-400 text-amber-400"
                                />
                                {offer.rating} ({offer.reviewCount})
                            </span>
                        )}
                    </p>
                    <p className="mt-1 font-bold text-primary">
                        {money(offer.unitPrice)}{' '}
                        <span className="text-xs font-normal text-gray-600">
                            each
                        </span>
                    </p>
                    <p className="text-xs text-gray-700">
                        {offer.quantity ? `${offer.quantity} for ` : 'Total '}
                        <strong>{money(offer.total)}</strong> ·{' '}
                        {offer.deliveryEstimate}
                        {sourced && offer.sourcingDays
                            ? ` · about ${offer.sourcingDays} days to source`
                            : ''}
                    </p>
                </div>
            </div>

            <p className="text-xs text-gray-600">
                {offer.statusLabel}
                {offer.selected && offer.holdExpiresAt && (
                    <>
                        {' '}
                        · held for you, <Hold until={offer.holdExpiresAt} />
                    </>
                )}
            </p>

            {open && (
                <div className="space-y-2 border-t border-gray-100 pt-2">
                    {offer.images.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto">
                            {offer.images.map((image) => (
                                <img
                                    key={image.url}
                                    src={image.thumb}
                                    alt=""
                                    width={64}
                                    height={64}
                                    className="size-16 shrink-0 rounded-lg object-cover"
                                />
                            ))}
                        </div>
                    )}
                    {offer.description && (
                        <p className="whitespace-pre-line text-gray-700">
                            {offer.description}
                        </p>
                    )}
                    {offer.specifications.length > 0 && (
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-gray-700">
                            {offer.specifications.map((row) => (
                                <div key={row.label} className="contents">
                                    <dt className="text-gray-500">
                                        {row.label}
                                    </dt>
                                    <dd>{row.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {offer.notes && (
                        <p className="text-gray-600">{offer.notes}</p>
                    )}
                    {offer.productId && !sourced && !inWorkspace && (
                        <Link
                            href={`/products/${offer.productId}`}
                            className="text-xs underline"
                        >
                            See the product page
                        </Link>
                    )}
                    {offer.mine && sourced && (
                        <p className="text-xs text-gray-600">
                            {offer.publication === 'public'
                                ? 'You asked to list this product on Aire later. That needs its own review.'
                                : 'Private: only for this request.'}
                            {offer.supplierName &&
                                ` Supplier: ${offer.supplierName}.`}
                        </p>
                    )}
                </div>
            )}

            {offer.mine && offer.needsReconfirmation && (
                <p className="text-amber-700">
                    Confirm that your offer still stands before the customer can
                    choose it.
                </p>
            )}

            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={() => setOpen(!open)}
                    className={secondaryButtonClass}
                >
                    {open ? 'Hide details' : 'View offer'}
                </button>
                {isOwner && canChoose && offer.canSelect && (
                    <button
                        type="button"
                        onClick={() =>
                            onAct(
                                `${base}/select`,
                                sourced
                                    ? 'Choose this offer? The supplier will be asked to confirm the stock before you can check out.'
                                    : undefined,
                            )
                        }
                        className={buttonClass}
                    >
                        Select offer
                    </button>
                )}
                {isOwner && offer.selected && (
                    <>
                        {offer.readyToBuy && (
                            <Link href="/cart" className={buttonClass}>
                                Go to cart
                            </Link>
                        )}
                        <button
                            type="button"
                            onClick={() =>
                                onAct(
                                    `${base}/release`,
                                    'Let go of this choice? You can choose any offer again.',
                                )
                            }
                            className={secondaryButtonClass}
                        >
                            Release choice
                        </button>
                    </>
                )}
                {offer.mine && offer.needsReconfirmation && (
                    <button
                        type="button"
                        onClick={() => onAct(`${base}/reconfirm`)}
                        className={buttonClass}
                    >
                        Confirm my offer
                    </button>
                )}
                {offer.mine &&
                    ['pending', 'awaiting_supplier'].includes(offer.status) && (
                        <button
                            type="button"
                            onClick={() =>
                                onAct(
                                    `${base}/withdraw`,
                                    'Withdraw this offer?',
                                )
                            }
                            className={secondaryButtonClass}
                        >
                            Withdraw offer
                        </button>
                    )}
            </div>
            {isOwner && offer.awaitingStock && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Waiting for the supplier to confirm the stock. You can check
                    out as soon as they do. Nothing is charged until you place
                    your order.
                </p>
            )}
            {offer.mine && offer.awaitingStock && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {label(offer.status)}: the customer chose this offer. The
                    supplier must confirm the stock.
                </p>
            )}
        </article>
    );
}

/** The supplier confirms real stock for a chosen sourced offer; only then can the customer check out. */
export function StockConfirmation({
    requestId,
    quantity,
    offer,
}: {
    requestId: number;
    quantity: number;
    offer: Pick<Offer, 'id' | 'name' | 'unitPrice'> & { brokerName?: string };
}) {
    const form = useForm({ quantity: String(quantity) });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(`/requests/${requestId}/offers/${offer.id}/confirm-stock`, {
            preserveScroll: true,
        });
    };

    return (
        <form
            onSubmit={submit}
            className="space-y-3 rounded-xl border border-primary bg-primary/5 p-4 text-sm"
        >
            <h2 className="font-bold text-gray-900">
                The customer chose “{offer.name}”
            </h2>
            <p className="text-gray-700">
                Confirm the stock you really hold at {money(offer.unitPrice)}{' '}
                each. They check out right after, and the stock is then taken
                from this product. They need {quantity}.
            </p>
            <label className="block">
                Units in stock
                <input
                    required
                    type="number"
                    min={quantity}
                    value={form.data.quantity}
                    onChange={(event) =>
                        form.setData('quantity', event.target.value)
                    }
                    className={inputClass}
                />
            </label>
            <Errors errors={form.errors} />
            <button disabled={form.processing} className={buttonClass}>
                Confirm stock
            </button>
        </form>
    );
}
