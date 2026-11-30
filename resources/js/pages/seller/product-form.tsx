import { Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import {
    buttonClass,
    Errors,
    inputClass,
    Photo,
    secondaryButtonClass,
} from '@/lib/shop';
import type { Category } from '@/lib/shop';

type Variant = {
    id: number | null;
    size: string;
    color: string;
    price: string;
    stock_quantity: string;
};

type Props = {
    categories: Category[];
    limits: { maxImages: number; maxMegabytes: number };
    product: null | {
        id: number;
        name: string;
        category: string;
        subcategory: string | null;
        description: string | null;
        price: number;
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

export default function ProductForm({ categories, limits, product }: Props) {
    const form = useForm({
        name: product?.name ?? '',
        category: product?.category ?? '',
        subcategory: product?.subcategory ?? '',
        description: product?.description ?? '',
        price: product ? String(product.price) : '',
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

    const submit = (event: FormEvent) => {
        event.preventDefault();
        // Files can only be sent by POST, so edits spoof the PATCH method.
        form.transform((data) => ({
            ...data,
            is_resellable: data.is_resellable ? 1 : 0,
            ...(product ? { _method: 'patch' } : {}),
        }));
        form.post(
            product ? `/seller/products/${product.id}` : '/seller/products',
            { forceFormData: true, preserveScroll: true },
        );
    };

    const setVariant = (index: number, key: keyof Variant, value: string) =>
        form.setData(
            'variants',
            form.data.variants.map((variant, i) =>
                i === index ? { ...variant, [key]: value } : variant,
            ),
        );

    return (
        <SellerShell
            title={product ? 'Edit product' : 'Add product'}
            active="products"
        >
            <h1 className="mb-4 text-xl font-bold">
                {product ? 'Edit product' : 'Add a product'}
            </h1>
            <form onSubmit={submit} className="max-w-2xl space-y-5">
                <fieldset className="space-y-2 rounded-xl border border-gray-200 bg-white p-4">
                    <legend className="px-1 font-semibold">Photos</legend>
                    {product && product.images.length > 0 && (
                        <div className="flex flex-wrap gap-3">
                            {product.images.map((image) => {
                                const removed =
                                    form.data.remove_image_ids.includes(
                                        image.id,
                                    );

                                return (
                                    <div key={image.id} className="w-28">
                                        <Photo
                                            src={image.url}
                                            alt="Product photo"
                                            className={`h-28 w-28 rounded-lg ${removed ? 'opacity-30' : ''}`}
                                        />
                                        <label className="mt-1 flex items-center gap-1 text-xs">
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
                                            className="text-xs font-semibold text-red-600 underline"
                                            onClick={() =>
                                                form.setData(
                                                    'remove_image_ids',
                                                    removed
                                                        ? form.data.remove_image_ids.filter(
                                                              (id) =>
                                                                  id !==
                                                                  image.id,
                                                          )
                                                        : [
                                                              ...form.data
                                                                  .remove_image_ids,
                                                              image.id,
                                                          ],
                                                )
                                            }
                                        >
                                            {removed ? 'Keep' : 'Remove'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        aria-label="Add photos"
                        onChange={(event) =>
                            form.setData(
                                'images',
                                Array.from(event.target.files ?? []),
                            )
                        }
                        className="block w-full text-sm"
                    />
                    <p className="text-xs text-gray-600">
                        Up to {limits.maxImages} photos, {limits.maxMegabytes}{' '}
                        MB each.
                    </p>
                </fieldset>

                <label className="block text-sm font-medium">
                    Product name
                    <input
                        required
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">
                        Category
                        <select
                            required
                            value={category ? form.data.category : ''}
                            onChange={(event) =>
                                form.setData((data) => ({
                                    ...data,
                                    category: event.target.value,
                                    subcategory: '',
                                }))
                            }
                            className={inputClass}
                        >
                            <option value="">Choose…</option>
                            {categories.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block text-sm font-medium">
                        Type (optional)
                        <select
                            value={form.data.subcategory}
                            onChange={(event) =>
                                form.setData('subcategory', event.target.value)
                            }
                            className={inputClass}
                        >
                            <option value="">Choose…</option>
                            {category?.subcategories.map((item) => (
                                <option key={item}>{item}</option>
                            ))}
                        </select>
                    </label>
                    <label className="block text-sm font-medium">
                        Price (UGX)
                        <input
                            required
                            type="number"
                            min={1}
                            value={form.data.price}
                            onChange={(event) =>
                                form.setData('price', event.target.value)
                            }
                            className={inputClass}
                        />
                    </label>
                    {form.data.variants.length === 0 && (
                        <label className="block text-sm font-medium">
                            How many do you have?
                            <input
                                type="number"
                                min={0}
                                required={
                                    !product ||
                                    product.stockQuantity !== null ||
                                    product.variants.length > 0
                                }
                                value={form.data.stock_quantity}
                                onChange={(event) =>
                                    form.setData(
                                        'stock_quantity',
                                        event.target.value,
                                    )
                                }
                                className={inputClass}
                            />
                        </label>
                    )}
                    <label className="block text-sm font-medium">
                        Smallest order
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
                            className={inputClass}
                        />
                    </label>
                </div>
                <label className="block text-sm font-medium">
                    Description
                    <textarea
                        value={form.data.description}
                        onChange={(event) =>
                            form.setData('description', event.target.value)
                        }
                        className={`${inputClass} min-h-28`}
                    />
                </label>

                <fieldset className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
                    <legend className="px-1 font-semibold">
                        Sizes or colours (optional)
                    </legend>
                    {form.data.variants.map((variant, index) => (
                        <div
                            key={variant.id ?? `new-${index}`}
                            className="grid grid-cols-2 gap-2 border-b border-gray-100 pb-3 sm:grid-cols-5"
                        >
                            {(
                                [
                                    ['size', 'Size', 'text'],
                                    ['color', 'Colour', 'text'],
                                    ['price', 'Price if different', 'number'],
                                    ['stock_quantity', 'In stock', 'number'],
                                ] as const
                            ).map(([key, text, type]) => (
                                <input
                                    key={key}
                                    type={type}
                                    min={type === 'number' ? 0 : undefined}
                                    required={key === 'stock_quantity'}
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
                                    className={inputClass}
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
                        className={secondaryButtonClass}
                    >
                        Add a size or colour
                    </button>
                </fieldset>

                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={form.data.is_resellable}
                        onChange={(event) =>
                            form.setData('is_resellable', event.target.checked)
                        }
                        className="h-5 w-5"
                    />
                    Allow my approved brokers to resell this product
                </label>

                <p className="text-xs text-gray-600">
                    New products, and changes to the name, description, category
                    or photos, are checked before buyers see them.
                </p>
                <Errors errors={form.errors} />
                <div className="flex gap-2">
                    <button disabled={form.processing} className={buttonClass}>
                        {form.processing ? 'Saving…' : 'Save product'}
                    </button>
                    <Link
                        href="/seller/products"
                        className={secondaryButtonClass}
                    >
                        Cancel
                    </Link>
                </div>
            </form>
        </SellerShell>
    );
}
