import { router } from '@inertiajs/react';
import { Upload } from 'lucide-react';
import { useState } from 'react';
import { centreUpload } from '@/components/supplier/centre-api';
import { outlineButton, primaryButton } from '@/components/supplier/kit';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type Result = {
    created: number;
    skipped: number;
    errors: { row: number; message: string }[];
};

/** Adds many products from a CSV file; rows that cannot be saved are listed. */
export default function ProductImport() {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<Result | null>(null);

    const close = () => {
        setOpen(false);
        setFile(null);
        setError(null);

        if (result && result.created > 0) {
            router.reload();
        }

        setResult(null);
    };

    const send = async () => {
        if (!file) {
            setError('Choose a CSV file first.');

            return;
        }

        setBusy(true);
        setError(null);

        try {
            const body = new FormData();
            body.append('file', file);
            setResult(
                await centreUpload<Result>('/seller/products/import', body),
            );
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'The file could not be imported.',
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={outlineButton}
            >
                <Upload aria-hidden="true" className="h-4 w-4" />
                Import products
            </button>
            <Dialog open={open} onOpenChange={(next) => !next && close()}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Import products</DialogTitle>
                        <DialogDescription>
                            Add many products from a spreadsheet saved as CSV.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 text-sm">
                        {result ? (
                            <>
                                <p className="font-semibold">
                                    {result.created}{' '}
                                    {result.created === 1
                                        ? 'product was'
                                        : 'products were'}{' '}
                                    added
                                    {result.skipped > 0 &&
                                        `, ${result.skipped} left out`}
                                    .
                                </p>
                                <p className="text-muted-ink">
                                    Imported products stay incomplete until you
                                    open each one, add its photos and
                                    description, and save it. Then it is sent
                                    for review.
                                </p>
                                {result.errors.length > 0 && (
                                    <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-red-50 p-3 text-xs text-red-700">
                                        {result.errors.map((item) => (
                                            <li
                                                key={`${item.row}-${item.message}`}
                                            >
                                                Row {item.row}: {item.message}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </>
                        ) : (
                            <>
                                <p>
                                    Use the template so the columns match. Up to
                                    200 products at a time.{' '}
                                    <a
                                        href="/seller/products/import/template"
                                        className="font-semibold text-brand underline"
                                    >
                                        Download the template
                                    </a>
                                </p>
                                <input
                                    type="file"
                                    accept=".csv,text/csv"
                                    onChange={(event) =>
                                        setFile(event.target.files?.[0] ?? null)
                                    }
                                    className="block w-full text-sm"
                                />
                                {error && (
                                    <p role="alert" className="text-red-600">
                                        {error}
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                    <DialogFooter className="gap-2 sm:gap-2">
                        {result ? (
                            <button
                                type="button"
                                onClick={close}
                                className={primaryButton}
                            >
                                Done
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={close}
                                    className={outlineButton}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={send}
                                    className={primaryButton}
                                >
                                    {busy ? 'Importing…' : 'Import'}
                                </button>
                            </>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
