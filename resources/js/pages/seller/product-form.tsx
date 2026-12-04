import { Link, useForm } from '@inertiajs/react';
import { Check, Eye, Ruler } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import {
    ConfirmDialog,
    fieldClass,
    outlineButton,
    Pill,
    previewToast,
    primaryButton,
} from '@/components/supplier/kit';
import PhotoSlots, {
    orderedFiles,
} from '@/components/supplier/products/photo-slots';
import type { Slots } from '@/components/supplier/products/photo-slots';
import { Errors, money, Photo } from '@/lib/shop';
import type { Category } from '@/lib/shop';

type Variant = {
    id: number | null;
    size: string;
    color: string;
    price: string;
    stock_quantity: string;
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

const sections = [
    ['basics', 'Basic information'],
    ['photos', 'Photos'],
    ['specs', 'Specifications and size'],
    ['pricing', 'Pricing and options'],
    ['stock', 'Stock and delivery'],
    ['brokers', 'Brokers and visibility'],
] as const;

/** Marks fields that show where a feature is going but are not saved yet. */
function NotSaved() {
    return (
        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-sky-800 uppercase">
            Not saved yet
        </span>
    );
}

function Section({
    id,
    title,
    hint,
    children,
    preview = false,
}: {
    id: string;
    title: string;
    hint?: string;
    children: ReactNode;
    preview?: boolean;
}) {
    return (
        <section
            id={id}
            className="scroll-mt-24 rounded-2xl border border-line bg-white p-4 sm:p-6"
        >
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">{title}</h2>
                {preview && <NotSaved />}
            </div>
            {hint && (
                <p className="-mt-2 mb-4 text-sm text-muted-ink">{hint}</p>
            )}
            {children}
        </section>
    );
}

const Field = ({
    label,
    children,
    hint,
}: {
    label: string;
    children: ReactNode;
    hint?: string;
}) => (
    <label className="block text-sm font-medium">
        {label}
        <span className="mt-1 block">{children}</span>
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
        variants: (product?.variants ?? []).map((variant): Variant => ({
            id: variant.id,
            size: variant.size ?? '',
            color: variant.color ?? '',
            price: String(variant.price ?? ''),
            stock_quantity: String(variant.stockQuantity ?? ''),
        })),
        images: [] as File[],
        remove_image_ids: [] as number[],
        primary_image_id: product?.images.find((image) => image.isPrimary)
            ?.id as number | undefined,
    });
    const category = categories.find((item) => item.id === form.data.category);
    const [slots, setSlots] = useState<Slots>({});
    const [cover, setCover] = useState('front');
    const [preview, setPreview] = useState<{ cover: string | null } | null>(
        null,
    );
    // Fields that are shown but not sent to the server yet.
    const [extra, setExtra] = useState({
        brand: '',
        condition: 'New',
        short: '',
        unit: 'cm',
        length: '',
        width: '',
        height: '',
        depth: '',
        weight: '',
        packLength: '',
        packWidth: '',
        packHeight: '',
        packWeight: '',
        wholesale: '',
        sku: '',
        threshold: '5',
        delivery: '',
        requireApproval: true,
        markup: '10',
        brokerStock: '',
        visibility: 'public',
    });
    const set = (key: keyof typeof extra, value: string | boolean) =>
        setExtra((current) => ({ ...current, [key]: value }));

    const keptExisting = (product?.images ?? []).filter(
        (image) => !form.data.remove_image_ids.includes(image.id),
    ).length;
    const newCount = Object.values(slots).filter(Boolean).length;
    const room = Math.max(limits.maxImages - keptExisting, 0);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        // Files can only be sent by POST, so edits spoof the PATCH method.
        form.transform((data) => ({
            ...data,
            // The cover photo goes first, then the other angles in the order they were added.
            images: orderedFiles(slots, cover),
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

    const done: Record<string, boolean> = {
        basics: form.data.name.trim().length > 2 && !!category,
        photos: newCount + keptExisting > 0,
        specs: true,
        pricing: Number(form.data.price) > 0,
        stock: form.data.variants.length > 0 || form.data.stock_quantity !== '',
        brokers: true,
    };

    const dimensionBox = (
        <svg
            viewBox="0 0 180 110"
            role="img"
            aria-label="How to measure: length, width and height of a box"
            className="h-28 w-44 shrink-0"
        >
            <path
                d="M30 40 L90 40 L120 20 L60 20 Z"
                fill="#dbeafe"
                stroke="#2563eb"
                strokeWidth="1.5"
            />
            <rect
                x="30"
                y="40"
                width="60"
                height="50"
                fill="#bfdbfe"
                stroke="#2563eb"
                strokeWidth="1.5"
            />
            <path
                d="M90 40 L120 20 L120 70 L90 90 Z"
                fill="#93c5fd"
                stroke="#2563eb"
                strokeWidth="1.5"
            />
            <text
                x="60"
                y="104"
                textAnchor="middle"
                fontSize="9"
                fill="#0b1f4d"
            >
                Length
            </text>
            <text x="128" y="52" fontSize="9" fill="#0b1f4d">
                Height
            </text>
            <text x="112" y="12" fontSize="9" fill="#0b1f4d">
                Width
            </text>
        </svg>
    );

    return (
        <SellerShell
            title={product ? 'Edit product' : 'Add product'}
            subtitle="Products"
            active="products"
        >
            <form onSubmit={submit} className="mx-auto max-w-5xl">
                <div className="grid gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
                    <nav
                        aria-label="Product sections"
                        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-20 lg:mx-0 lg:block lg:space-y-1 lg:self-start lg:overflow-visible lg:px-0"
                    >
                        {sections.map(([id, text]) => (
                            <a
                                key={id}
                                href={`#${id}`}
                                className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium whitespace-nowrap hover:bg-brand-light lg:border-0 lg:bg-transparent"
                            >
                                <span
                                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${done[id] ? 'bg-green-100 text-green-700' : 'bg-page text-slate-400'}`}
                                >
                                    {done[id] ? (
                                        <Check
                                            aria-hidden="true"
                                            className="h-3 w-3"
                                        />
                                    ) : (
                                        '•'
                                    )}
                                </span>
                                {text}
                            </a>
                        ))}
                    </nav>

                    <div className="min-w-0 space-y-5">
                        <Section id="basics" title="Basic information">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="sm:col-span-2">
                                    <Field label="Product name">
                                        <input
                                            required
                                            value={form.data.name}
                                            onChange={(event) =>
                                                form.setData(
                                                    'name',
                                                    event.target.value,
                                                )
                                            }
                                            className={fieldClass}
                                        />
                                    </Field>
                                </div>
                                <Field label="Category">
                                    <select
                                        required
                                        value={
                                            category ? form.data.category : ''
                                        }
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
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.name}
                                            </option>
                                        ))}
                                    </select>
                                </Field>
                                <Field label="Type (optional)">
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
                                <Field label="Brand (optional)">
                                    <input
                                        value={extra.brand}
                                        onChange={(event) =>
                                            set('brand', event.target.value)
                                        }
                                        className={fieldClass}
                                    />
                                </Field>
                                <Field label="Condition">
                                    <select
                                        value={extra.condition}
                                        onChange={(event) =>
                                            set('condition', event.target.value)
                                        }
                                        className={fieldClass}
                                    >
                                        {[
                                            'New',
                                            'Used, like new',
                                            'Used, good',
                                            'Refurbished',
                                        ].map((value) => (
                                            <option key={value}>{value}</option>
                                        ))}
                                    </select>
                                </Field>
                                <div className="sm:col-span-2">
                                    <Field
                                        label="Short description"
                                        hint="One or two lines that appear in search results. Not saved yet."
                                    >
                                        <input
                                            maxLength={140}
                                            value={extra.short}
                                            onChange={(event) =>
                                                set('short', event.target.value)
                                            }
                                            className={fieldClass}
                                        />
                                    </Field>
                                </div>
                                <div className="sm:col-span-2">
                                    <Field label="Detailed description">
                                        <textarea
                                            value={form.data.description}
                                            onChange={(event) =>
                                                form.setData(
                                                    'description',
                                                    event.target.value,
                                                )
                                            }
                                            className={`${fieldClass} min-h-32 py-2`}
                                        />
                                    </Field>
                                </div>
                            </div>
                            <p className="mt-3 text-xs text-muted-ink">
                                Brand, condition and the short description are
                                shown so you can see the finished form. They are
                                not saved yet.
                            </p>
                        </Section>

                        <Section id="photos" title="Photos">
                            {product && product.images.length > 0 && (
                                <div className="mb-5">
                                    <p className="mb-2 text-sm font-semibold">
                                        Your current photos
                                    </p>
                                    <div className="flex flex-wrap gap-3">
                                        {product.images.map((image) => {
                                            const removed =
                                                form.data.remove_image_ids.includes(
                                                    image.id,
                                                );

                                            return (
                                                <div
                                                    key={image.id}
                                                    className="w-28"
                                                >
                                                    <Photo
                                                        src={image.url}
                                                        alt="Product photo"
                                                        className={`h-28 w-28 rounded-lg ${removed ? 'opacity-30' : ''}`}
                                                    />
                                                    <label className="mt-1 flex min-h-9 items-center gap-1 text-xs">
                                                        <input
                                                            type="radio"
                                                            name="primary"
                                                            checked={
                                                                form.data
                                                                    .primary_image_id ===
                                                                image.id
                                                            }
                                                            onChange={() =>
                                                                form.setData(
                                                                    'primary_image_id',
                                                                    image.id,
                                                                )
                                                            }
                                                        />
                                                        Main photo
                                                    </label>
                                                    <button
                                                        type="button"
                                                        className="min-h-9 text-xs font-semibold text-red-600 underline"
                                                        onClick={() =>
                                                            form.setData(
                                                                'remove_image_ids',
                                                                removed
                                                                    ? form.data.remove_image_ids.filter(
                                                                          (
                                                                              id,
                                                                          ) =>
                                                                              id !==
                                                                              image.id,
                                                                      )
                                                                    : [
                                                                          ...form
                                                                              .data
                                                                              .remove_image_ids,
                                                                          image.id,
                                                                      ],
                                                            )
                                                        }
                                                    >
                                                        {removed
                                                            ? 'Keep'
                                                            : 'Remove'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            <PhotoSlots
                                category={form.data.category}
                                slots={slots}
                                setSlots={setSlots}
                                cover={cover}
                                setCover={setCover}
                                room={room}
                                maxMegabytes={limits.maxMegabytes}
                                existingCount={keptExisting}
                            />
                            <p className="mt-3 text-xs text-muted-ink">
                                Up to {limits.maxImages} photos in all. Which
                                angle each photo shows is for your guidance and
                                is not stored.
                            </p>
                        </Section>

                        <Section id="specs" title="Specifications and size">
                            {category?.details &&
                            category.details.length > 0 ? (
                                <div className="space-y-4">
                                    <p className="text-sm font-semibold">
                                        Details shoppers filter by
                                    </p>
                                    {category.details.map((name) => {
                                        const detail = details[name];

                                        if (
                                            !detail ||
                                            (detail.types &&
                                                !detail.types.includes(
                                                    form.data.subcategory,
                                                ))
                                        ) {
                                            return null;
                                        }

                                        if (detail.options === null) {
                                            return (
                                                <Field
                                                    key={name}
                                                    label={`${detail.label} (optional)`}
                                                >
                                                    <input
                                                        maxLength={60}
                                                        value={
                                                            form.data.details[
                                                                name
                                                            ]?.[0] ?? ''
                                                        }
                                                        onChange={(event) =>
                                                            form.setData(
                                                                'details',
                                                                {
                                                                    ...form.data
                                                                        .details,
                                                                    [name]: [
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    ],
                                                                },
                                                            )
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
                                                <div className="mt-1.5 flex flex-wrap gap-2">
                                                    {Object.entries(
                                                        detail.options,
                                                    ).map(([value, text]) => {
                                                        const on = (
                                                            form.data.details[
                                                                name
                                                            ] ?? []
                                                        ).includes(value);

                                                        return (
                                                            <button
                                                                key={value}
                                                                type="button"
                                                                aria-pressed={
                                                                    on
                                                                }
                                                                onClick={() =>
                                                                    toggleDetail(
                                                                        name,
                                                                        value,
                                                                    )
                                                                }
                                                                className={`min-h-11 rounded-full border px-3.5 text-sm ${on ? 'border-brand bg-brand-light font-semibold text-brand' : 'border-line bg-white hover:border-brand'}`}
                                                            >
                                                                {text}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-ink">
                                    Choose a category to see the details
                                    shoppers filter by.
                                </p>
                            )}

                            <div className="mt-6 rounded-xl bg-page p-4">
                                <div className="mb-3 flex flex-wrap items-center gap-2">
                                    <Ruler
                                        aria-hidden="true"
                                        className="h-4 w-4 text-brand"
                                    />
                                    <h3 className="font-semibold">
                                        Size and weight
                                    </h3>
                                    <NotSaved />
                                </div>
                                <div className="flex flex-col gap-4 md:flex-row">
                                    {dimensionBox}
                                    <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
                                        <Field label="Units">
                                            <select
                                                value={extra.unit}
                                                onChange={(event) =>
                                                    set(
                                                        'unit',
                                                        event.target.value,
                                                    )
                                                }
                                                className={fieldClass}
                                            >
                                                <option>cm</option>
                                                <option>mm</option>
                                                <option>m</option>
                                                <option>inches</option>
                                            </select>
                                        </Field>
                                        {(
                                            [
                                                ['length', 'Length'],
                                                ['width', 'Width'],
                                                ['height', 'Height'],
                                                ['depth', 'Depth'],
                                            ] as const
                                        ).map(([key, text]) => (
                                            <Field
                                                key={key}
                                                label={`${text} (${extra.unit})`}
                                            >
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min={0}
                                                    value={extra[key]}
                                                    onChange={(event) =>
                                                        set(
                                                            key,
                                                            event.target.value,
                                                        )
                                                    }
                                                    className={fieldClass}
                                                />
                                            </Field>
                                        ))}
                                        <Field label="Weight (kg)">
                                            <input
                                                type="number"
                                                inputMode="decimal"
                                                min={0}
                                                value={extra.weight}
                                                onChange={(event) =>
                                                    set(
                                                        'weight',
                                                        event.target.value,
                                                    )
                                                }
                                                className={fieldClass}
                                            />
                                        </Field>
                                    </div>
                                </div>
                                <p className="mt-4 text-sm font-medium">
                                    Packaged size, for delivery
                                </p>
                                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    {(
                                        [
                                            ['packLength', 'Length'],
                                            ['packWidth', 'Width'],
                                            ['packHeight', 'Height'],
                                            ['packWeight', 'Weight (kg)'],
                                        ] as const
                                    ).map(([key, text]) => (
                                        <Field key={key} label={text}>
                                            <input
                                                type="number"
                                                inputMode="decimal"
                                                min={0}
                                                value={extra[key]}
                                                onChange={(event) =>
                                                    set(key, event.target.value)
                                                }
                                                className={fieldClass}
                                            />
                                        </Field>
                                    ))}
                                </div>
                                <p className="mt-3 text-xs text-muted-ink">
                                    Measure the longest side as the length. This
                                    is separate from photos and helps riders and
                                    couriers plan delivery.
                                </p>
                            </div>
                        </Section>

                        <Section id="pricing" title="Pricing and options">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Price (UGX)">
                                    <input
                                        required
                                        type="number"
                                        min={1}
                                        value={form.data.price}
                                        onChange={(event) =>
                                            form.setData(
                                                'price',
                                                event.target.value,
                                            )
                                        }
                                        className={fieldClass}
                                    />
                                </Field>
                                <Field
                                    label="Original price (optional)"
                                    hint="Only for a real discount. Shoppers see it crossed out, with the percentage saved."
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
                                <Field label="Smallest order">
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
                                <Field
                                    label="Wholesale price (UGX, optional)"
                                    hint="For big orders. Not saved yet."
                                >
                                    <input
                                        type="number"
                                        min={1}
                                        value={extra.wholesale}
                                        onChange={(event) =>
                                            set('wholesale', event.target.value)
                                        }
                                        className={fieldClass}
                                    />
                                </Field>
                            </div>

                            <fieldset className="mt-6 space-y-3 rounded-xl bg-page p-4">
                                <legend className="px-1 font-semibold">
                                    Sizes or colours (optional)
                                </legend>
                                {form.data.variants.map((variant, index) => (
                                    <div
                                        key={variant.id ?? `new-${index}`}
                                        className="grid grid-cols-2 gap-2 border-b border-line pb-3 sm:grid-cols-5"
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
                                                min={
                                                    type === 'number'
                                                        ? 0
                                                        : undefined
                                                }
                                                required={
                                                    key === 'stock_quantity'
                                                }
                                                aria-label={text}
                                                placeholder={text}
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
                                    Each option can have its own price and
                                    stock. Prices are in UGX.
                                </p>
                            </fieldset>
                        </Section>

                        <Section id="stock" title="Stock and delivery">
                            <div className="grid gap-4 sm:grid-cols-2">
                                {form.data.variants.length === 0 ? (
                                    <Field label="How many do you have?">
                                        <input
                                            type="number"
                                            min={0}
                                            required={
                                                !product ||
                                                product.stockQuantity !==
                                                    null ||
                                                product.variants.length > 0
                                            }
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
                                    <p className="rounded-lg bg-page px-3 py-2 text-sm text-muted-ink sm:col-span-1">
                                        Stock is set for each size or colour
                                        above.
                                    </p>
                                )}
                                <Field
                                    label="SKU (optional)"
                                    hint="Your own code for this product. Not saved yet."
                                >
                                    <input
                                        value={extra.sku}
                                        onChange={(event) =>
                                            set('sku', event.target.value)
                                        }
                                        className={fieldClass}
                                    />
                                </Field>
                                <Field
                                    label="Warn me when stock reaches"
                                    hint="Not saved yet."
                                >
                                    <input
                                        type="number"
                                        min={0}
                                        value={extra.threshold}
                                        onChange={(event) =>
                                            set('threshold', event.target.value)
                                        }
                                        className={fieldClass}
                                    />
                                </Field>
                                <div className="sm:col-span-2">
                                    <Field
                                        label="Delivery information"
                                        hint="For example: ready to dispatch within a day. Not saved yet."
                                    >
                                        <textarea
                                            rows={2}
                                            value={extra.delivery}
                                            onChange={(event) =>
                                                set(
                                                    'delivery',
                                                    event.target.value,
                                                )
                                            }
                                            className={`${fieldClass} py-2`}
                                        />
                                    </Field>
                                </div>
                            </div>
                        </Section>

                        <Section id="brokers" title="Brokers and visibility">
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
                            {form.data.is_resellable && (
                                <div className="mt-4 grid gap-4 rounded-xl bg-page p-4 sm:grid-cols-2">
                                    <div className="flex items-center gap-2 sm:col-span-2">
                                        <h3 className="font-semibold">
                                            Broker terms
                                        </h3>
                                        <NotSaved />
                                    </div>
                                    <Field label="Base price brokers pay you (UGX)">
                                        <input
                                            readOnly
                                            value={form.data.price}
                                            className={`${fieldClass} bg-white/60`}
                                        />
                                    </Field>
                                    <Field label="Highest markup brokers may add (%)">
                                        <input
                                            type="number"
                                            min={0}
                                            value={extra.markup}
                                            onChange={(event) =>
                                                set(
                                                    'markup',
                                                    event.target.value,
                                                )
                                            }
                                            className={fieldClass}
                                        />
                                    </Field>
                                    <Field
                                        label="Stock set aside for brokers"
                                        hint="Leave empty to share all your stock."
                                    >
                                        <input
                                            type="number"
                                            min={0}
                                            value={extra.brokerStock}
                                            onChange={(event) =>
                                                set(
                                                    'brokerStock',
                                                    event.target.value,
                                                )
                                            }
                                            className={fieldClass}
                                        />
                                    </Field>
                                    <label className="flex min-h-11 items-center gap-3 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={extra.requireApproval}
                                            onChange={(event) =>
                                                set(
                                                    'requireApproval',
                                                    event.target.checked,
                                                )
                                            }
                                            className="h-5 w-5"
                                        />
                                        Brokers need my approval for this
                                        product
                                    </label>
                                    <p className="text-xs text-muted-ink sm:col-span-2">
                                        You are always paid your own price. A
                                        broker’s markup belongs to the broker.
                                    </p>
                                </div>
                            )}
                            <div className="mt-4 max-w-xs">
                                <Field
                                    label="Visibility"
                                    hint="Not saved yet. New products are reviewed before shoppers see them."
                                >
                                    <select
                                        value={extra.visibility}
                                        onChange={(event) =>
                                            set(
                                                'visibility',
                                                event.target.value,
                                            )
                                        }
                                        className={fieldClass}
                                    >
                                        <option value="public">
                                            Visible to shoppers
                                        </option>
                                        <option value="hidden">Hidden</option>
                                    </select>
                                </Field>
                            </div>
                        </Section>

                        <p className="text-xs text-muted-ink">
                            New products, and changes to the name, description,
                            category or photos, are checked before buyers see
                            them.
                        </p>
                        <Errors errors={form.errors} />
                        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
                            <button
                                disabled={form.processing}
                                className={primaryButton}
                            >
                                {form.processing ? 'Saving…' : 'Save product'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const file =
                                        slots[cover as keyof Slots] ??
                                        Object.values(slots).find(Boolean);

                                    setPreview({
                                        cover: file
                                            ? URL.createObjectURL(file)
                                            : null,
                                    });
                                }}
                                className={outlineButton}
                            >
                                <Eye aria-hidden="true" className="h-4 w-4" />
                                Preview
                            </button>
                            <button
                                type="button"
                                onClick={() => previewToast('Saving a draft')}
                                className={outlineButton}
                            >
                                Save draft
                            </button>
                            <Link
                                href="/seller/products"
                                className={`${outlineButton} ml-auto`}
                            >
                                Cancel
                            </Link>
                        </div>
                    </div>
                </div>
            </form>

            {preview && (
                <ConfirmDialog
                    open
                    onClose={() => {
                        if (preview.cover) {
                            URL.revokeObjectURL(preview.cover);
                        }
                        setPreview(null);
                    }}
                    title="How shoppers will see it"
                    description="A preview of your product card."
                    confirm="Close preview"
                    onConfirm={() => undefined}
                >
                    <div className="overflow-hidden rounded-2xl border border-line">
                        <div className="flex aspect-[4/3] items-center justify-center bg-page">
                            {preview.cover ? (
                                <img
                                    src={preview.cover}
                                    alt=""
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <p className="text-sm text-muted-ink">
                                    No new photo yet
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
                            {extra.short && (
                                <p className="text-sm text-muted-ink">
                                    {extra.short}
                                </p>
                            )}
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {category && (
                                    <Pill tone="blue">{category.name}</Pill>
                                )}
                                <Pill tone="grey">{extra.condition}</Pill>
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
