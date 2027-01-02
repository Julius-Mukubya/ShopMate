import { ArrowUpRight, Copy, Download, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    canShareFile,
    canvasBlob,
    productCardImage,
    saveBlob,
} from '@/lib/share-card';

export type ShareableProduct = {
    name: string;
    priceText: string;
    image: string | null;
    /** Address of the product page, relative or absolute. */
    link: string;
    shopName: string;
    shopLogo: string | null;
};

/**
 * Shares a product as an advert: a picture with the photo, name, price and a QR
 * code, sent together with the product link and a short message. On a phone the
 * picture goes straight to WhatsApp (choose My status or a chat).
 */
export function ShareProductDialog({
    product,
    onClose,
    onShared,
}: {
    product: ShareableProduct;
    onClose: () => void;
    onShared?: () => void;
}) {
    const url = new URL(product.link, window.location.origin).href;
    const [message, setMessage] = useState(
        `${product.name} — ${product.priceText}. Order it on Aire from ${product.shopName}.`,
    );
    const [blob, setBlob] = useState<Blob | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const fileName = `aire-${product.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)}.png`;
    const text = `${message}\n${url}`;

    useEffect(() => {
        let href: string | null = null;
        let live = true;

        productCardImage({ ...product, url })
            .then(canvasBlob)
            .then((made) => {
                if (!live) return;
                href = URL.createObjectURL(made);
                setBlob(made);
                setPreview(href);
            })
            .catch(() => live && setFailed(true));

        return () => {
            live = false;
            if (href) URL.revokeObjectURL(href);
        };
        // The picture depends only on the product, not on the message.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [product.name, product.priceText, product.image, url]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            onShared?.();
            toast.success('Product link copied');
        } catch {
            toast.info('Select the link and copy it.');
        }
    }

    function save() {
        if (!blob) return;
        saveBlob(blob, fileName);
        onShared?.();
    }

    async function send() {
        const file = blob ? canShareFile(blob, fileName) : null;

        if (file) {
            try {
                // The link is inside the text so it travels with the picture.
                await navigator.share({
                    files: [file],
                    title: product.name,
                    text,
                });
                onShared?.();
            } catch (error) {
                if (
                    !(
                        error instanceof DOMException &&
                        error.name === 'AbortError'
                    )
                )
                    toast.error(
                        'Sharing did not open. Save the image instead.',
                    );
            }

            return;
        }

        // This browser cannot pass a picture to WhatsApp: save it, then open WhatsApp with the words.
        save();
        window.open(
            `https://wa.me/?text=${encodeURIComponent(text)}`,
            '_blank',
            'noopener,noreferrer',
        );
        toast.info('Image saved. Attach it in WhatsApp next to the message.');
    }

    const canSendFile = blob !== null && canShareFile(blob, fileName) !== null;

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Share this product</DialogTitle>
                    <DialogDescription>
                        Sends a picture with the photo, price and a QR code,
                        together with the product link.
                    </DialogDescription>
                </DialogHeader>
                {preview ? (
                    <img
                        src={preview}
                        alt={`Advert for ${product.name}`}
                        className="mx-auto max-h-[45dvh] rounded-xl border border-slate-200"
                    />
                ) : (
                    <p
                        role="status"
                        className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-600"
                    >
                        {failed
                            ? 'The picture could not be made. You can still share the link.'
                            : 'Preparing the picture…'}
                    </p>
                )}
                <label className="space-y-1 text-sm font-medium">
                    <span>Message to send with it</span>
                    <textarea
                        maxLength={500}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        className="min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                </label>
                <div className="flex flex-wrap gap-2">
                    <Button
                        className="min-h-11"
                        disabled={!blob && !failed}
                        onClick={() => void send()}
                    >
                        {canSendFile ? (
                            <Share2 className="size-4" />
                        ) : (
                            <ArrowUpRight className="size-4" />
                        )}
                        {canSendFile
                            ? 'Send to WhatsApp (status or chat)'
                            : 'Share on WhatsApp'}
                    </Button>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        disabled={!blob}
                        onClick={save}
                    >
                        <Download className="size-4" /> Save image
                    </Button>
                    <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => void copy()}
                    >
                        <Copy className="size-4" /> Copy link
                    </Button>
                </div>
                <p className="text-xs text-slate-600">
                    {canSendFile
                        ? 'In the WhatsApp screen that opens, choose My status to post it as a status.'
                        : 'This browser cannot send a picture straight to WhatsApp. The image is saved, then add it to your status or chat from your gallery.'}
                </p>
            </DialogContent>
        </Dialog>
    );
}
