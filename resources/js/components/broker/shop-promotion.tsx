import {
    ArrowUpRight,
    Copy,
    Download,
    Eye,
    ImagePlus,
    Share2,
    Store,
} from 'lucide-react';
import { useState } from 'react';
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

function previewFile(file: File | undefined, onRead: (value: string) => void) {
    if (!file) return;
    if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    ) {
        toast.error('Choose a JPG, PNG or WebP image under 5 MB.');
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        if (typeof reader.result === 'string') onRead(reader.result);
    };
    reader.onerror = () => toast.error('The photo could not be opened.');
    reader.readAsDataURL(file);
}

export function MyShop({
    draft,
    catalogue,
    onChange,
    onPromote,
}: {
    draft: ShopDraft;
    catalogue: BrokerCatalogue;
    onChange: (draft: ShopDraft) => void;
    onPromote: () => void;
}) {
    const [preview, setPreview] = useState(false);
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

    return (
        <div className="space-y-4">
            <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
                <strong>Shop preview.</strong> Changes here are temporary. The
                public shop address and publishing controls will be available
                when shop management is connected.
            </p>
            <div className="flex flex-wrap gap-2" aria-label="Shop view">
                <Button
                    className="min-h-11"
                    variant={preview ? 'outline' : 'default'}
                    aria-pressed={!preview}
                    onClick={() => setPreview(false)}
                >
                    Edit shop preview
                </Button>
                <Button
                    className="min-h-11"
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
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
                    <Panel title="Shop details">
                        <div className="grid gap-4 sm:grid-cols-2">
                            {(
                                [
                                    ['name', 'Shop name'],
                                    ['category', 'Business category'],
                                    ['location', 'Shop location'],
                                    ['contact', 'Public contact'],
                                ] as const
                            ).map(([key, title]) => (
                                <label
                                    key={key}
                                    className="space-y-1 text-sm font-medium"
                                >
                                    <span>{title}</span>
                                    <Input
                                        maxLength={100}
                                        className="min-h-11"
                                        value={draft[key]}
                                        onChange={(event) =>
                                            onChange({
                                                ...draft,
                                                [key]: event.target.value,
                                            })
                                        }
                                    />
                                </label>
                            ))}
                            <label className="space-y-1 text-sm font-medium sm:col-span-2">
                                <span>About the shop</span>
                                <textarea
                                    maxLength={700}
                                    className={`${fieldClass} min-h-24 py-2`}
                                    value={draft.bio}
                                    onChange={(event) =>
                                        onChange({
                                            ...draft,
                                            bio: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            {(['avatar', 'cover'] as const).map((key) => (
                                <label
                                    key={key}
                                    className="space-y-2 text-sm font-medium"
                                >
                                    <span className="flex items-center gap-2">
                                        <ImagePlus className="size-4" />
                                        {key === 'avatar'
                                            ? 'Shop logo'
                                            : 'Cover photo'}
                                    </span>
                                    <PhotoThumb
                                        src={draft[key]}
                                        className={
                                            key === 'avatar'
                                                ? 'size-16'
                                                : 'aspect-[3/1] w-full'
                                        }
                                    />
                                    <Input
                                        className="min-h-11"
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={(event) =>
                                            previewFile(
                                                event.target.files?.[0],
                                                (value) =>
                                                    onChange({
                                                        ...draft,
                                                        [key]: value,
                                                    }),
                                            )
                                        }
                                    />
                                </label>
                            ))}
                        </div>
                    </Panel>
                    <Panel
                        title="Shop link and visibility"
                        action={<Badge tone="grey">Unpublished preview</Badge>}
                    >
                        <p className="text-sm text-slate-600">
                            A public shop link, ratings and followers will
                            appear after storefront publishing is connected. You
                            can share your active product links now.
                        </p>
                        <div className="mt-4 grid gap-2">
                            <Button
                                disabled
                                variant="outline"
                                className="min-h-11"
                            >
                                <Copy className="size-4" /> Copy shop link
                            </Button>
                            <Button
                                disabled
                                variant="outline"
                                className="min-h-11"
                            >
                                <Share2 className="size-4" /> Share shop
                            </Button>
                            <Button onClick={onPromote} className="min-h-11">
                                Share a product instead
                            </Button>
                        </div>
                    </Panel>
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
