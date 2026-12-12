import { Link, useForm } from '@inertiajs/react';
import { ChevronDown, Eye } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import {
    ConfirmDialog,
    fieldClass,
    outlineButton,
    Pill,
    primaryButton,
} from '@/components/supplier/kit';
import DuplicateProduct from '@/components/supplier/products/duplicate-product';
import PhotoGallery from '@/components/supplier/products/photo-gallery';
import type { GalleryItem } from '@/components/supplier/products/photo-gallery';
import { Errors, money } from '@/lib/shop';
import type { Category } from '@/lib/shop';

type Variant = {
    id: number | null;
    size: string;
    color: string;
    price: string;
    stock_quantity: string;
    stock_loaded?: number;
};

type DetailDefinition = {
    label: string;
    multiple: boolean;
    /** Null for free text, such as brand. */
    options: Record<string, string> | null;
    /** Only these types have it, e.g. sleeves for clothes. */
    types?: string[];
};

type Props = {
    categories: Category[];
    details: Record<string, DetailDefinition>;
    limits: { maxImages: number; maxMegabytes: number };
    shopDeliveryPolicy: string | null;
    brokerLimits: { default: number; maximum: number; markupCap: number };
    measuredCategories: string[];
    product: null | {
        id: number;
        name: string;
        category: string;
        subcategory: string | null;
        description: string | null;
        price: number;
        compareAtPrice: number | null;
        details: Record<string, string[]>;
        stockQuantity: number | null;
        minOrderQuantity: number;
        isResellable: boolean;
        brokerEarningModel: 'markup' | 'commission';
        brokerEarningPercent: number | null;
        maxBrokers: number | null;
        brokerRequiresApproval: boolean;
        sku: string | null;
        weightKg: string | null;
        lengthCm: string | null;
        widthCm: string | null;
        heightCm: string | null;
        packageWeightKg: string | null;
        packageLengthCm: string | null;
        packageWidthCm: string | null;
        packageHeightCm: string | null;
        deliveryNote: string | null;
        variants: {
            id: number;
            size: string | null;
            color: string | null;
            price: number | null;
            stockQuantity: number | null;
        }[];
        images: { id: number; url: string; isPrimary: boolean }[];
    };
};

type SectionId = 'basics' | 'photos' | 'pricing' | 'specs' | 'delivery';

const sectionOf = (key: string): SectionId => {
    if (/^(name|category|subcategory|description)$/.test(key)) {
        return 'basics';
    }
    if (/^(images|image_|primary_image|remove_image)/.test(key)) {
        return 'photos';
    }
    if (
        /^(price|compare_at_price|stock_quantity|stock_loaded|min_order_quantity|sku)$/.test(
            key,
        )
    ) {
        return 'pricing';
    }
    if (
        /^(details|variants|weight_kg|length_cm|width_cm|height_cm)/.test(key)
    ) {
        return 'specs';
    }

    return 'delivery';
};

/** A red asterisk straight after a compulsory label. */
const Star = () => (
    <span className="text-red-600" aria-hidden="true">
        *
    </span>
);

