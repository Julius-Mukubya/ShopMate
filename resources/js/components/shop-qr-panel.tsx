import { Download, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { canvasBlob, saveBlob, shopQrImage } from '@/lib/share-card';

/**
 * A shop's own QR code: it opens the shop page, carries the shop logo in the
 * middle, and can be downloaded or printed for a counter, a box or a poster.
 */
export function ShopQrPanel({
    url,
    shopName,
    logo,
}: {
    url: string;
    shopName: string;
    logo: string | null;
}) {
    const [blob, setBlob] = useState<Blob | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let href: string | null = null;
        let live = true;

        shopQrImage({ url, shopName, logo })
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
    }, [url, shopName, logo]);

    const fileName = `aire-shop-qr-${shopName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)}.png`;

    function print() {
        if (!preview) return;
        const sheet = window.open('', '_blank');
        if (!sheet) {
            toast.info('Allow pop-ups to print, or download the image.');

            return;
        }
        sheet.document.write(
            `<!doctype html><title>${shopName.replace(/</g, '')}</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh}img{max-width:90vw;max-height:95vh}</style><img src="${preview}" onload="print()">`,
        );
        sheet.document.close();
    }

    return (
        <div className="space-y-3">
            {preview ? (
                <img
                    src={preview}
                    alt={`QR code for ${shopName}`}
                    className="mx-auto w-full max-w-72 rounded-xl border border-slate-200"
                />
            ) : (
                <p
                    role="status"
                    className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-600"
                >
                    {failed
                        ? 'The QR code could not be made on this device.'
                        : 'Preparing your QR code…'}
                </p>
            )}
            <p className="text-sm text-slate-600">
                Anyone who scans this opens your shop on Aire. Print it for your
                counter, packaging or posters.
            </p>
            <div className="flex flex-wrap gap-2">
                <Button
                    className="min-h-11"
                    disabled={!blob}
                    onClick={() => blob && saveBlob(blob, fileName)}
                >
                    <Download className="size-4" /> Download QR code
                </Button>
                <Button
                    variant="outline"
                    className="min-h-11"
                    disabled={!blob}
                    onClick={print}
                >
                    <Printer className="size-4" /> Print
                </Button>
            </div>
        </div>
    );
}
