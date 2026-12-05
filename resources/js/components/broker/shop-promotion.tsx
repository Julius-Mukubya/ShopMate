import {
    ArrowUpRight,
    Copy,
    Download,
    Eye,
    Info,
    ImagePlus,
    LockKeyhole,
    Share2,
    Store,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { productPhoto } from '@/components/broker/catalogue';
import type { BrokerCatalogue } from '@/components/broker/catalogue';
import { exampleShop } from '@/components/broker/demo';
import {
    brokerCard,
    DemoNotice,
    fieldClass,
    Panel,
    PhotoThumb,
} from '@/components/broker/ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge, formatDate } from '@/components/workspace/ui';
import { brokerListingHref, formatBrokerMoney as money } from '@/lib/broker';
import { EmptyState } from '@/lib/shop';
import { BrokerStorefrontContent } from '@/pages/broker/storefront';
import type { BrokerListingItem, BrokerStorefrontProps } from '@/types/broker';

export type ShopDraft = {
    name: string;
    bio: string;
    category: string;
    location: string;
    contact: string;
    avatar: string | null;
    cover: string | null;
};
export type SharedLink = { listing: BrokerListingItem; createdAt: string };

const flyerStyles = [
    'Product card',
    'Price poster',
    'Shop card',
    'New arrival',
    'Product collection',
] as const;

type ShopImageKey = 'avatar' | 'cover';

const imageErrors: Record<ShopImageKey, string> = {
    avatar: 'Choose a PNG, JPG or WebP image no larger than 5 MB.',
    cover: 'Choose a PNG, JPG or WebP image no larger than 5 MB.',
};

function shopSlug(name: string) {
    const slug = name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/[\s-]+/g, '-');

    return slug || 'your-shop-name';
}

function ShopSectionLabel({ children }: { children: string }) {
    return (
        <div className="flex items-center gap-3 pt-1">
            <h3 className="shrink-0 text-xs font-semibold text-slate-500">
                {children}
            </h3>
            <div aria-hidden="true" className="h-px flex-1 bg-slate-200" />
        </div>
    );
}

function ShopImageUploader({
    imageKey,
    title,
    value,
    previewUrl,
    error,
    resetKey,
    onSelect,
    onRemove,
}: {
    imageKey: ShopImageKey;
    title: string;
    value: string | null;
    previewUrl: string | null;
    error?: string;
    resetKey: number;
    onSelect: (key: ShopImageKey, event: ChangeEvent<HTMLInputElement>) => void;
    onRemove: (key: ShopImageKey) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const image = previewUrl ?? value;
    const isLogo = imageKey === 'avatar';
    const buttonLabel = image
        ? 'Change'
        : title === 'Shop logo'
          ? 'Upload logo'
          : 'Upload cover photo';

    useEffect(() => {
        if (inputRef.current) inputRef.current.value = '';
    }, [resetKey]);

    return (
        <div className={isLogo ? 'sm:col-span-1' : 'sm:col-span-2'}>
            <p className="mb-2 text-[13px] font-medium text-slate-800">
                {title}
            </p>
            {isLogo ? (
                <div className="grid size-24 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    {image ? (
                        <img
                            src={image}
                            alt={`${title} preview`}
                            className="size-full object-cover"
                        />
                    ) : (
                        <Store
                            aria-hidden="true"
                            className="size-8 text-slate-400"
                        />
                    )}
                </div>
            ) : (
                <div className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:aspect-[3/1]">
                    {image ? (
                        <img
                            src={image}
                            alt={`${title} preview`}
                            className="absolute inset-0 size-full object-cover"
                        />
                    ) : (
                        <ImagePlus
                            aria-hidden="true"
                            className="size-8 text-slate-400"
                        />
                    )}
                </div>
            )}
            <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label={`Upload ${title.toLowerCase()}`}
                className="sr-only"
                onChange={(event) => onSelect(imageKey, event)}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    variant="outline"
                    className="min-h-10"
                    aria-label={`${buttonLabel} for ${title.toLowerCase()}`}
                    onClick={() => inputRef.current?.click()}
                >
                    {buttonLabel}
                </Button>
                {image && (
                    <Button
                        type="button"
                        variant="ghost"
                        className="min-h-10 px-2 text-slate-600"
                        onClick={() => onRemove(imageKey)}
                    >
                        Remove
                    </Button>
                )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
                {isLogo
                    ? 'Square image, at least 256 px.'
                    : 'Wide image, at least 1200 x 400 px.'}
            </p>
            {error && (
                <p
                    role="alert"
                    className="mt-1 text-xs font-medium text-red-700"
                >
                    {error}
                </p>
            )}
        </div>
    );
}