function Section({
    title,
    required,
    open,
    toggle,
    summary,
    problem,
    children,
}: {
    title: string;
    required?: boolean;
    open: boolean;
    toggle: () => void;
    summary?: string;
    problem?: boolean;
    children: ReactNode;
}) {
    return (
        <section className="rounded-2xl border border-line bg-white">
            <button
                type="button"
                aria-expanded={open}
                onClick={toggle}
                className="flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left sm:px-5"
            >
                <h2 className="text-base font-bold">
                    {title}
                    {required && <Star />}
                </h2>
                {problem && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Needs attention
                    </span>
                )}
                {!open && summary && (
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-ink">
                        {summary}
                    </span>
                )}
                <ChevronDown
                    aria-hidden="true"
                    className={`ml-auto h-5 w-5 shrink-0 text-muted-ink transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {/* Kept in the page when closed, so nothing typed is lost. */}
            <div hidden={!open} className="border-t border-line p-3 sm:p-5">
                {children}
            </div>
        </section>
    );
}

const Field = ({
    label,
    required,
    error,
    hint,
    children,
}: {
    label: string;
    required?: boolean;
    error?: string;
    hint?: string;
    children: ReactNode;
}) => (
    <label className="block text-sm font-medium">
        <span>
            {label}
            {required && <Star />}
        </span>
        <span className="mt-1 block">{children}</span>
        {error && (
            <span role="alert" className="mt-1 block text-xs text-red-600">
                {error}
            </span>
        )}
        {hint && (
            <span className="mt-1 block text-xs font-normal text-muted-ink">
                {hint}
            </span>
        )}
    </label>
);

export default function ProductForm({
    categories,
    details,
    limits,
    shopDeliveryPolicy,
    brokerLimits,
    measuredCategories,
    product,
}: Props) {
    const form = useForm({
        name: product?.name ?? '',
        category: product?.category ?? '',
        subcategory: product?.subcategory ?? '',
        description: product?.description ?? '',
        price: product ? String(product.price) : '',
        compare_at_price: String(product?.compareAtPrice ?? ''),
        details: (product?.details ?? {}) as Record<string, string[]>,
        stock_quantity: String(product?.stockQuantity ?? ''),
        min_order_quantity: String(product?.minOrderQuantity ?? 1),
        is_resellable: product?.isResellable ?? true,
        broker_earning_model: product?.brokerEarningModel ?? 'markup',
        broker_earning_percent: String(product?.brokerEarningPercent ?? ''),
        max_brokers: String(product?.maxBrokers ?? ''),
        broker_requires_approval: product?.brokerRequiresApproval ?? false,
        sku: product?.sku ?? '',
        weight_kg: String(product?.weightKg ?? ''),
        length_cm: String(product?.lengthCm ?? ''),
        width_cm: String(product?.widthCm ?? ''),
        height_cm: String(product?.heightCm ?? ''),
        package_weight_kg: String(product?.packageWeightKg ?? ''),
        package_length_cm: String(product?.packageLengthCm ?? ''),
        package_width_cm: String(product?.packageWidthCm ?? ''),
        package_height_cm: String(product?.packageHeightCm ?? ''),
        delivery_note: product?.deliveryNote ?? '',
        // The counts this form was opened with, so a sale made meanwhile is kept.
        stock_loaded: product?.stockQuantity ?? undefined,
        variants: (product?.variants ?? []).map((variant): Variant => ({
            id: variant.id,
            size: variant.size ?? '',
            color: variant.color ?? '',
            price: String(variant.price ?? ''),
            stock_quantity: String(variant.stockQuantity ?? ''),
            stock_loaded: variant.stockQuantity ?? undefined,
        })),
    });
    const category = categories.find((item) => item.id === form.data.category);

    const [items, setItems] = useState<GalleryItem[]>(() =>
        (product?.images ?? []).map((image) => ({
            key: `img-${image.id}`,
            id: image.id,
            file: null,
            url: image.url,
        })),
    );
    const [cover, setCover] = useState<string | null>(() => {
        const main = product?.images.find((image) => image.isPrimary);

        return main
            ? `img-${main.id}`
            : product?.images[0]
              ? `img-${product.images[0].id}`
              : null;
    });
    const [open, setOpen] = useState<Record<SectionId, boolean>>({
        basics: true,
        photos: false,
        pricing: false,
        specs: false,
        delivery: false,
    });
    const [preview, setPreview] = useState(false);
    const root = useRef<HTMLFormElement>(null);

    // Sections with a validation error open by themselves.
    const errorKeys = Object.keys(form.errors).join('|');
    useEffect(() => {
        const keys = errorKeys === '' ? [] : errorKeys.split('|');

        if (keys.length === 0) {
            return;
        }

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setOpen((current) => {
            const next = { ...current };
            keys.forEach((key) => {
                next[sectionOf(key)] = true;
            });

            return next;
        });
    }, [errorKeys]);

    const problems = new Set(Object.keys(form.errors).map(sectionOf));
    const toggle = (id: SectionId) =>
        setOpen((current) => ({ ...current, [id]: !current[id] }));

    const needsStock =
        form.data.variants.length === 0 &&
        (!product ||
            product.stockQuantity !== null ||
            product.variants.length > 0);

    /** The compulsory fields, checked before sending so the right section opens. */
    const missing = () => {
        const found: Record<string, string> = {};

        if (form.data.name.trim() === '') {
            found.name = 'Enter the product name.';
        }
        if (!category) {
            found.category = 'Choose a category.';
        }
        if (form.data.description.trim() === '') {
            found.description = 'Describe the product for buyers.';
        }
        if (items.length === 0) {
            found.images = 'Add at least one photo of the product.';
        }
        if (!(Number(form.data.price) > 0)) {
            found.price = 'Enter the price.';
        }
        if (needsStock && form.data.stock_quantity === '') {
            found.stock_quantity = 'Enter how many you have in stock.';
        }

        return found;
    };

    const submit = (
        event: { preventDefault: () => void },
        addAnother = false,
    ) => {
        event.preventDefault();

        const found = missing();

        if (Object.keys(found).length > 0) {
            form.clearErrors();
            Object.entries(found).forEach(([key, message]) =>
                form.setError(key as keyof typeof form.data, message),
            );
            requestAnimationFrame(() =>
                root.current
                    ?.querySelector('[role="alert"]')
                    ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
            );

            return;
        }

        // New photos are sent in the order shown; the tokens say how all photos are arranged.
        let uploads = 0;
        const tokens = items.map((item) =>
            item.id === null ? `new:${uploads++}` : String(item.id),
        );
        const coverItem = items.findIndex((item) => item.key === cover);
        const kept = new Set(items.map((item) => item.id));

        // Files can only be sent by POST, so edits spoof the PATCH method.
        form.transform((data) => ({
            ...data,
            images: items.flatMap((item) => (item.file ? [item.file] : [])),
            image_order: tokens,
            image_cover: coverItem >= 0 ? tokens[coverItem] : undefined,
            remove_image_ids: (product?.images ?? [])
                .filter((image) => !kept.has(image.id))
                .map((image) => image.id),
            // One-choice details are sent as text, the others as lists.
            details: Object.fromEntries(
                (category?.details ?? []).map((name) => {
                    const types = details[name]?.types;

                    // A field hidden for this type is cleared, not kept.
                    if (types && !types.includes(data.subcategory)) {
                        return [name, details[name]?.multiple ? [] : ''];
                    }

                    const values = data.details[name] ?? [];

                    return [
                        name,
                        details[name]?.multiple ? values : (values[0] ?? ''),
                    ];
                }),
            ),
            is_resellable: data.is_resellable ? 1 : 0,
            broker_requires_approval: data.broker_requires_approval ? 1 : 0,
            ...(addAnother ? { add_another: 1 } : {}),
            ...(product ? { _method: 'patch' } : {}),
        }));
        form.post(
            product ? `/seller/products/${product.id}` : '/seller/products',
            { forceFormData: true, preserveScroll: true },
        );
    };

    const toggleDetail = (name: string, value: string) => {
        const current = form.data.details[name] ?? [];
        const next = current.includes(value)
            ? current.filter((item) => item !== value)
            : details[name]?.multiple
              ? [...current, value]
              : [value];

        form.setData('details', { ...form.data.details, [name]: next });
    };

    const setVariant = (index: number, key: keyof Variant, value: string) =>
        form.setData(
            'variants',
            form.data.variants.map((variant, i) =>
                i === index ? { ...variant, [key]: value } : variant,
            ),
        );

    const visibleDetails = (category?.details ?? []).filter((name) => {
        const detail = details[name];

        return (
            detail &&
            (!detail.types || detail.types.includes(form.data.subcategory))
        );
    });

    const error = (key: string) =>
        (form.errors as Record<string, string | undefined>)[key];

    const measured = measuredCategories.includes(form.data.category);

    const sizeInput = (
        key: 'weight_kg' | 'length_cm' | 'width_cm' | 'height_cm',
        text: string,
    ) => (
        <Field label={text} error={error(key)}>
            <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={form.data[key]}
                onChange={(event) => form.setData(key, event.target.value)}
                className={fieldClass}
            />
        </Field>
    );

    const numberInput = (
        key:
            | 'package_weight_kg'
            | 'package_length_cm'
            | 'package_width_cm'
            | 'package_height_cm',
        text: string,
    ) => (
        <Field label={text} error={error(key)}>
            <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={form.data[key]}
                onChange={(event) => form.setData(key, event.target.value)}
                className={fieldClass}
            />
        </Field>
    );

    return (
        <SellerShell
            title={product ? 'Edit product' : 'Add product'}
            subtitle="Products"
            active="products"
        >
            <form
                ref={root}
                noValidate
                onSubmit={(event) => submit(event)}
                className="mx-auto max-w-3xl space-y-3"
            >
                <Section
                    title="Basic information"
                    required
                    open={open.basics}
                    toggle={() => toggle('basics')}
                    problem={problems.has('basics')}
                    summary={[form.data.name, category?.name]
                        .filter(Boolean)
                        .join(' · ')}
                >
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                            <Field
                                label="Product name"
                                required
                                error={error('name')}
                            >
                                <input
                                    aria-required="true"
                                    value={form.data.name}
                                    onChange={(event) =>
                                        form.setData('name', event.target.value)
                                    }
                                    className={fieldClass}
                                />
                            </Field>
                        </div>
                        <Field
                            label="Category"
                            required
                            error={error('category')}
                        >
                            <select
                                aria-required="true"
                                value={category ? form.data.category : ''}
                                onChange={(event) =>
                                    form.setData((data) => ({
                                        ...data,
                                        category: event.target.value,
                                        subcategory: '',
                                    }))
                                }
                                className={fieldClass}
                            >
                                <option value="">Choose…</option>
                                {categories.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Type" error={error('subcategory')}>
                            <select
                                value={form.data.subcategory}
                                onChange={(event) =>
                                    form.setData(
                                        'subcategory',
                                        event.target.value,
                                    )
                                }
                                className={fieldClass}
                            >
                                <option value="">Choose…</option>
                                {category?.subcategories.map((item) => (
                                    <option key={item}>{item}</option>
                                ))}
                            </select>
                        </Field>
                        <div className="sm:col-span-2">
                            <Field
                                label="Description"
                                required
                                error={error('description')}
                                hint="What it is, what it is made of, and anything a buyer should know."
                            >
                                <textarea
                                    aria-required="true"
                                    rows={4}
                                    maxLength={5000}
                                    value={form.data.description}
                                    onChange={(event) =>
                                        form.setData(
                                            'description',
                                            event.target.value,
                                        )
                                    }
                                    className={`${fieldClass} py-2`}
                                />
                            </Field>
                        </div>
                    </div>
                </Section>

                <Section
                    title="Product photos"
                    required
                    open={open.photos}
                    toggle={() => toggle('photos')}
                    problem={problems.has('photos')}
                    summary={
                        items.length === 0
                            ? 'No photos yet'
                            : `${items.length} ${items.length === 1 ? 'photo' : 'photos'}`
                    }
                >
                    <PhotoGallery
                        items={items}
                        setItems={setItems}
                        cover={cover}
                        setCover={setCover}
                        max={limits.maxImages}
                        maxMegabytes={limits.maxMegabytes}
                    />
                    {(error('images') || error('images.0')) && (
                        <p role="alert" className="mt-2 text-xs text-red-600">
                            {error('images') ?? error('images.0')}
                        </p>
                    )}
                </Section>

                <Section
                    title="Pricing and stock"
                    required
                    open={open.pricing}
                    toggle={() => toggle('pricing')}
                    problem={problems.has('pricing')}
                    summary={[
                        form.data.price ? money(form.data.price) : '',
                        form.data.variants.length > 0
                            ? `${form.data.variants.length} options`
                            : form.data.stock_quantity !== ''
                              ? `${form.data.stock_quantity} in stock`
                              : '',
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                >
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Field
                            label="Price (UGX)"
                            required
                            error={error('price')}
                        >
                            <input
                                aria-required="true"
                                type="number"
                                min={1}
                                value={form.data.price}
                                onChange={(event) =>
                                    form.setData('price', event.target.value)
                                }
                                className={fieldClass}
                            />
                        </Field>
                        <Field
                            label="Original price"
                            error={error('compare_at_price')}
                        >
                            <input
                                type="number"
                                min={1}
                                value={form.data.compare_at_price}
                                onChange={(event) =>
                                    form.setData(
                                        'compare_at_price',
                                        event.target.value,
                                    )
                                }
                                className={fieldClass}
                            />
                        </Field>
                        <Field
                            label="Smallest order"
                            error={error('min_order_quantity')}
                        >
                            <input
                                type="number"
                                min={1}
                                value={form.data.min_order_quantity}
                                onChange={(event) =>
                                    form.setData(
                                        'min_order_quantity',
                                        event.target.value,
                                    )
                                }
                                className={fieldClass}
                            />
                        </Field>
                        {form.data.variants.length === 0 ? (
                            <Field
                                label="In stock"
                                required={needsStock}
                                error={error('stock_quantity')}
                            >
                                <input
                                    aria-required={needsStock}
                                    type="number"
                                    min={0}
                                    value={form.data.stock_quantity}
                                    onChange={(event) =>
                                        form.setData(
                                            'stock_quantity',
                                            event.target.value,
                                        )
                                    }
                                    className={fieldClass}
                                />
                            </Field>
                        ) : (
                            <p className="rounded-lg bg-page px-3 py-2 text-xs text-muted-ink sm:self-end">
                                Stock is set for each option under
                                Specifications and variants.
                            </p>
                        )}
                        <Field
                            label="Your product code (SKU)"
                            error={error('sku')}
                        >
                            <input
                                maxLength={60}
                                value={form.data.sku}
                                onChange={(event) =>
                                    form.setData('sku', event.target.value)
                                }
                                className={fieldClass}
                            />
                        </Field>
                    </div>
                    <p className="mt-2 text-xs text-muted-ink">
                        Add an original price only for a real discount: shoppers
                        see it crossed out. Low-stock alerts are set under
                        Inventory.
                    </p>
                </Section>

                <Section
                    title="Specifications and variants"
                    open={open.specs}
                    toggle={() => toggle('specs')}
                    problem={problems.has('specs')}
                    summary={
                        form.data.variants.length > 0
                            ? `${form.data.variants.length} options`
                            : 'Details shoppers filter by'
                    }
                >
                    {visibleDetails.length > 0 ? (
                        <div className="space-y-3">
                            {visibleDetails.map((name) => {
                                const detail = details[name];

                                if (detail.options === null) {
                                    return (
                                        <Field key={name} label={detail.label}>
                                            <input
                                                maxLength={60}
                                                value={
                                                    form.data.details[
                                                        name
                                                    ]?.[0] ?? ''
                                                }
                                                onChange={(event) =>
                                                    form.setData('details', {
                                                        ...form.data.details,
                                                        [name]: [
                                                            event.target.value,
                                                        ],
                                                    })
                                                }
                                                className={fieldClass}
                                            />
                                        </Field>
                                    );
                                }

                                return (
                                    <div key={name}>
                                        <p className="text-sm font-medium">
                                            {detail.label}
                                            <span className="font-normal text-muted-ink">
                                                {detail.multiple
                                                    ? ' (choose any)'
                                                    : ' (choose one)'}
                                            </span>
                                        </p>
                                        <div className="mt-1 flex flex-wrap gap-1.5">
                                            {Object.entries(detail.options).map(
                                                ([value, text]) => {
                                                    const on = (
                                                        form.data.details[
                                                            name
                                                        ] ?? []
                                                    ).includes(value);

                                                    return (
                                                        <button
                                                            key={value}
                                                            type="button"
                                                            aria-pressed={on}
                                                            onClick={() =>
                                                                toggleDetail(
                                                                    name,
                                                                    value,
                                                                )
                                                            }
                                                            className={`min-h-9 rounded-full border px-3 text-sm ${on ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-line bg-white hover:border-brand'}`}
                                                        >
                                                            {text}
                                                        </button>
                                                    );
                                                },
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-ink">
                            {category
                                ? 'This category has no extra details to fill in.'
                                : 'Choose a category in Basic information to see the details that apply.'}
                        </p>
                    )}

                    <div className="mt-4">
                        <p className="text-sm font-medium">Size and weight</p>
                        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {sizeInput('weight_kg', 'Weight (kg)')}
                            {measured && (
                                <>
                                    {sizeInput('length_cm', 'Length (cm)')}
                                    {sizeInput('width_cm', 'Width (cm)')}
                                    {sizeInput('height_cm', 'Height (cm)')}
                                </>
                            )}
                        </div>
                    </div>

                    <fieldset className="mt-4 space-y-2 rounded-xl bg-page p-3">
                        <legend className="px-1 text-sm font-semibold">
                            Sizes or colours
                        </legend>
                        {form.data.variants.map((variant, index) => (
                            <div
                                key={variant.id ?? `new-${index}`}
                                className="grid grid-cols-2 gap-2 border-b border-line pb-2 sm:grid-cols-5"
                            >
                                {(
                                    [
                                        ['size', 'Size', 'text'],
                                        ['color', 'Colour', 'text'],
                                        [
                                            'price',
                                            'Price if different',
                                            'number',
                                        ],
                                        [
                                            'stock_quantity',
                                            'In stock',
                                            'number',
                                        ],
                                    ] as const
                                ).map(([key, text, type]) => (
                                    <input
                                        key={key}
                                        type={type}
                                        min={type === 'number' ? 0 : undefined}
                                        aria-label={text}
                                        placeholder={
                                            key === 'stock_quantity'
                                                ? 'In stock *'
                                                : text
                                        }
                                        value={variant[key]}
                                        onChange={(event) =>
                                            setVariant(
                                                index,
                                                key,
                                                event.target.value,
                                            )
                                        }
                                        className={fieldClass}
                                    />
                                ))}
                                <button
                                    type="button"
                                    onClick={() =>
                                        form.setData(
                                            'variants',
                                            form.data.variants.filter(
                                                (_, i) => i !== index,
                                            ),
                                        )
                                    }
                                    className="min-h-11 text-sm font-semibold text-red-600 underline"
                                >
                                    Remove
                                </button>
                            </div>
                        ))}
                        {Object.keys(form.errors)
                            .filter((key) => key.startsWith('variants'))
                            .map((key) => (
                                <p
                                    key={key}
                                    role="alert"
                                    className="text-xs text-red-600"
                                >
                                    {error(key)}
                                </p>
                            ))}
                        <button
                            type="button"
                            onClick={() =>
                                form.setData('variants', [
                                    ...form.data.variants,
                                    {
                                        id: null,
                                        size: '',
                                        color: '',
                                        price: '',
                                        stock_quantity: '',
                                    },
                                ])
                            }
                            className={outlineButton}
                        >
                            Add a size or colour
                        </button>
                        <p className="text-xs text-muted-ink">
                            Each option can have its own price and stock, and a
                            size or a colour is needed.
                        </p>
                    </fieldset>
                </Section>

                <Section
                    title="Delivery and broker settings"
                    open={open.delivery}
                    toggle={() => toggle('delivery')}
                    problem={problems.has('delivery')}
                    summary={
                        form.data.is_resellable
                            ? 'Brokers can resell'
                            : 'Not open to brokers'
                    }
                >
                    <p className="text-xs text-muted-ink">
                        Delivery follows your shop's delivery policy
                        {shopDeliveryPolicy
                            ? `: “${shopDeliveryPolicy.slice(0, 140)}${shopDeliveryPolicy.length > 140 ? '…' : ''}”`
                            : '. You can write one under My Shop'}
                        . Add a note here only if this product is different.
                    </p>
                    <div className="mt-2 grid gap-3">
                        <Field
                            label="Delivery note for this product"
                            error={error('delivery_note')}
                        >
                            <textarea
                                rows={2}
                                maxLength={500}
                                value={form.data.delivery_note}
                                onChange={(event) =>
                                    form.setData(
                                        'delivery_note',
                                        event.target.value,
                                    )
                                }
                                className={`${fieldClass} py-2`}
                            />
                        </Field>
                        <div>
                            <p className="text-sm font-medium">
                                Packaged for delivery
                            </p>
                            <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {numberInput(
                                    'package_weight_kg',
                                    'Weight (kg)',
                                )}
                                {numberInput(
                                    'package_length_cm',
                                    'Length (cm)',
                                )}
                                {numberInput('package_width_cm', 'Width (cm)')}
                                {numberInput(
                                    'package_height_cm',
                                    'Height (cm)',
                                )}
                            </div>
                        </div>
                        <label className="flex min-h-11 items-center gap-3 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.is_resellable}
                                onChange={(event) =>
                                    form.setData(
                                        'is_resellable',
                                        event.target.checked,
                                    )
                                }
                                className="h-5 w-5"
                            />
                            Allow my approved brokers to resell this product
                        </label>
                        <p className="text-xs text-muted-ink">
                            Brokers share your stock. They never get a copy of
                            the product, and you can only be paid after the Aire
                            fee and the broker's earning below.
                        </p>
                        {form.data.is_resellable && (
                            <div className="border-border-soft grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
                                <Field
                                    label="How brokers earn"
                                    error={form.errors.broker_earning_model}
                                    hint={
                                        form.data.broker_earning_model ===
                                        'commission'
                                            ? 'Brokers sell at your price. Their commission comes out of your amount.'
                                            : 'Brokers add a markup to your price. You keep your price.'
                                    }
                                >
                                    <select
                                        value={form.data.broker_earning_model}
                                        onChange={(event) =>
                                            form.setData(
                                                'broker_earning_model',
                                                event.target.value as
                                                    | 'markup'
                                                    | 'commission',
                                            )
                                        }
                                        className="border-border-soft h-11 w-full rounded-lg border bg-white px-3 text-sm"
                                    >
                                        <option value="markup">
                                            Markup on my price
                                        </option>
                                        <option value="commission">
                                            Commission from my price
                                        </option>
                                    </select>
                                </Field>
                                <Field
                                    label={
                                        form.data.broker_earning_model ===
                                        'commission'
                                            ? 'Commission (%)'
                                            : 'Most a broker may add (%)'
                                    }
                                    error={form.errors.broker_earning_percent}
                                    hint={
                                        form.data.broker_earning_model ===
                                        'commission'
                                            ? 'Required. Paid to the broker for each sale.'
                                            : `Optional. Never above ${brokerLimits.markupCap}%, the platform limit.`
                                    }
                                >
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step="0.01"
                                        inputMode="decimal"
                                        value={form.data.broker_earning_percent}
                                        onChange={(event) =>
                                            form.setData(
                                                'broker_earning_percent',
                                                event.target.value,
                                            )
                                        }
                                        className="border-border-soft h-11 w-full rounded-lg border bg-white px-3 text-sm"
                                    />
                                </Field>
                                <Field
                                    label="Most brokers for this product"
                                    error={form.errors.max_brokers}
                                    hint={`Leave empty for the usual ${brokerLimits.default}. Up to ${brokerLimits.maximum}.`}
                                >
                                    <input
                                        type="number"
                                        min={1}
                                        max={brokerLimits.maximum}
                                        inputMode="numeric"
                                        value={form.data.max_brokers}
                                        onChange={(event) =>
                                            form.setData(
                                                'max_brokers',
                                                event.target.value,
                                            )
                                        }
                                        className="border-border-soft h-11 w-full rounded-lg border bg-white px-3 text-sm"
                                    />
                                </Field>
                                <label className="flex min-h-11 items-center gap-3 self-end text-sm">
                                    <input
                                        type="checkbox"
                                        checked={
                                            form.data.broker_requires_approval
                                        }
                                        onChange={(event) =>
                                            form.setData(
                                                'broker_requires_approval',
                                                event.target.checked,
                                            )
                                        }
                                        className="h-5 w-5"
                                    />
                                    I approve each broker for this product
                                </label>
                            </div>
                        )}
                    </div>
                </Section>

                <p className="text-xs text-muted-ink">
                    New products, and changes to the name, description, category
                    or photos, are checked before buyers see them.
                </p>
                <Errors
                    errors={Object.fromEntries(
                        Object.entries(form.errors).filter(
                            ([key]) =>
                                ![
                                    'name',
                                    'category',
                                    'subcategory',
                                    'description',
                                    'price',
                                    'compare_at_price',
                                    'stock_quantity',
                                    'min_order_quantity',
                                    'sku',
                                    'delivery_note',
                                    'broker_earning_model',
                                    'broker_earning_percent',
                                    'max_brokers',
                                    'images',
                                    'weight_kg',
                                    'length_cm',
                                    'width_cm',
                                    'height_cm',
                                ].includes(key) &&
                                !key.startsWith('variants') &&
                                !key.startsWith('package_'),
                        ),
                    )}
                />
                <div className="sticky bottom-0 z-10 -mx-3 flex flex-wrap items-center gap-2 border-t border-line bg-white/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
                    <button
                        disabled={form.processing}
                        className={primaryButton}
                    >
                        {form.processing ? 'Saving…' : 'Save product'}
                    </button>
                    {!product && (
                        <button
                            type="button"
                            disabled={form.processing}
                            onClick={(event) => submit(event, true)}
                            className={outlineButton}
                        >
                            Save and add another
                        </button>
                    )}
                    {product && (
                        <DuplicateProduct
                            productId={product.id}
                            hasPhotos={items.length > 0}
                        />
                    )}
                    <button
                        type="button"
                        onClick={() => setPreview(true)}
                        className={outlineButton}
                    >
                        <Eye aria-hidden="true" className="h-4 w-4" />
                        Preview
                    </button>
                    <Link
                        href="/seller/products"
                        className={`${outlineButton} ml-auto`}
                    >
                        Cancel
                    </Link>
                </div>
            </form>

            {preview && (
                <ConfirmDialog
                    open
                    onClose={() => setPreview(false)}
                    title="How shoppers will see it"
                    description="A preview of your product card."
                    confirm="Close preview"
                    onConfirm={() => undefined}
                >
                    <div className="overflow-hidden rounded-2xl border border-line">
                        <div className="flex aspect-[4/3] items-center justify-center bg-page">
                            {items.find((item) => item.key === cover) ? (
                                <img
                                    src={
                                        items.find((item) => item.key === cover)
                                            ?.url
                                    }
                                    alt=""
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <p className="text-sm text-muted-ink">
                                    No photo yet
                                </p>
                            )}
                        </div>
                        <div className="space-y-1 p-4">
                            <p className="font-semibold">
                                {form.data.name || 'Product name'}
                            </p>
                            <p className="text-lg font-bold text-brand">
                                {form.data.price
                                    ? money(form.data.price)
                                    : 'UGX 0'}
                            </p>
                            {form.data.description && (
                                <p className="line-clamp-3 text-sm text-muted-ink">
                                    {form.data.description}
                                </p>
                            )}
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {category && (
                                    <Pill tone="blue">{category.name}</Pill>
                                )}
                                {form.data.is_resellable && (
                                    <Pill tone="green">Brokers can resell</Pill>
                                )}
                            </div>
                        </div>
                    </div>
                </ConfirmDialog>
            )}
        </SellerShell>
    );
}
