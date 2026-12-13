import { useForm } from '@inertiajs/react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { RequestLimits } from '@/components/marketplace/request-form';
import {
    buttonClass,
    Errors,
    inputClass,
    money,
    secondaryButtonClass,
} from '@/lib/shop';

export type OfferOptions = {
    products: {
        id: number;
        name: string;
        image: string | null;
        matches: boolean;
        minOrder: number;
        price: number;
        stock: number | null;
        brokerPriced: boolean;
        commission?: boolean;
        lowestPrice?: number | null;
        highestPrice?: number | null;
        variants: {
            id: number;
            label: string;
            price: number;
            lowestPrice?: number | null;
            highestPrice?: number | null;
            stock: number | null;
        }[];
    }[];
    hasMore?: boolean;
    page?: number;
};

export type OwnOffer = {
    id: number;
    kind: string;
    unitPrice: number;
    deliveryEstimate: string;
    notes: string | null;
    name: string | null;
    description: string | null;
    sourcingDays: number | null;
    publication: string | null;
    supplierId: number | null;
    specifications: { label: string; value: string }[];
    images: { url: string }[];
};

const types = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Two ways to answer a request: a product that is already on Aire, or one the trader will source.
 * The server checks everything again; this form only keeps people from sending what cannot work.
 */
