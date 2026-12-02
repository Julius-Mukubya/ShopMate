import { Link, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import SellerShell from '@/components/seller/seller-shell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Photo } from '@/lib/shop';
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
                <Card role="group" aria-labelledby="product-photos-heading">
                    <CardHeader>
                        <CardTitle>
                            <h2 id="product-photos-heading">Photos</h2>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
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
                                            <Label className="mt-1 flex items-center gap-1 text-xs">
                                                <Input
                                                    type="radio"
                                                    className="size-4 shrink-0 accent-primary"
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
                                            </Label>
                                            <Button
                                                type="button"
                                                variant="link"
                                                className="min-h-11 px-0 text-xs font-semibold text-destructive"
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
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <Input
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
                            className="min-h-11 w-full text-sm"
                        />
                        <p className="text-xs text-gray-600">
                            Up to {limits.maxImages} photos,{' '}
                            {limits.maxMegabytes} MB each.
                        </p>
                    </CardContent>
                </Card>

                <Label className="block text-sm font-medium">
                    Product name
                    <Input
                        required
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        className="mt-1 min-h-11"
                    />
                </Label>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Label className="block text-sm font-medium">
                        Category
                        <Select
                            required
                            value={category ? form.data.category : ''}
                            onValueChange={(value) =>
                                form.setData((data) => ({
                                    ...data,
                                    category: value,
                                    subcategory: '',
                                }))
                            }
                        >
                            <SelectTrigger
                                className="mt-1 min-h-11 w-full"
                                aria-label="Category"
                            >
                                <SelectValue placeholder="Choose…" />
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                        {item.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Label>
                    <Label className="block text-sm font-medium">
                        Type (optional)
                        <Select
                            value={form.data.subcategory || '__none__'}
                            onValueChange={(value) =>
                                form.setData(
                                    'subcategory',
                                    value === '__none__' ? '' : value,
                                )
                            }
                        >
                            <SelectTrigger
                                className="mt-1 min-h-11 w-full"
                                aria-label="Type (optional)"
                            >
                                <SelectValue placeholder="Choose…" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="__none__">
                                    Choose…
                                </SelectItem>
                                {category?.subcategories.map((item) => (
                                    <SelectItem key={item} value={item}>
                                        {item}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Label>
                    <Label className="block text-sm font-medium">
                        Price (UGX)
                        <Input
                            required
                            type="number"
                            min={1}
                            value={form.data.price}
                            onChange={(event) =>
                                form.setData('price', event.target.value)
                            }
                            className="mt-1 min-h-11"
                        />
                    </Label>
                    {form.data.variants.length === 0 && (
                        <Label className="block text-sm font-medium">
                            How many do you have?
                            <Input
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
                                className="mt-1 min-h-11"
                            />
                        </Label>
                    )}
                    <Label className="block text-sm font-medium">
                        Smallest order
                        <Input
                            type="number"
                            min={1}
                            value={form.data.min_order_quantity}
                            onChange={(event) =>
                                form.setData(
                                    'min_order_quantity',
                                    event.target.value,
                                )
                            }
                            className="mt-1 min-h-11"
                        />
                    </Label>
                </div>
                <Label className="block text-sm font-medium">
                    Description
                    <Textarea
                        value={form.data.description}
                        onChange={(event) =>
                            form.setData('description', event.target.value)
                        }
                        className="mt-1 min-h-28"
                    />
                </Label>

                <Card role="group" aria-labelledby="product-options-heading">
                    <CardHeader>
                        <CardTitle>
                            <h2 id="product-options-heading">
                                Sizes or colours (optional)
                            </h2>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {form.data.variants.map((variant, index) => (
                            <div
                                key={variant.id ?? `new-${index}`}
                                className="grid grid-cols-2 gap-2 border-b border-gray-100 pb-3 sm:grid-cols-5"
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
                                    <Input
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
                                        className="mt-1 min-h-11"
                                    />
                                ))}
                                <Button
                                    type="button"
                                    variant="ghost"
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
                                </Button>
                            </div>
                        ))}
                        <Button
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
                            variant="outline"
                            className="min-h-11"
                        >
                            Add a size or colour
                        </Button>
                    </CardContent>
                </Card>

                <Label className="flex items-center gap-2 text-sm">
                    <Checkbox
                        checked={form.data.is_resellable}
                        onCheckedChange={(checked) =>
                            form.setData('is_resellable', checked === true)
                        }
                        className="h-5 w-5"
                    />
                    Allow my approved brokers to resell this product
                </Label>

                <p className="text-xs text-gray-600">
                    New products, and changes to the name, description, category
                    or photos, are checked before buyers see them.
                </p>
                {Object.keys(form.errors).length > 0 && (
                    <Alert variant="destructive">
                        <AlertTitle>Check your product details</AlertTitle>
                        <AlertDescription>
                            <ul className="list-disc space-y-1 pl-4">
                                {Object.entries(form.errors).map(
                                    ([field, message]) => (
                                        <li key={field}>{message}</li>
                                    ),
                                )}
                            </ul>
                        </AlertDescription>
                    </Alert>
                )}
                <div className="flex gap-2">
                    <Button disabled={form.processing} className="min-h-11">
                        {form.processing ? 'Saving…' : 'Save product'}
                    </Button>
                    <Button asChild variant="outline" className="min-h-11">
                        <Link href="/seller/products">Cancel</Link>
                    </Button>
                </div>
            </form>
        </SellerShell>
    );
}
