import { router, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import {
    buttonClass,
    Errors,
    inputClass,
    money,
    secondaryButtonClass,
} from '@/lib/shop';

type Pending = {
    id: number;
    name: string | null;
    description: string | null;
    unitPrice: number;
    deliveryEstimate: string;
    sourcingDays: number | null;
    images: { url: string; thumb: string }[];
    brokerName?: string;
};

/**
 * A supplier answers a broker's sourced offer. The customer cannot see the offer until the supplier confirms
 * that the product is available, at what price, who delivers it and what the broker earns.
 */
export default function SupplierConfirmation({
    requestId,
    quantity,
    offer,
}: {
    requestId: number;
    quantity: number;
    offer: Pending;
}) {
    const form = useForm({
        available_quantity: String(quantity),
        supplier_unit_price: '',
        fulfilment: 'supplier',
        earning_model: 'markup',
        earning_percent: '',
        confirm_availability: false,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post(
            `/requests/${requestId}/offers/${offer.id}/supplier-confirm`,
            {
                preserveScroll: true,
            },
        );
    };

    return (
        <form
            onSubmit={submit}
            className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"
        >
            <h2 className="font-bold text-gray-900">
                {offer.brokerName} wants you to supply this
            </h2>
            <p className="text-gray-700">
                {offer.name} · offered at {money(offer.unitPrice)} each for{' '}
                {quantity} · {offer.deliveryEstimate}
            </p>
            {offer.description && (
                <p className="whitespace-pre-line text-gray-700">
                    {offer.description}
                </p>
            )}
            <div className="grid grid-cols-2 gap-2">
                <label className="block">
                    Quantity you can supply
                    <input
                        required
                        type="number"
                        min={quantity}
                        value={form.data.available_quantity}
                        onChange={(event) =>
                            form.setData(
                                'available_quantity',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />
                </label>
                <label className="block">
                    Your price each (UGX)
                    <input
                        required
                        type="number"
                        min={1}
                        value={form.data.supplier_unit_price}
                        onChange={(event) =>
                            form.setData(
                                'supplier_unit_price',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />
                </label>
                <label className="block">
                    Who fulfils the order
                    <select
                        value={form.data.fulfilment}
                        onChange={(event) =>
                            form.setData('fulfilment', event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="supplier">I do</option>
                        <option value="broker">The broker does</option>
                    </select>
                </label>
                <label className="block">
                    Broker earns by
                    <select
                        value={form.data.earning_model}
                        onChange={(event) =>
                            form.setData('earning_model', event.target.value)
                        }
                        className={inputClass}
                    >
                        <option value="markup">Markup on my price</option>
                        <option value="commission">
                            Commission from my price
                        </option>
                    </select>
                </label>
                {form.data.earning_model === 'commission' && (
                    <label className="block">
                        Commission (%)
                        <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={form.data.earning_percent}
                            onChange={(event) =>
                                form.setData(
                                    'earning_percent',
                                    event.target.value,
                                )
                            }
                            className={inputClass}
                        />
                    </label>
                )}
            </div>
            <label className="flex items-start gap-2">
                <input
                    type="checkbox"
                    checked={form.data.confirm_availability}
                    onChange={(event) =>
                        form.setData(
                            'confirm_availability',
                            event.target.checked,
                        )
                    }
                    className="mt-1"
                />
                I confirm this product is available in the quantity above.
            </label>
            <Errors errors={form.errors} />
            <div className="flex gap-2">
                <button disabled={form.processing} className={buttonClass}>
                    Confirm offer
                </button>
                <button
                    type="button"
                    onClick={() =>
                        router.post(
                            `/requests/${requestId}/offers/${offer.id}/supplier-decline`,
                            {},
                            { preserveScroll: true },
                        )
                    }
                    className={secondaryButtonClass}
                >
                    Decline
                </button>
            </div>
        </form>
    );
}