export default function OfferForm({
    requestId,
    quantity,
    isBroker,
    options,
    suppliers,
    limits,
    offer,
}: {
    requestId: number;
    quantity: number;
    isBroker: boolean;
    options: OfferOptions;
    suppliers: { id: number; name: string }[];
    limits: RequestLimits;
    offer?: OwnOffer;
}) {
    const [mode, setMode] = useState<'existing' | 'sourced'>(
        offer?.kind === 'sourced' ? 'sourced' : 'existing',
    );
    const editing = offer !== undefined;
    const form = useForm<{
        kind: string;
        product_id: string;
        product_variant_id: string;
        unit_price: string;
        delivery_estimate: string;
        notes: string;
        name: string;
        description: string;
        sourcing_days: string;
        publication: string;
        supplier_id: string;
        specifications: { label: string; value: string }[];
        photos: File[];
        _method?: string;
    }>({
        kind: mode,
        product_id: '',
        product_variant_id: '',
        unit_price: offer ? String(offer.unitPrice) : '',
        delivery_estimate: offer?.deliveryEstimate ?? '2-3 days',
        notes: offer?.notes ?? '',
        name: offer?.name ?? '',
        description: offer?.description ?? '',
        sourcing_days: offer?.sourcingDays ? String(offer.sourcingDays) : '',
        publication: offer?.publication ?? 'private',
        supplier_id: offer?.supplierId ? String(offer.supplierId) : '',
        specifications: offer?.specifications ?? [],
        photos: [],
    });
    const [problem, setProblem] = useState<string | null>(null);
    const gallery = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);

    // The trader's whole eligible catalogue, found by search and loaded a page at a time.
    const [catalog, setCatalog] = useState(options.products);
    const [more, setMore] = useState(options.hasMore ?? false);
    const [page, setPage] = useState(options.page ?? 1);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const loaded = useRef('');

    const load = (term: string, next: number) => {
        setLoading(true);
        void fetch(
            `/requests/${requestId}/offer-options?search=${encodeURIComponent(term)}&page=${next}`,
            { headers: { Accept: 'application/json' } },
        )
            .then((response) => response.json())
            .then((data: OfferOptions) => {
                setCatalog((current) =>
                    next === 1 ? data.products : [...current, ...data.products],
                );
                setMore(data.hasMore ?? false);
                setPage(data.page ?? next);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        if (loaded.current === search) return;

        const timer = window.setTimeout(() => {
            loaded.current = search;
            load(search, 1);
        }, 300);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const product = catalog.find(
        (item) => String(item.id) === form.data.product_id,
    );
    const variant = product?.variants.find(
        (item) => String(item.id) === form.data.product_variant_id,
    );
    const stock = variant ? variant.stock : (product?.stock ?? null);
    const kept = offer?.images.length ?? 0;
    const total = kept + form.data.photos.length;
    const previews = useMemo(
        () => form.data.photos.map((file) => URL.createObjectURL(file)),
        [form.data.photos],
    );

    useEffect(
        () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
        [previews],
    );

    const addFiles = (list: FileList | null) => {
        if (!list) return;

        const accepted: File[] = [];
        let message: string | null = null;

        for (const file of Array.from(list)) {
            if (!types.includes(file.type)) {
                message = `${file.name} is not a JPG, PNG or WebP photo.`;
            } else if (file.size > limits.maxImageMb * 1024 * 1024) {
                message = `${file.name} is larger than ${limits.maxImageMb} MB.`;
            } else if (total + accepted.length >= limits.maxPhotos) {
                message = `You can add up to ${limits.maxPhotos} photos.`;
            } else {
                accepted.push(file);
            }
        }

        setProblem(message);
        form.setData('photos', [...form.data.photos, ...accepted]);
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (mode === 'sourced' && total < limits.minPhotos) {
            setProblem(
                `Add at least ${limits.minPhotos} photo${limits.minPhotos === 1 ? '' : 's'} of the product.`,
            );

            return;
        }

        form.transform((data) => ({
            ...data,
            kind: mode,
            ...(editing ? { _method: 'put' } : {}),
        }));
        form.post(
            editing
                ? `/requests/${requestId}/offers/${offer.id}`
                : `/requests/${requestId}/offers`,
            { forceFormData: true, preserveScroll: true },
        );
    };

    const selectable = catalog.filter(
        (item) =>
            item.stock === null ||
            item.variants.length > 0 ||
            item.stock >= quantity,
    );

    return (
        <form
            onSubmit={submit}
            className="space-y-3 rounded-xl border border-gray-200 bg-white p-4"
        >
            <h2 className="font-bold text-gray-900">
                {editing ? 'Change your offer' : 'Send an offer'}
            </h2>
            <p className="text-xs text-gray-600">
                Your offer covers all {quantity} items asked for. Only the
                customer can see all offers.
            </p>

            {!editing && (
                <div className="grid grid-cols-2 gap-2 text-sm">
                    {(
                        [
                            ['existing', 'A product on Aire'],
                            ['sourced', 'A product I will source'],
                        ] as const
                    ).map(([value, text]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setMode(value)}
                            className={`rounded-lg border px-3 py-2 font-medium ${mode === value ? 'border-primary bg-primary/10 text-primary' : 'border-gray-300 text-gray-700'}`}
                        >
                            {text}
                        </button>
                    ))}
                </div>
            )}

            {mode === 'existing' && !editing && (
                <>
                    {selectable.length === 0 ? (
                        <p className="text-sm text-gray-700">
                            {isBroker
                                ? 'You have no products you can resell yet. You can still source a product.'
                                : 'You have no products on sale with enough tracked stock. You can still source a product.'}
                        </p>
                    ) : (
                        <>
                            <label className="block text-sm">
                                Find in your products
                                <input
                                    type="search"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder="Search by name"
                                    className={inputClass}
                                />
                            </label>
                            <label className="block text-sm">
                                Product
                                <select
                                    value={form.data.product_id}
                                    onChange={(event) => {
                                        const next = catalog.find(
                                            (item) =>
                                                String(item.id) ===
                                                event.target.value,
                                        );
                                        form.setData((data) => ({
                                            ...data,
                                            product_id: event.target.value,
                                            product_variant_id: '',
                                            unit_price: next
                                                ? String(next.price)
                                                : '',
                                        }));
                                    }}
                                    className={inputClass}
                                >
                                    <option value="">Choose a product</option>
                                    {selectable.map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.name}
                                            {item.matches
                                                ? ''
                                                : ' (other category)'}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {more && (
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => load(search, page + 1)}
                                    className="text-sm font-medium text-primary underline"
                                >
                                    {loading
                                        ? 'Loading…'
                                        : 'Show more products'}
                                </button>
                            )}
                            {product && (
                                <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-2 text-sm">
                                    {product.image && (
                                        <img
                                            src={product.image}
                                            alt=""
                                            width={48}
                                            height={48}
                                            className="size-12 rounded-md object-cover"
                                        />
                                    )}
                                    <p className="text-gray-700">
                                        Photos, description and details are
                                        taken from the product page. Stock:{' '}
                                        {stock === null
                                            ? 'not tracked (cannot be offered)'
                                            : `${stock} free`}
                                    </p>
                                </div>
                            )}
                            {product && product.variants.length > 0 && (
                                <label className="block text-sm">
                                    Option
                                    <select
                                        value={form.data.product_variant_id}
                                        onChange={(event) => {
                                            const next = product.variants.find(
                                                (item) =>
                                                    String(item.id) ===
                                                    event.target.value,
                                            );
                                            form.setData((data) => ({
                                                ...data,
                                                product_variant_id:
                                                    event.target.value,
                                                unit_price: next
                                                    ? String(next.price)
                                                    : data.unit_price,
                                            }));
                                        }}
                                        className={inputClass}
                                    >
                                        <option value="">
                                            Choose an option
                                        </option>
                                        {product.variants.map((item) => (
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.label} ·{' '}
                                                {item.stock === null
                                                    ? 'stock not tracked'
                                                    : `${item.stock} free`}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                        </>
                    )}
                    {product?.brokerPriced && product.commission ? (
                        <p className="text-sm text-gray-700">
                            Price each: {money(variant?.price ?? product.price)}{' '}
                            (the supplier&apos;s price; you earn your commission
                            from it).
                        </p>
                    ) : (
                        <label className="block text-sm">
                            Price per item (UGX)
                            <input
                                required
                                type="number"
                                min={1}
                                value={form.data.unit_price}
                                onChange={(event) =>
                                    form.setData(
                                        'unit_price',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            />
                            {product?.brokerPriced && (
                                <span className="mt-1 block text-xs text-gray-600">
                                    Within your terms with this supplier:{' '}
                                    {money(
                                        variant?.lowestPrice ??
                                            product.lowestPrice ??
                                            0,
                                    )}{' '}
                                    to{' '}
                                    {money(
                                        variant?.highestPrice ??
                                            product.highestPrice ??
                                            0,
                                    )}
                                    .
                                </span>
                            )}
                        </label>
                    )}
                </>
            )}

            {mode === 'existing' && editing && offer && (
                <p className="text-sm text-gray-700">
                    {offer.name}.{' '}
                    {isBroker
                        ? `Price each: ${money(offer.unitPrice)} (within your terms).`
                        : null}
                </p>
            )}

            {mode === 'sourced' && (
                <>
                    <label className="block text-sm">
                        Product name
                        <input
                            required
                            maxLength={255}
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            className={inputClass}
                        />
                    </label>
                    <label className="block text-sm">
                        Description
                        <textarea
                            required
                            minLength={10}
                            maxLength={3000}
                            value={form.data.description}
                            onChange={(event) =>
                                form.setData('description', event.target.value)
                            }
                            className={`${inputClass} min-h-20`}
                        />
                    </label>
                    <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-900">
                            Details (size, colour, brand…)
                        </p>
                        {form.data.specifications.map((row, index) => (
                            <div key={index} className="flex gap-2">
                                <input
                                    aria-label="Detail name"
                                    placeholder="Name"
                                    value={row.label}
                                    onChange={(event) =>
                                        form.setData(
                                            'specifications',
                                            form.data.specifications.map(
                                                (item, at) =>
                                                    at === index
                                                        ? {
                                                              ...item,
                                                              label: event
                                                                  .target.value,
                                                          }
                                                        : item,
                                            ),
                                        )
                                    }
                                    className={inputClass}
                                />
                                <input
                                    aria-label="Detail value"
                                    placeholder="Value"
                                    value={row.value}
                                    onChange={(event) =>
                                        form.setData(
                                            'specifications',
                                            form.data.specifications.map(
                                                (item, at) =>
                                                    at === index
                                                        ? {
                                                              ...item,
                                                              value: event
                                                                  .target.value,
                                                          }
                                                        : item,
                                            ),
                                        )
                                    }
                                    className={inputClass}
                                />
                                <button
                                    type="button"
                                    aria-label="Remove detail"
                                    onClick={() =>
                                        form.setData(
                                            'specifications',
                                            form.data.specifications.filter(
                                                (_, at) => at !== index,
                                            ),
                                        )
                                    }
                                    className="px-1 text-gray-500"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                        ))}
                        {form.data.specifications.length < 12 && (
                            <button
                                type="button"
                                onClick={() =>
                                    form.setData('specifications', [
                                        ...form.data.specifications,
                                        { label: '', value: '' },
                                    ])
                                }
                                className="text-sm font-medium text-primary"
                            >
                                + Add a detail
                            </button>
                        )}
                    </div>

                    <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-900">
                            Photos ({total}/{limits.maxPhotos}) · at least{' '}
                            {limits.minPhotos}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {offer?.images.map((image) => (
                                <img
                                    key={image.url}
                                    src={image.url}
                                    alt=""
                                    width={64}
                                    height={64}
                                    className="size-16 rounded-lg object-cover"
                                />
                            ))}
                            {previews.map((url, index) => (
                                <div key={url} className="relative">
                                    <img
                                        src={url}
                                        alt=""
                                        width={64}
                                        height={64}
                                        className="size-16 rounded-lg object-cover"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Remove photo"
                                        onClick={() =>
                                            form.setData(
                                                'photos',
                                                form.data.photos.filter(
                                                    (_, at) => at !== index,
                                                ),
                                            )
                                        }
                                        className="absolute -top-1.5 -right-1.5 rounded-full bg-gray-900 p-0.5 text-white"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={total >= limits.maxPhotos}
                                onClick={() => gallery.current?.click()}
                                className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
                            >
                                <ImagePlus className="size-4" /> Choose photos
                            </button>
                            <button
                                type="button"
                                disabled={total >= limits.maxPhotos}
                                onClick={() => camera.current?.click()}
                                className={`${secondaryButtonClass} inline-flex items-center gap-1.5`}
                            >
                                <Camera className="size-4" /> Take a photo
                            </button>
                        </div>
                        <input
                            ref={gallery}
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(event) => {
                                addFiles(event.target.files);
                                event.target.value = '';
                            }}
                        />
                        <input
                            ref={camera}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            className="hidden"
                            onChange={(event) => {
                                addFiles(event.target.files);
                                event.target.value = '';
                            }}
                        />
                        {problem && (
                            <p role="alert" className="text-sm text-red-700">
                                {problem}
                            </p>
                        )}
                    </div>

                    <label className="block text-sm">
                        Price per item (UGX)
                        <input
                            required
                            type="number"
                            min={1}
                            value={form.data.unit_price}
                            onChange={(event) =>
                                form.setData('unit_price', event.target.value)
                            }
                            className={inputClass}
                        />
                    </label>
                    <label className="block text-sm">
                        Days to source it
                        <input
                            required
                            type="number"
                            min={1}
                            max={120}
                            value={form.data.sourcing_days}
                            onChange={(event) =>
                                form.setData(
                                    'sourcing_days',
                                    event.target.value,
                                )
                            }
                            className={inputClass}
                        />
                    </label>
                    {isBroker && (
                        <label className="block text-sm">
                            Supplier who will confirm it
                            <select
                                required
                                value={form.data.supplier_id}
                                onChange={(event) =>
                                    form.setData(
                                        'supplier_id',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            >
                                <option value="">Choose a supplier</option>
                                {suppliers.map((supplier) => (
                                    <option
                                        key={supplier.id}
                                        value={supplier.id}
                                    >
                                        {supplier.name}
                                    </option>
                                ))}
                            </select>
                            <span className="mt-1 block text-xs text-gray-600">
                                The customer sees your offer only after this
                                supplier confirms availability, price and your
                                earning terms. The supplier always delivers.
                            </span>
                        </label>
                    )}
                    <fieldset className="space-y-1 text-sm">
                        <legend className="font-medium text-gray-900">
                            After this request
                        </legend>
                        {(
                            [
                                [
                                    'private',
                                    'Keep this product private, for this request only',
                                ],
                                [
                                    'public',
                                    'Ask to publish it on Aire later (needs review)',
                                ],
                            ] as const
                        ).map(([value, text]) => (
                            <label
                                key={value}
                                className="flex items-start gap-2"
                            >
                                <input
                                    type="radio"
                                    name="publication"
                                    checked={form.data.publication === value}
                                    onChange={() =>
                                        form.setData('publication', value)
                                    }
                                    className="mt-1"
                                />
                                {text}
                            </label>
                        ))}
                    </fieldset>
                </>
            )}

            <label className="block text-sm">
                Delivery time
                <input
                    required
                    value={form.data.delivery_estimate}
                    onChange={(event) =>
                        form.setData('delivery_estimate', event.target.value)
                    }
                    className={inputClass}
                />
            </label>
            <label className="block text-sm">
                Notes (optional)
                <textarea
                    value={form.data.notes}
                    onChange={(event) =>
                        form.setData('notes', event.target.value)
                    }
                    className={inputClass}
                />
            </label>
            <Errors errors={form.errors} />
            <button disabled={form.processing} className={buttonClass}>
                {editing ? 'Save offer' : 'Send offer'}
            </button>
        </form>
    );
}
