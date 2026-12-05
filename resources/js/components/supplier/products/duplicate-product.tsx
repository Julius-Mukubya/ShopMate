import { router } from '@inertiajs/react';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { outlineButton, primaryButton } from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

/** Makes a copy to start from. Stock and the product code are never copied; photos are the supplier's choice. */
export default function DuplicateProduct({
    productId,
    hasPhotos,
    className = outlineButton,
}: {
    productId: number;
    hasPhotos: boolean;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [photos, setPhotos] = useState(true);
    const [busy, setBusy] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={className}
            >
                <Copy aria-hidden="true" className="h-4 w-4" />
                Duplicate
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Duplicate this product</DialogTitle>
                        <DialogDescription>
                            The copy keeps the details and options. It starts
                            with no stock and no product code, and it is not
                            sent for review until you check it and save it.
                        </DialogDescription>
                    </DialogHeader>
                    {hasPhotos && (
                        <label className="flex min-h-11 items-center gap-3 text-sm">
                            <input
                                type="checkbox"
                                checked={photos}
                                onChange={(event) =>
                                    setPhotos(event.target.checked)
                                }
                                className="h-5 w-5"
                            />
                            Copy the photos too
                        </label>
                    )}
                    <DialogFooter className="gap-2 sm:gap-2">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className={outlineButton}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                setBusy(true);
                                router.post(
                                    `/seller/products/${productId}/duplicate`,
                                    { include_photos: hasPhotos && photos },
                                    { onFinish: () => setBusy(false) },
                                );
                            }}
                            className={primaryButton}
                        >
                            {busy ? 'Copying…' : 'Make a copy'}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
