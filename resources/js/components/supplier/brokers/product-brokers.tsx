import { router } from '@inertiajs/react';
import { Package } from 'lucide-react';
import {
    EmptyPanel,
    outlineButton,
    primaryButton,
} from '@/components/supplier/kit';
import { Badge } from '@/components/workspace/ui';
import { label } from '@/lib/shop';

export type BrokerProduct = {
    id: number;
    name: string;
    earningModel: 'markup' | 'commission';
    earningPercent: number | null;
    requiresApproval: boolean;
    limit: number;
    used: number;
    open: number;
    over: boolean;
    brokers: {
        id: number;
        name: string;
        status: string;
        price: number;
        earningModel: string;
        percent: number;
    }[];
};

const act = (id: number, decision: 'approve' | 'decline' | 'end') =>
    router.post(
        `/seller/broker-listings/${id}/${decision}`,
        {},
        { preserveScroll: true },
    );

/** Each product open to brokers: who sells it, who is waiting, and how many places are left. */
export default function ProductBrokers({
    products,
}: {
    products: BrokerProduct[];
}) {
    if (products.length === 0) {
        return (
            <EmptyPanel icon={Package} title="No products are open to brokers">
                Open a product to brokers in its form, under Delivery and broker
                settings.
            </EmptyPanel>
        );
    }

    return (
        <section aria-label="Brokers on each product" className="space-y-3">
            <h2 className="text-base font-bold">Brokers on each product</h2>
            <ul className="space-y-3">
                {products.map((product) => (
                    <li
                        key={product.id}
                        className="rounded-2xl border border-line bg-white p-3 sm:p-5"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{product.name}</p>
                            <Badge
                                tone={product.open === 0 ? 'amber' : 'green'}
                            >
                                {product.used} of {product.limit} brokers
                            </Badge>
                            <Badge tone="grey">
                                {product.earningModel === 'commission'
                                    ? `Commission ${product.earningPercent ?? '—'}%`
                                    : product.earningPercent === null
                                      ? 'Markup'
                                      : `Markup up to ${product.earningPercent}%`}
                            </Badge>
                            {product.requiresApproval && (
                                <Badge tone="grey">You approve each</Badge>
                            )}
                        </div>
                        {product.over && (
                            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                This product has more brokers than its limit.
                                Nobody was removed, but no new broker can join
                                until you raise the limit or end a place.
                            </p>
                        )}
                        {product.brokers.length === 0 ? (
                            <p className="mt-2 text-sm text-muted-ink">
                                No broker sells this yet.
                            </p>
                        ) : (
                            <ul className="mt-3 divide-y divide-line">
                                {product.brokers.map((broker) => (
                                    <li
                                        key={broker.id}
                                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                                    >
                                        <span>
                                            <span className="font-medium">
                                                {broker.name}
                                            </span>{' '}
                                            <Badge
                                                tone={
                                                    broker.status === 'active'
                                                        ? 'green'
                                                        : 'amber'
                                                }
                                            >
                                                {label(broker.status)}
                                            </Badge>
                                        </span>
                                        <span className="flex gap-2">
                                            {broker.status ===
                                            'awaiting_approval' ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className={
                                                            primaryButton
                                                        }
                                                        onClick={() =>
                                                            act(
                                                                broker.id,
                                                                'approve',
                                                            )
                                                        }
                                                    >
                                                        Approve
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={
                                                            outlineButton
                                                        }
                                                        onClick={() =>
                                                            act(
                                                                broker.id,
                                                                'decline',
                                                            )
                                                        }
                                                    >
                                                        Decline
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className={outlineButton}
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                `Remove ${broker.name} from this product?`,
                                                            )
                                                        ) {
                                                            act(
                                                                broker.id,
                                                                'end',
                                                            );
                                                        }
                                                    }}
                                                >
                                                    Remove
                                                </button>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
