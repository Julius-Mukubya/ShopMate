import { useForm } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import type { Category } from '@/lib/shop';

export type ShopDetails = {
    business_name: string;
    category: string | null;
    location: string | null;
    description: string | null;
};

export default function ShopDetailsForm({
    shop,
    categories,
}: {
    shop?: ShopDetails;
    categories: Category[];
}) {
    const form = useForm({
        business_name: shop?.business_name ?? '',
        category: shop?.category ?? '',
        location: shop?.location ?? '',
        description: shop?.description ?? '',
    });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.clearErrors();
        if (!form.data.business_name.trim()) {
            form.setError('business_name', 'Enter your shop name.');
            document.getElementById('business-name')?.focus();
            return;
        }
        if (shop)
            form.patch('/seller/store-settings', { preserveScroll: true });
        else form.post('/sell');
    }
    return (
        <form
            onSubmit={submit}
            aria-busy={form.processing}
            className="space-y-6"
        >
            {Object.keys(form.errors).length > 0 && (
                <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                    Please check the highlighted fields below.
                </p>
            )}
            <div className="space-y-2">
                <Label htmlFor="business-name">Shop name</Label>
                <Input
                    id="business-name"
                    name="business_name"
                    autoComplete="organization"
                    required
                    maxLength={255}
                    className="min-h-12"
                    value={form.data.business_name}
                    onChange={(e) =>
                        form.setData('business_name', e.target.value)
                    }
                    aria-invalid={Boolean(form.errors.business_name)}
                    aria-describedby={`business-name-hint${form.errors.business_name ? ' business-name-error' : ''}`}
                    placeholder="The name customers will see"
                />
                <p
                    id="business-name-hint"
                    className="text-sm leading-relaxed text-muted-ink"
                >
                    Use the name customers know your shop by. You can change it
                    later.
                </p>
                <InputError
                    id="business-name-error"
                    message={form.errors.business_name}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="shop-category">
                    Category{' '}
                    <span className="font-normal text-gray-500">
                        (optional)
                    </span>
                </Label>
                <select
                    id="shop-category"
                    name="category"
                    value={form.data.category}
                    onChange={(e) => form.setData('category', e.target.value)}
                    className="min-h-12 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    aria-invalid={Boolean(form.errors.category)}
                    aria-describedby={
                        form.errors.category ? 'shop-category-error' : undefined
                    }
                >
                    <option value="">Choose a category</option>
                    {form.data.category &&
                        !categories.some(
                            (item) => item.id === form.data.category,
                        ) && (
                            <option value={form.data.category}>
                                {form.data.category}
                            </option>
                        )}
                    {categories.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.name}
                        </option>
                    ))}
                </select>
                <InputError
                    id="shop-category-error"
                    message={form.errors.category}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="shop-location">
                    Town or district{' '}
                    <span className="font-normal text-gray-500">
                        (optional)
                    </span>
                </Label>
                <Input
                    id="shop-location"
                    name="location"
                    autoComplete="address-level2"
                    maxLength={255}
                    className="min-h-12"
                    value={form.data.location}
                    onChange={(e) => form.setData('location', e.target.value)}
                    placeholder="e.g. Kampala"
                    aria-invalid={Boolean(form.errors.location)}
                    aria-describedby={`shop-location-hint${form.errors.location ? ' shop-location-error' : ''}`}
                />
                <p
                    id="shop-location-hint"
                    className="text-sm leading-relaxed text-muted-ink"
                >
                    Add the town or district where your shop is based. A full
                    street address isn’t needed here.
                </p>
                <InputError
                    id="shop-location-error"
                    message={form.errors.location}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="shop-description">
                    About your shop{' '}
                    <span className="font-normal text-gray-500">
                        (optional)
                    </span>
                </Label>
                <textarea
                    id="shop-description"
                    name="description"
                    rows={4}
                    maxLength={2000}
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                    placeholder="Tell customers what your shop offers."
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    aria-invalid={Boolean(form.errors.description)}
                    aria-describedby={
                        form.errors.description
                            ? 'shop-description-error'
                            : undefined
                    }
                />
                <InputError
                    id="shop-description-error"
                    message={form.errors.description}
                />
            </div>
            {Object.entries(form.errors)
                .filter(
                    ([key]) =>
                        ![
                            'business_name',
                            'category',
                            'location',
                            'description',
                        ].includes(key),
                )
                .map(([key, error]) => (
                    <InputError key={key} message={error} />
                ))}
            {form.recentlySuccessful && shop && (
                <p
                    role="status"
                    className="flex items-center gap-2 text-sm text-green-700"
                >
                    <Check className="size-4" aria-hidden="true" />
                    Shop details saved.
                </p>
            )}
            <Button
                type="submit"
                disabled={form.processing}
                className="min-h-12 w-full"
            >
                {form.processing ? (
                    <Spinner />
                ) : (
                    !shop && <ArrowRight aria-hidden="true" />
                )}
                {form.processing
                    ? 'Saving…'
                    : shop
                      ? 'Save shop details'
                      : 'Open my shop'}
            </Button>
            {!shop && (
                <p className="text-xs leading-relaxed text-gray-500">
                    Your shop will be linked to your existing account. You can
                    add products and update these details from your workspace.
                </p>
            )}
        </form>
    );
}
