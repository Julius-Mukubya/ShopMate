import { useForm } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import { useRef } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/lib/shop';
import { sellerFlowFeatures } from '@/lib/seller-flow-features';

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
    const submitting = useRef(false);
    const form = useForm({
        business_name: shop?.business_name ?? '',
        category: shop?.category ?? '',
        location: shop?.location ?? '',
        description: shop?.description ?? '',
    });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting.current || form.processing) return;
        form.clearErrors();
        if (!form.data.business_name.trim()) {
            form.setError('business_name', 'Enter your shop name.');
            document.getElementById('business-name')?.focus();
            return;
        }
        submitting.current = true;
        const onFinish = () => {
            submitting.current = false;
        };
        if (shop)
            form.patch('/seller/store-settings', {
                preserveScroll: true,
                onFinish,
            });
        else form.post('/sell', { onFinish });
    }
    return (
        <form
            onSubmit={submit}
            aria-busy={form.processing}
            className="space-y-6"
        >
            {!shop && (
                <fieldset
                    disabled
                    className="space-y-3"
                    aria-describedby="account-type-hint"
                >
                    <legend className="mb-3 flex items-center gap-2 text-sm font-medium">
                        Account type{' '}
                        <Badge variant="secondary">Coming soon</Badge>
                    </legend>
                    {[
                        {
                            value: 'individual',
                            label: 'Individual',
                            description: 'Selling in your own name.',
                        },
                        {
                            value: 'company',
                            label: 'Company',
                            description: 'Selling as a business.',
                        },
                    ].map((type) => (
                        <Label
                            key={type.value}
                            htmlFor={`account-type-${type.value}`}
                            className="flex min-h-16 items-center gap-3 rounded-xl border bg-muted/30 p-4 text-muted-foreground"
                        >
                            <Input
                                type="radio"
                                id={`account-type-${type.value}`}
                                name="account-type-preview"
                                value={type.value}
                                className="size-5 shrink-0"
                            />
                            <span className="space-y-1">
                                <span className="block font-medium">
                                    {type.label}
                                </span>
                                <span className="block text-xs leading-relaxed font-normal">
                                    {type.description}
                                </span>
                            </span>
                        </Label>
                    ))}
                    <p
                        id="account-type-hint"
                        className="text-sm leading-relaxed text-muted-foreground"
                    >
                        You’ll be able to choose an account type here when this
                        feature is available.
                    </p>
                </fieldset>
            )}
            {Object.keys(form.errors).length > 0 && (
                <Alert variant="destructive">
                    <AlertTitle>Check your shop details</AlertTitle>
                    <AlertDescription>
                        Please check the highlighted fields below.
                    </AlertDescription>
                </Alert>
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
                    Use your business name. If you have your own brand, avoid
                    using another company&apos;s exact name.
                </p>
                <InputError
                    id="business-name-error"
                    message={form.errors.business_name}
                />
                {!shop && sellerFlowFeatures.uniqueShopNamePreview && (
                    <Alert role="note">
                        <AlertTitle>Name checks: Coming soon</AlertTitle>
                        <AlertDescription>
                            Preview only. Name availability checks are not
                            available yet. Validation errors will appear below
                            the shop name when supported.
                        </AlertDescription>
                    </Alert>
                )}
            </div>
            <div className="space-y-2">
                <Label htmlFor="shop-category">
                    Category{' '}
                    <span className="font-normal text-gray-500">
                        (optional)
                    </span>
                </Label>
                <Select
                    name="category"
                    value={form.data.category || '__none__'}
                    onValueChange={(value) =>
                        form.setData(
                            'category',
                            value === '__none__' ? '' : value,
                        )
                    }
                >
                    <SelectTrigger
                        id="shop-category"
                        className="min-h-12 w-full"
                        aria-invalid={Boolean(form.errors.category)}
                        aria-describedby={
                            form.errors.category
                                ? 'shop-category-error'
                                : undefined
                        }
                    >
                        <SelectValue placeholder="Choose a category" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="__none__">
                            Choose a category
                        </SelectItem>
                        {form.data.category &&
                            !categories.some(
                                (item) => item.id === form.data.category,
                            ) && (
                                <SelectItem value={form.data.category}>
                                    {form.data.category}
                                </SelectItem>
                            )}
                        {categories.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                                {item.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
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
                <Textarea
                    id="shop-description"
                    name="description"
                    rows={4}
                    maxLength={2000}
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                    placeholder="Tell customers what your shop offers."
                    className="min-h-28"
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
            {!shop && sellerFlowFeatures.shopTermsPreview && (
                <fieldset
                    disabled
                    className="space-y-2 rounded-xl border p-4"
                    aria-describedby="terms-placeholder"
                >
                    <legend className="px-1 text-sm font-medium">
                        Shop terms — placeholder
                    </legend>
                    <div className="flex min-h-12 items-center gap-3">
                        <Checkbox id="shop-terms-preview" disabled />
                        <Label htmlFor="shop-terms-preview">
                            Terms acceptance: Coming soon
                        </Label>
                    </div>
                    <p
                        id="terms-placeholder"
                        className="text-sm text-muted-foreground"
                    >
                        Placeholder text only. Approved terms and their version
                        have not been supplied. This checkbox does not record
                        consent.
                    </p>
                </fieldset>
            )}
            {form.recentlySuccessful && shop && (
                <Alert
                    role="status"
                    className="border-primary/20 bg-brand-light"
                >
                    <Check aria-hidden="true" />
                    <AlertDescription>Shop details saved.</AlertDescription>
                </Alert>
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
