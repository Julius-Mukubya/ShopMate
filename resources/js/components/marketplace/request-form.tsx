import { useForm } from '@inertiajs/react';
import { Camera, ChevronDown, ImagePlus, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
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
    const [budgetOpen, setBudgetOpen] = useState(
        Number(initial.budgetMax) > 0 || Number(initial.budgetMin) > 0,
    );
    const gallery = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);

    const kept = (initial.images ?? []).filter(
        (image) => !form.data.remove_images.includes(image.id),
    );
    const total = kept.length + form.data.photos.length;

    // Each chosen photo is shown from a temporary address that lives as long as the photo is on the form.
    // The addresses are made and released together in one effect, so they stay valid while they are shown.
    const [previews, setPreviews] = useState<string[]>([]);

    useEffect(() => {
        const urls = form.data.photos.map((file) => URL.createObjectURL(file));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPreviews(urls);

        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, [form.data.photos]);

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

    const [summary, setSummary] = useState<string | null>(null);
    const formRef = useRef<HTMLFormElement>(null);

    /** Brings the first problem into view, so a failed tap never looks like nothing happened. */
    const showProblem = (message: string) => {
        setSummary(message);
        window.setTimeout(() => {
            const first = formRef.current?.querySelector<HTMLElement>(
                '[data-problem], [role="alert"]',
            );
            first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 50);
    };

    const sendOptions = {
        forceFormData: true,
        preserveScroll: true,
        onStart: () => setSummary(null),
        onError: () =>
            showProblem('Please check the highlighted fields and try again.'),
        onHttpException: () =>
            showProblem(
                'The request could not be sent. Check your connection and try again.',
            ),
        onNetworkError: () =>
            showProblem(
                'The request could not be sent. Check your connection and try again.',
            ),
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (form.processing) return;

        if (total < limits.minPhotos) {
            setPhotoError(
                `Add at least ${limits.minPhotos} photo${limits.minPhotos === 1 ? '' : 's'} of what you need.`,
            );
            showProblem(
                `Add at least ${limits.minPhotos} photo${limits.minPhotos === 1 ? '' : 's'} of what you need.`,
            );

            return;
        }

        if (editing) {
            form.transform((data) => ({
                ...data,
                _method: 'put',
                ...(budgetOpen ? {} : { budget_min: '', budget_max: '' }),
            }));
            form.post(`/requests/${initial.id}`, sendOptions);
        } else {
            form.transform((data) => ({
                ...data,
                ...(budgetOpen ? {} : { budget_min: '', budget_max: '' }),
            }));
            form.post('/requests', sendOptions);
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

    const field =
        'block w-full rounded-xl border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm';
    const labelClass = 'mb-1 block text-sm font-medium text-gray-800';
    const quantity = Math.max(1, Number(form.data.quantity) || 1);
    const bad = (name: string) =>
        errors[name] ? (
            <p role="alert" className="mt-1 text-sm text-red-700">
                {errors[name]}
            </p>
        ) : null;

    const thumb = (url: string, remove: () => void, key: string) => (
        <div key={key} className="relative shrink-0">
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
                onClick={remove}
                className="absolute -top-1.5 -right-1.5 rounded-full bg-gray-900 p-0.5 text-white"
            >
                <X className="size-3.5" />
            </button>
        </div>
    );

    return (
        <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
            <div>
                <label htmlFor="rq-title" className={labelClass}>
                    What product are you looking for?
                </label>
                <input
                    id="rq-title"
                    required
                    maxLength={255}
                    value={form.data.title}
                    placeholder="e.g. Laptop, Office Chair, Phone"
                    onChange={(event) =>
                        form.setData('title', event.target.value)
                    }
                    className={`${field} h-12`}
                />
                {bad('title')}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-3">
                <div>
                    <label htmlFor="rq-category" className={labelClass}>
                        Category
                    </label>
                    <select
                        id="rq-category"
                        required
                        value={form.data.category}
                        onChange={(event) =>
                            form.setData((data) => ({
                                ...data,
                                category: event.target.value,
                                subcategory: '',
                            }))
                        }
                        className={`${field} h-12`}
                    >
                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                    {bad('category')}
                </div>
                <div>
                    <label htmlFor="rq-quantity" className={labelClass}>
                        Quantity
                    </label>
                    <div className="flex h-12 items-center overflow-hidden rounded-xl border border-gray-300 bg-white focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                        <button
                            type="button"
                            aria-label="Decrease quantity"
                            disabled={quantity <= 1}
                            onClick={() =>
                                form.setData('quantity', quantity - 1)
                            }
                            className="flex h-full w-8 shrink-0 items-center justify-center text-gray-700 disabled:text-gray-300"
                        >
                            <Minus className="size-4" />
                        </button>
                        <input
                            id="rq-quantity"
                            required
                            inputMode="numeric"
                            value={form.data.quantity}
                            onChange={(event) =>
                                form.setData(
                                    'quantity',
                                    event.target.value.replace(/\D/g, ''),
                                )
                            }
                            onBlur={() => form.setData('quantity', quantity)}
                            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-center text-base text-gray-900 focus:ring-0 focus:outline-none sm:text-sm"
                        />
                        <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                                form.setData('quantity', quantity + 1)
                            }
                            className="flex h-full w-8 shrink-0 items-center justify-center text-gray-700"
                        >
                            <Plus className="size-4" />
                        </button>
                    </div>
                    {bad('quantity')}
                </div>
            </div>

            {subcategories.length > 0 && (
                <div>
                    <label htmlFor="rq-type" className={labelClass}>
                        Type
                    </label>
                    <select
                        id="rq-type"
                        required
                        value={form.data.subcategory}
                        onChange={(event) =>
                            form.setData('subcategory', event.target.value)
                        }
                        className={`${field} h-12`}
                    >
                        <option value="">Choose a type</option>
                        {subcategories.map((name) => (
                            <option key={name} value={name}>
                                {name}
                            </option>
                        ))}
                    </select>
                    {bad('subcategory')}
                </div>
            )}

            <div>
                <label htmlFor="rq-details" className={labelClass}>
                    Product details
                </label>
                <textarea
                    id="rq-details"
                    required
                    minLength={10}
                    maxLength={3000}
                    value={form.data.description}
                    placeholder="Brand, size, colour, model or other details..."
                    onChange={(event) =>
                        form.setData('description', event.target.value)
                    }
                    className={`${field} h-24 resize-none py-2.5`}
                />
                {bad('description')}
            </div>

            <div>
                <span className={labelClass}>Add photos</span>
                <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-dashed border-gray-300 p-3">
                    {kept.map((image) =>
                        image.url
                            ? thumb(
                                  image.url,
                                  () =>
                                      form.setData('remove_images', [
                                          ...form.data.remove_images,
                                          image.id,
                                      ]),
                                  `k${image.id}`,
                              )
                            : null,
                    )}
                    {previews.map((url, index) =>
                        thumb(
                            url,
                            () =>
                                form.setData(
                                    'photos',
                                    form.data.photos.filter(
                                        (_, at) => at !== index,
                                    ),
                                ),
                            url,
                        ),
                    )}
                    {total < limits.maxPhotos && (
                        <>
                            <button
                                type="button"
                                aria-label="Choose photos from your device"
                                onClick={() => gallery.current?.click()}
                                className="flex size-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg bg-gray-50 text-xs text-gray-600"
                            >
                                <ImagePlus className="size-5" />
                                <span className="flex items-center">
                                    <Plus className="size-3" /> Add
                                </span>
                            </button>
                            <button
                                type="button"
                                aria-label="Take a photo"
                                onClick={() => camera.current?.click()}
                                className="flex size-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg bg-gray-50 text-xs text-gray-600"
                            >
                                <Camera className="size-5" />
                                Camera
                            </button>
                        </>
                    )}
                </div>
                <p className="mt-1 text-xs text-gray-600">
                    {total}/{limits.maxPhotos} · JPG, PNG or WebP, up to{' '}
                    {limits.maxImageMb} MB each
                </p>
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
                {(photoError || errors.photos) && (
                    <p role="alert" className="mt-1 text-sm text-red-700">
                        {photoError ?? errors.photos}
                    </p>
                )}
            </div>

            <div>
                <button
                    type="button"
                    aria-expanded={budgetOpen}
                    onClick={() => setBudgetOpen(!budgetOpen)}
                    className="flex w-full items-center justify-between text-sm font-medium text-gray-800"
                >
                    Add budget (optional)
                    <ChevronDown
                        className={`size-4 transition-transform ${budgetOpen ? 'rotate-180' : ''}`}
                    />
                </button>
                {budgetOpen && (
                    <div className="mt-2 grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="rq-min" className={labelClass}>
                                Lowest each (UGX)
                            </label>
                            <input
                                id="rq-min"
                                required
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={form.data.budget_min}
                                onChange={(event) =>
                                    form.setData(
                                        'budget_min',
                                        event.target.value,
                                    )
                                }
                                className={`${field} h-12`}
                            />
                            {bad('budget_min')}
                        </div>
                        <div>
                            <label htmlFor="rq-max" className={labelClass}>
                                Highest each (UGX)
                            </label>
                            <input
                                id="rq-max"
                                required
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={form.data.budget_max}
                                onChange={(event) =>
                                    form.setData(
                                        'budget_max',
                                        event.target.value,
                                    )
                                }
                                className={`${field} h-12`}
                            />
                            {bad('budget_max')}
                        </div>
                    </div>
                )}
            </div>

            {summary && (
                <p
                    role="alert"
                    className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                >
                    {summary}
                </p>
            )}

            <button
                type="submit"
                disabled={form.processing}
                className="flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-base font-semibold text-white disabled:opacity-60"
            >
                {form.processing
                    ? editing
                        ? 'Saving…'
                        : 'Sending…'
                    : editing
                      ? 'Save changes'
                      : 'Request Product'}
            </button>
            {onCancel && (
                <button
                    type="button"
                    onClick={onCancel}
                    className="w-full text-center text-sm text-gray-600"
                >
                    Cancel
                </button>
            )}
        </form>
    );
}
