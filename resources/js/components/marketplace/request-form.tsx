import { useForm } from '@inertiajs/react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
    buttonClass,
    Errors,
    inputClass,
    secondaryButtonClass,
} from '@/lib/shop';
import type { Category } from '@/lib/shop';

export type RequestLimits = {
    minPhotos: number;
    maxPhotos: number;
    maxImageMb: number;
};

export type RequestFormInitial = {
    id?: number;
    title: string;
    category: string;
    subcategory: string;
    description: string;
    quantity: number;
    budgetMin: number | '';
    budgetMax: number | '';
    images?: { id: number; url: string | null }[];
};

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * One form for asking for a product and for editing the request. A photo is
 * required: traders need to see what is wanted before they quote.
 */
export default function RequestForm({
    categories,
    limits,
    initial,
    onCancel,
}: {
    categories: Category[];
    limits: RequestLimits;
    initial: RequestFormInitial;
    onCancel?: () => void;
}) {
    const editing = initial.id !== undefined;
    const form = useForm<{
        title: string;
        category: string;
        subcategory: string;
        description: string;
        quantity: number | string;
        budget_min: number | string;
        budget_max: number | string;
        photos: File[];
        remove_images: number[];
        _method?: string;
    }>({
        title: initial.title,
        category: initial.category || categories[0]?.id || '',
        subcategory: initial.subcategory,
        description: initial.description,
        quantity: initial.quantity,
        budget_min: initial.budgetMin,
        budget_max: initial.budgetMax,
        photos: [],
        remove_images: [],
    });
    const [photoError, setPhotoError] = useState<string | null>(null);
    const gallery = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);

    const kept = (initial.images ?? []).filter(
        (image) => !form.data.remove_images.includes(image.id),
    );
    const total = kept.length + form.data.photos.length;

    const previews = useMemo(
        () => form.data.photos.map((file) => URL.createObjectURL(file)),
        [form.data.photos],
    );

    useEffect(
        () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
        [previews],
    );

    const subcategories =
        categories.find((category) => category.id === form.data.category)
            ?.subcategories ?? [];

    const addFiles = (list: FileList | null) => {
        if (!list) return;

        const accepted: File[] = [];
        let problem: string | null = null;

        for (const file of Array.from(list)) {
            if (!allowedTypes.includes(file.type)) {
                problem = `${file.name} is not a JPG, PNG or WebP photo.`;
            } else if (file.size > limits.maxImageMb * 1024 * 1024) {
                problem = `${file.name} is larger than ${limits.maxImageMb} MB.`;
            } else if (total + accepted.length >= limits.maxPhotos) {
                problem = `You can add up to ${limits.maxPhotos} photos.`;
            } else {
                accepted.push(file);
            }
        }

        setPhotoError(problem);
        form.setData('photos', [...form.data.photos, ...accepted]);
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (total < limits.minPhotos) {
            setPhotoError(
                `Add at least ${limits.minPhotos} photo${limits.minPhotos === 1 ? '' : 's'} of what you need.`,
            );

            return;
        }

        if (editing) {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(`/requests/${initial.id}`, { forceFormData: true });
        } else {
            form.transform((data) => data);
            form.post('/requests', { forceFormData: true });
        }
    };

    const errors = { ...form.errors } as Record<string, string>;

    // Per-file errors from the server arrive as "photos.0".
    for (const key of Object.keys(errors)) {
        if (key.startsWith('photos.')) {
            errors.photos = errors[key];
            delete errors[key];
        }
    }

    return (
        <form
            onSubmit={submit}
            className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
        >
            <label className="text-sm sm:col-span-2">
                What do you need?
                <input
                    required
                    maxLength={255}
                    value={form.data.title}
                    onChange={(event) =>
                        form.setData('title', event.target.value)
                    }
                    className={inputClass}
                />
            </label>
            <label className="text-sm">
                Category
                <select
                    required
                    value={form.data.category}
                    onChange={(event) => {
                        form.setData((data) => ({
                            ...data,
                            category: event.target.value,
                            subcategory: '',
                        }));
                    }}
                    className={inputClass}
                >
                    {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                            {category.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="text-sm">
                Type
                <select
                    required
                    value={form.data.subcategory}
                    onChange={(event) =>
                        form.setData('subcategory', event.target.value)
                    }
                    className={inputClass}
                >
                    <option value="">Choose a type</option>
                    {subcategories.map((name) => (
                        <option key={name} value={name}>
                            {name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="text-sm sm:col-span-2">
                Describe it (size, colour, brand, anything that matters)
                <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    value={form.data.description}
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                    className={`${inputClass} min-h-24`}
                />
            </label>
            <label className="text-sm">
                How many?
                <input
                    required
                    type="number"
                    min={1}
                    value={form.data.quantity}
                    onChange={(event) =>
                        form.setData('quantity', event.target.value)
                    }
                    className={inputClass}
                />
            </label>
            <div className="grid grid-cols-2 gap-2">
                <label className="text-sm">
                    Lowest price each (UGX)
                    <input
                        required
                        type="number"
                        min={0}
                        value={form.data.budget_min}
                        onChange={(event) =>
                            form.setData('budget_min', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
                <label className="text-sm">
                    Highest price each (UGX)
                    <input
                        required
                        type="number"
                        min={0}
                        value={form.data.budget_max}
                        onChange={(event) =>
                            form.setData('budget_max', event.target.value)
                        }
                        className={inputClass}
                    />
                </label>
            </div>

            <div className="space-y-2 sm:col-span-2">
                <p className="text-sm font-medium text-gray-900">
                    Photos ({total}/{limits.maxPhotos}) · at least{' '}
                    {limits.minPhotos}
                </p>
                <div className="flex flex-wrap gap-2">
                    {kept.map((image) => (
                        <div key={image.id} className="relative">
                            {image.url && (
                                <img
                                    src={image.url}
                                    alt=""
                                    width={72}
                                    height={72}
                                    className="h-18 w-18 rounded-lg object-cover"
                                />
                            )}
                            <button
                                type="button"
                                aria-label="Remove photo"
                                onClick={() =>
                                    form.setData('remove_images', [
                                        ...form.data.remove_images,
                                        image.id,
                                    ])
                                }
                                className="absolute -top-1.5 -right-1.5 rounded-full bg-gray-900 p-0.5 text-white"
                            >
                                <X className="size-3.5" />
                            </button>
                        </div>
                    ))}
                    {previews.map((url, index) => (
                        <div key={url} className="relative">
                            <img
                                src={url}
                                alt=""
                                width={72}
                                height={72}
                                className="h-18 w-18 rounded-lg object-cover"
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
                <p className="text-xs text-gray-600">
                    JPG, PNG or WebP, up to {limits.maxImageMb} MB each. Do not
                    include phone numbers or addresses in the photos.
                </p>
                {photoError && (
                    <p role="alert" className="text-sm text-red-700">
                        {photoError}
                    </p>
                )}
            </div>

            <div className="space-y-2 sm:col-span-2">
                <Errors errors={errors} />
                <div className="flex gap-2">
                    <button disabled={form.processing} className={buttonClass}>
                        {editing ? 'Save changes' : 'Send request'}
                    </button>
                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className={secondaryButtonClass}
                        >
                            Cancel
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
}