export function MyShop({
    draft,
    catalogue,
    onChange,
    onPromote,
}: {
    draft: ShopDraft;
    catalogue: BrokerCatalogue;
    onChange: Dispatch<SetStateAction<ShopDraft>>;
    onPromote: () => void;
}) {
    const [preview, setPreview] = useState(false);
    const [savedDraft, setSavedDraft] = useState(draft);
    const [showBanner, setShowBanner] = useState(true);
    const [previewUrls, setPreviewUrls] = useState<
        Record<ShopImageKey, string | null>
    >({ avatar: null, cover: null });
    const [uploadErrors, setUploadErrors] = useState<
        Partial<Record<ShopImageKey, string>>
    >({});
    const [pendingImages, setPendingImages] = useState<Set<ShopImageKey>>(
        () => new Set(),
    );
    const [resetKey, setResetKey] = useState(0);
    const objectUrls = useRef<Partial<Record<ShopImageKey, string>>>({});
    const readers = useRef<Partial<Record<ShopImageKey, FileReader>>>({});
    const requestIds = useRef<Record<ShopImageKey, number>>({
        avatar: 0,
        cover: 0,
    });
    const changed =
        JSON.stringify(draft) !== JSON.stringify(savedDraft) ||
        Object.values(previewUrls).some(Boolean);
    const shopNameError = !draft.name.trim()
        ? 'Shop name is required'
        : draft.name.trim().length < 3
          ? 'Use at least 3 characters'
          : undefined;

    useEffect(() => {
        setShowBanner(
            window.sessionStorage.getItem('aire.broker.shop-preview-notice') !==
                'dismissed',
        );
        return () => {
            Object.values(objectUrls.current).forEach((url) => {
                if (url) URL.revokeObjectURL(url);
            });
            Object.values(readers.current).forEach((reader) => reader?.abort());
        };
    }, []);

    function updateField<K extends keyof ShopDraft>(
        key: K,
        value: ShopDraft[K],
    ) {
        onChange((current) => ({ ...current, [key]: value }));
    }

    function chooseImage(
        key: ShopImageKey,
        event: ChangeEvent<HTMLInputElement>,
    ) {
        const file = event.target.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        if (
            !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
            file.size > 5 * 1024 * 1024
        ) {
            setUploadErrors((current) => ({
                ...current,
                [key]: imageErrors[key],
            }));
            return;
        }

        const previousUrl = objectUrls.current[key];
        if (previousUrl) URL.revokeObjectURL(previousUrl);
        readers.current[key]?.abort();
        requestIds.current[key] += 1;
        const requestId = requestIds.current[key];
        const objectUrl = URL.createObjectURL(file);
        objectUrls.current[key] = objectUrl;
        setPreviewUrls((current) => ({ ...current, [key]: objectUrl }));
        setUploadErrors((current) => ({ ...current, [key]: undefined }));
        setPendingImages((current) => new Set(current).add(key));

        const reader = new FileReader();
        readers.current[key] = reader;
        reader.onload = () => {
            if (
                requestIds.current[key] !== requestId ||
                typeof reader.result !== 'string'
            )
                return;
            updateField(key, reader.result);
            setPendingImages((current) => {
                const next = new Set(current);
                next.delete(key);
                return next;
            });
        };
        reader.onerror = () => {
            if (requestIds.current[key] !== requestId) return;
            setUploadErrors((current) => ({
                ...current,
                [key]: 'This image could not be opened. Try another photo.',
            }));
            setPendingImages((current) => {
                const next = new Set(current);
                next.delete(key);
                return next;
            });
        };
        reader.readAsDataURL(file);
    }

    function clearImage(key: ShopImageKey) {
        requestIds.current[key] += 1;
        readers.current[key]?.abort();
        const objectUrl = objectUrls.current[key];
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        delete objectUrls.current[key];
        setPreviewUrls((current) => ({ ...current, [key]: null }));
        setPendingImages((current) => {
            const next = new Set(current);
            next.delete(key);
            return next;
        });
        setUploadErrors((current) => ({ ...current, [key]: undefined }));
        updateField(key, null);
    }

    function saveDraft() {
        if (pendingImages.size) return;
        setSavedDraft(draft);
        Object.values(objectUrls.current).forEach((url) => {
            if (url) URL.revokeObjectURL(url);
        });
        objectUrls.current = {};
        setPreviewUrls({ avatar: null, cover: null });
    }

    function discardDraft() {
        requestIds.current.avatar += 1;
        requestIds.current.cover += 1;
        Object.values(readers.current).forEach((reader) => reader?.abort());
        Object.values(objectUrls.current).forEach((url) => {
            if (url) URL.revokeObjectURL(url);
        });
        objectUrls.current = {};
        readers.current = {};
        setPreviewUrls({ avatar: null, cover: null });
        setPendingImages(new Set());
        setUploadErrors({});
        setResetKey((key) => key + 1);
        onChange(savedDraft);
    }

    const data = catalogue.listings
        .filter((listing) => listing.status === 'active')
        .map((listing) => ({
            ...listing,
            status: 'active' as const,
            image:
                listing.image ??
                productPhoto(listing.productId, catalogue.discoverShops),
            category: catalogue.availableProducts.find(
                (product) => product.id === listing.productId,
            )?.category,
        }));
    const profile: BrokerStorefrontProps = {
        broker: { id: 0, ...draft, name: draft.name.trim() || 'My Aire shop' },
        listings: {
            data,
            total: data.length,
            current_page: 1,
            last_page: 1,
            prev_page_url: null,
            next_page_url: null,
        },
    };
    const coverPreview = previewUrls.cover ?? draft.cover;
    const avatarPreview = previewUrls.avatar ?? draft.avatar;

    return (
        <div
            className={`min-h-dvh space-y-4 md:space-y-6 ${changed ? 'pb-24 md:pb-0' : ''}`}
        >
            {showBanner && (
                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950 sm:text-sm">
                    <Info
                        aria-hidden="true"
                        className="size-4 shrink-0 text-sky-700"
                    />
                    <p className="min-w-0 flex-1">
                        <strong>Shop preview.</strong> Changes here are
                        temporary. The public shop address and publishing
                        controls will be available when shop management is
                        connected.
                    </p>
                    <button
                        type="button"
                        aria-label="Dismiss shop preview notice"
                        onClick={() => {
                            setShowBanner(false);
                            window.sessionStorage.setItem(
                                'aire.broker.shop-preview-notice',
                                'dismissed',
                            );
                        }}
                        className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </div>
            )}
            <div
                className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:w-fit sm:gap-2"
                aria-label="Shop view"
            >
                <Button
                    className="min-h-11 min-w-0 px-2 text-xs min-[400px]:px-3 min-[400px]:text-sm sm:min-h-10 sm:px-4"
                    variant={preview ? 'outline' : 'default'}
                    aria-pressed={!preview}
                    onClick={() => setPreview(false)}
                >
                    Edit shop preview
                </Button>
                <Button
                    className="min-h-11 min-w-0 px-2 text-xs min-[400px]:px-3 min-[400px]:text-sm sm:min-h-10 sm:px-4"
                    variant={preview ? 'default' : 'outline'}
                    aria-pressed={preview}
                    onClick={() => setPreview(true)}
                >
                    <Eye className="size-4" /> Preview public shop
                </Button>
            </div>
            {preview ? (
                <BrokerStorefrontContent {...profile} preview />
            ) : (
                <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)] lg:gap-6">
                    <Panel
                        title="Shop link and visibility"
                        className="order-1 p-3.5 sm:p-4 lg:order-2 lg:p-5"
                    >
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <Badge tone="grey">Unpublished preview</Badge>
                        </div>
                        <p className="line-clamp-2 text-sm text-slate-600 md:line-clamp-none">
                            A public shop link, ratings and followers will
                            appear after storefront publishing is connected. You
                            can share your active product links now.
                        </p>
                        <label className="mt-3 block space-y-1 text-[13px] font-medium text-slate-700">
                            <span>Shop link</span>
                            <span className="relative block">
                                <Input
                                    readOnly
                                    aria-label="Shop link, available after publishing"
                                    value={`aire.com/shop/${shopSlug(draft.name)}`}
                                    className="min-h-11 bg-slate-50 pr-10 text-base text-slate-600 md:text-sm"
                                />
                                <LockKeyhole
                                    aria-hidden="true"
                                    className="absolute top-3 right-3 size-4 text-slate-500"
                                />
                            </span>
                        </label>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            <Button
                                disabled
                                variant="outline"
                                className="min-h-11 px-2 text-xs text-slate-600 opacity-100 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 disabled:opacity-100 sm:px-3 sm:text-sm"
                            >
                                <Copy className="size-4" /> Copy shop link
                            </Button>
                            <Button
                                disabled
                                variant="outline"
                                className="min-h-11 px-2 text-xs text-slate-600 opacity-100 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-50 disabled:text-slate-600 disabled:opacity-100 sm:px-3 sm:text-sm"
                            >
                                <Share2 className="size-4" /> Share shop
                            </Button>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                            Available once your shop is published.
                        </p>
                        <Button
                            onClick={onPromote}
                            className="mt-3 min-h-11 w-full"
                        >
                            Share a product instead
                        </Button>
                    </Panel>

                    <Panel
                        title="Shop details"
                        className="order-2 p-3.5 sm:p-5 lg:order-1"
                    >
                        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="relative h-[120px] bg-gradient-to-br from-sky-100 to-slate-100 sm:h-40">
                                {coverPreview ? (
                                    <img
                                        src={coverPreview}
                                        alt="Shop cover preview"
                                        className="size-full object-cover"
                                    />
                                ) : (
                                    <div className="grid size-full place-items-center text-slate-400">
                                        <ImagePlus
                                            aria-hidden="true"
                                            className="size-7"
                                        />
                                    </div>
                                )}
                                <div className="absolute bottom-0 left-4 grid size-14 translate-y-1/2 place-items-center overflow-hidden rounded-xl border-4 border-white bg-slate-100 text-slate-400 sm:size-16">
                                    {avatarPreview ? (
                                        <img
                                            src={avatarPreview}
                                            alt="Shop logo preview"
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        <Store
                                            aria-hidden="true"
                                            className="size-7"
                                        />
                                    )}
                                </div>
                            </div>
                            <div className="min-h-16 px-4 pt-3 pb-2 pl-20 sm:min-h-[4.5rem] sm:pl-24">
                                <p
                                    className={`truncate text-sm font-semibold ${draft.name.trim() ? 'text-slate-900' : 'text-slate-400'}`}
                                >
                                    {draft.name.trim() || 'Your shop name'}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                    {draft.category.trim() ||
                                        'Business category'}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-3">
                                <ShopSectionLabel>Basics</ShopSectionLabel>
                                <label className="block space-y-1 text-[13px] font-medium text-slate-800">
                                    <span>
                                        Shop name{' '}
                                        <span
                                            className="text-red-700"
                                            aria-hidden="true"
                                        >
                                            *
                                        </span>
                                        <span className="sr-only">
                                            {' '}
                                            required
                                        </span>
                                    </span>
                                    <Input
                                        required
                                        maxLength={40}
                                        value={draft.name}
                                        placeholder="Your shop name"
                                        aria-invalid={Boolean(shopNameError)}
                                        aria-describedby="broker-shop-name-help broker-shop-name-count"
                                        className="min-h-11 rounded-lg border-line text-base focus-visible:border-sky-600 focus-visible:ring-sky-500/40 md:text-sm"
                                        onChange={(event) =>
                                            updateField(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <span className="flex items-center justify-between gap-2 text-xs font-normal">
                                        <span
                                            id="broker-shop-name-help"
                                            role={
                                                shopNameError
                                                    ? 'alert'
                                                    : undefined
                                            }
                                            className={
                                                shopNameError
                                                    ? 'text-red-700'
                                                    : 'text-slate-500'
                                            }
                                        >
                                            {shopNameError ?? ' '}
                                        </span>
                                        <span
                                            id="broker-shop-name-count"
                                            className="shrink-0 text-slate-500 tabular-nums"
                                        >
                                            {draft.name.length} / 40
                                        </span>
                                    </span>
                                </label>
                                <label className="block space-y-1 text-[13px] font-medium text-slate-800">
                                    <span>Business category</span>
                                    <Input
                                        maxLength={100}
                                        value={draft.category}
                                        placeholder="e.g. Electronics, Home and Living"
                                        className="min-h-11 rounded-lg border-line text-base focus-visible:border-sky-600 focus-visible:ring-sky-500/40 md:text-sm"
                                        onChange={(event) =>
                                            updateField(
                                                'category',
                                                event.target.value,
                                            )
                                        }
                                    />
                                </label>
                            </div>
                            <div className="space-y-3">
                                <ShopSectionLabel>
                                    Contact and location
                                </ShopSectionLabel>
                                <div className="grid gap-3 min-[640px]:grid-cols-2">
                                    <label className="block space-y-1 text-[13px] font-medium text-slate-800">
                                        <span>Shop location</span>
                                        <Input
                                            maxLength={100}
                                            value={draft.location}
                                            placeholder="e.g. Kampala, Uganda"
                                            className="min-h-11 rounded-lg border-line text-base focus-visible:border-sky-600 focus-visible:ring-sky-500/40 md:text-sm"
                                            onChange={(event) =>
                                                updateField(
                                                    'location',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                    <label className="block space-y-1 text-[13px] font-medium text-slate-800">
                                        <span>Public contact</span>
                                        <Input
                                            maxLength={100}
                                            value={draft.contact}
                                            placeholder="Phone or WhatsApp number"
                                            className="min-h-11 rounded-lg border-line text-base focus-visible:border-sky-600 focus-visible:ring-sky-500/40 md:text-sm"
                                            onChange={(event) =>
                                                updateField(
                                                    'contact',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <ShopSectionLabel>About</ShopSectionLabel>
                                <label className="block space-y-1 text-[13px] font-medium text-slate-800">
                                    <span>About the shop</span>
                                    <textarea
                                        maxLength={300}
                                        rows={4}
                                        value={draft.bio}
                                        className="min-h-24 w-full resize-y rounded-lg border border-line bg-white px-3 py-2 text-base text-ink outline-none focus-visible:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-500/40 md:text-sm"
                                        onChange={(event) =>
                                            updateField(
                                                'bio',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <span className="flex items-center justify-between gap-2 text-xs font-normal text-slate-500">
                                        <span
                                            className="min-w-0 truncate"
                                            title="Tell buyers what you sell and why they should trust you."
                                        >
                                            Tell buyers what you sell and why
                                            they should trust you.
                                        </span>
                                        <span className="shrink-0 tabular-nums">
                                            {draft.bio.length} / 300
                                        </span>
                                    </span>
                                </label>
                            </div>
                            <div className="space-y-3">
                                <ShopSectionLabel>Branding</ShopSectionLabel>
                                <div className="grid gap-4 min-[640px]:grid-cols-3">
                                    <ShopImageUploader
                                        imageKey="avatar"
                                        title="Shop logo"
                                        value={draft.avatar}
                                        previewUrl={previewUrls.avatar}
                                        error={uploadErrors.avatar}
                                        resetKey={resetKey}
                                        onSelect={chooseImage}
                                        onRemove={clearImage}
                                    />
                                    <ShopImageUploader
                                        imageKey="cover"
                                        title="Cover photo"
                                        value={draft.cover}
                                        previewUrl={previewUrls.cover}
                                        error={uploadErrors.cover}
                                        resetKey={resetKey}
                                        onSelect={chooseImage}
                                        onRemove={clearImage}
                                    />
                                </div>
                            </div>
                        </div>
                    </Panel>
                </div>
            )}
            {!preview && changed && (
                <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] md:static md:mt-0 md:rounded-xl md:border md:px-4 md:py-3 md:shadow-none">
                    <p className="hidden text-sm text-slate-600 md:block">
                        Changes are temporary until shop management is
                        connected.
                    </p>
                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            className="min-h-11 text-slate-700"
                            onClick={discardDraft}
                        >
                            Discard
                        </Button>
                        <Button
                            type="button"
                            className="min-h-11"
                            disabled={
                                pendingImages.size > 0 || Boolean(shopNameError)
                            }
                            onClick={saveDraft}
                        >
                            Save changes
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}

export function ShareOfferDialog({
    listing,
    image,
    shopName,
    onClose,
    onShared,
}: {
    listing: BrokerListingItem;
    image: string | null;
    shopName: string;
    onClose: () => void;
    onShared: () => void;
}) {
    const link = brokerListingHref(listing.productId, listing.id);
    const url =
        typeof window === 'undefined'
            ? link
            : new URL(link, window.location.origin).href;
    const [message, setMessage] = useState(
        `Take a look at ${listing.productName} — ${money(listing.listingPrice)}. Sold through ${shopName} and fulfilled by ${listing.sellerName}.`,
    );
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`;

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            onShared();
            toast.success('Product link copied');
        } catch {
            toast.info('Select the link above and copy it.');
        }
    }

    async function share() {
        if (typeof navigator.share !== 'function') {
            await copy();
            return;
        }
        try {
            await navigator.share({
                title: listing.productName,
                text: message,
                url,
            });
            onShared();
        } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError'))
                toast.error(
                    'Sharing did not open. Try copying the product link.',
                );
        }
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Share your product</DialogTitle>
                    <DialogDescription>
                        Customers who open this link can select your offer while
                        it is available.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex gap-3">
                    <PhotoThumb src={image} className="size-14" />
                    <div>
                        <p className="font-bold">{listing.productName}</p>
                        <p className="text-sm text-slate-600">
                            {money(listing.listingPrice)} · {shopName}
                        </p>
                    </div>
                </div>
                <label className="space-y-1 text-sm font-medium">
                    <span>Message to share</span>
                    <textarea
                        maxLength={500}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        className={`${fieldClass} min-h-24 py-2`}
                    />
                </label>
                <Input
                    aria-label="Shareable product link"
                    readOnly
                    value={url}
                    className="min-h-11"
                    onFocus={(event) => event.target.select()}
                />
                <div className="flex flex-wrap gap-2">
                    <Button asChild className="min-h-11">
                        <a
                            href={whatsapp}
                            target="_blank"
                            rel="noreferrer"
                            onClick={onShared}
                        >
                            Share on WhatsApp{' '}
                            <ArrowUpRight className="size-4" />
                        </a>
                    </Button>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => void copy()}
                    >
                        <Copy className="size-4" /> Copy link
                    </Button>
                    {typeof navigator !== 'undefined' &&
                        typeof navigator.share === 'function' && (
                            <Button
                                variant="outline"
                                className="min-h-11"
                                onClick={() => void share()}
                            >
                                <Share2 className="size-4" /> More ways to share
                            </Button>
                        )}
                </div>
                <p className="text-xs text-slate-600">
                    For Instagram or TikTok, save a promotional image and add
                    the product link wherever the app supports links.
                </p>
            </DialogContent>
        </Dialog>
    );
}

async function downloadFlyer(
    product: BrokerListingItem,
    image: string | null,
    title: string,
    shopName: string,
    message: string,
) {
    const canvas = document.createElement('canvas');
    canvas.width = 880;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image export unavailable');
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(0, 0, 880, 1080);
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(50, 180, 780, 480);
    if (
        image &&
        new URL(image, window.location.origin).origin === window.location.origin
    ) {
        const photo = new Image();
        photo.src = image;
        try {
            await photo.decode();
            const scale = Math.min(780 / photo.width, 480 / photo.height);
            ctx.drawImage(
                photo,
                (880 - photo.width * scale) / 2,
                180 + (480 - photo.height * scale) / 2,
                photo.width * scale,
                photo.height * scale,
            );
        } catch {
            /* Keep the plain background when the photo cannot be read. */
        }
    }
    ctx.fillStyle = '#102a56';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(shopName, 50, 85, 780);
    ctx.font = '30px sans-serif';
    ctx.fillText(title + ' · Aire', 50, 135, 780);
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(product.productName, 50, 740, 780);
    ctx.fillText(money(product.listingPrice), 50, 815, 780);
    ctx.font = '28px sans-serif';
    ctx.fillText('Fulfilled by ' + product.sellerName, 50, 875, 780);
    ctx.fillText(message.slice(0, 100), 50, 945, 780);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `aire-offer-${product.id}.png`;
    link.click();
}

export function Promote({
    catalogue,
    shopName,
    shared,
    onShare,
    onShop,
}: {
    catalogue: BrokerCatalogue;
    shopName: string;
    shared: SharedLink[];
    onShare: (listing: BrokerListingItem) => void;
    onShop: () => void;
}) {
    const active = catalogue.listings.filter(
        (listing) => listing.status === 'active',
    );
    const [selected, setSelected] = useState('');
    const [style, setStyle] =
        useState<(typeof flyerStyles)[number]>('Product card');
    const [note, setNote] = useState('');
    const [exporting, setExporting] = useState(false);
    const product =
        active.find((item) => String(item.id) === selected) ?? active[0];
    const image =
        product?.image ??
        (product
            ? productPhoto(product.productId, catalogue.discoverShops)
            : null);

    async function saveFlyer() {
        if (!product) return;
        setExporting(true);
        try {
            await downloadFlyer(product, image, style, shopName, note);
        } catch {
            toast.error(
                'This phone could not save the image. You can still share the product link.',
            );
        } finally {
            setExporting(false);
        }
    }

    return (
        <div className="space-y-4">
            <div className="grid gap-4 xl:grid-cols-2">
                <Panel title="Share a product">
                    {!product ? (
                        <EmptyState title="Your active offers will appear here" />
                    ) : (
                        <div className="space-y-3">
                            <label className="space-y-1 text-sm font-medium">
                                <span>Choose a product</span>
                                <select
                                    className={fieldClass}
                                    value={String(product.id)}
                                    onChange={(event) =>
                                        setSelected(event.target.value)
                                    }
                                >
                                    {active.map((listing) => (
                                        <option
                                            key={listing.id}
                                            value={listing.id}
                                        >
                                            {listing.productName}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div className="flex gap-3">
                                <PhotoThumb src={image} className="size-14" />
                                <div>
                                    <p className="font-bold">
                                        {product.productName}
                                    </p>
                                    <p className="text-sm">
                                        {money(product.listingPrice)}
                                    </p>
                                </div>
                            </div>
                            <Button
                                className="min-h-11"
                                onClick={() => onShare(product)}
                            >
                                <Share2 className="size-4" /> Share this product
                            </Button>
                        </div>
                    )}
                    <Button
                        variant="outline"
                        className="mt-3 min-h-11"
                        onClick={onShop}
                    >
                        <Store className="size-4" /> Preview my shop
                    </Button>
                </Panel>
                <Panel title="Make a promotional image">
                    <p className="mb-3 text-sm text-slate-600">
                        Save a simple graphic for WhatsApp Status, Facebook,
                        Instagram or TikTok. Use a product link alongside the
                        image.
                    </p>
                    {!product && (
                        <DemoNotice>
                            This example shows the layout. Add an active product
                            to export an image of your own.
                        </DemoNotice>
                    )}
                    <div className="space-y-3">
                        <label className="space-y-1 text-sm font-medium">
                            <span>Design</span>
                            <select
                                className={fieldClass}
                                value={style}
                                onChange={(event) =>
                                    setStyle(event.target.value as typeof style)
                                }
                            >
                                {flyerStyles.map((option) => (
                                    <option key={option}>{option}</option>
                                ))}
                            </select>
                        </label>
                        <label className="space-y-1 text-sm font-medium">
                            <span>Short message</span>
                            <Input
                                maxLength={100}
                                className="min-h-11"
                                value={note}
                                onChange={(event) =>
                                    setNote(event.target.value)
                                }
                                placeholder="For example, available this week"
                            />
                        </label>
                        <div
                            className={`space-y-2 rounded-xl border p-3 ${style === 'Price poster' ? 'border-sky-300 bg-sky-100' : style === 'New arrival' ? 'border-indigo-200 bg-indigo-50' : 'border-sky-200 bg-sky-50'}`}
                        >
                            <p className="text-xs font-semibold text-sky-900">
                                {style} ·{' '}
                                {product ? shopName : exampleShop.name} · Aire
                            </p>
                            <PhotoThumb
                                src={product ? image : exampleShop.image}
                                className="aspect-[2/1] w-full"
                            />
                            <p className="font-bold">
                                {product?.productName ?? exampleShop.product} ·{' '}
                                {money(
                                    product?.listingPrice ??
                                        exampleShop.buyerPrice,
                                )}
                            </p>
                            {note && (
                                <p className="text-sm break-words">{note}</p>
                            )}
                        </div>
                        <Button
                            variant="outline"
                            className="min-h-11"
                            disabled={!product || exporting}
                            onClick={() => void saveFlyer()}
                        >
                            <Download className="size-4" />
                            {exporting ? 'Preparing image…' : 'Save image'}
                        </Button>
                    </div>
                </Panel>
            </div>
            <Panel title="Shared links">
                <p className="mb-3 text-sm text-slate-600">
                    Links you copy or share here are listed for this session.
                    Visits and sales from each link aren’t tracked here yet.
                </p>
                {shared.length ? (
                    <ul className="space-y-2">
                        {shared.map(({ listing, createdAt }) => (
                            <li
                                key={listing.id}
                                className={`${brokerCard} space-y-1`}
                            >
                                <p className="font-semibold">
                                    {listing.productName}
                                </p>
                                <p className="text-sm break-all text-slate-600">
                                    {brokerListingHref(
                                        listing.productId,
                                        listing.id,
                                    )}{' '}
                                    · {formatDate(createdAt)}
                                </p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <EmptyState title="No links shared in this session" />
                )}
            </Panel>
            <Panel title="Simple ways to earn repeat customers">
                <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
                    <li>
                        Post a clear product photo, your selling price and the
                        link on WhatsApp Status.
                    </li>
                    <li>
                        Use a short TikTok video to show how the product is
                        used. Put the link where your profile allows it.
                    </li>
                    <li>
                        On Facebook, give the price and explain who fulfils the
                        order. Answer questions before customers pay.
                    </li>
                    <li>
                        Keep prices and availability up to date so people can
                        come back and buy with confidence.
                    </li>
                </ol>
            </Panel>
        </div>
    );
}
