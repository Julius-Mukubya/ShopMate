import { Paperclip } from 'lucide-react';

/** Evidence files for a ticket or report. The server checks type, size and count again. */
export default function AttachmentField({
    files,
    onChange,
    max,
    megabytes,
    error,
}: {
    files: File[];
    onChange: (files: File[]) => void;
    max: number;
    megabytes: number;
    error?: string;
}) {
    return (
        <div className="space-y-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Paperclip aria-hidden="true" className="size-4" />
                Attach photos or a PDF (optional)
                <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(event) =>
                        onChange(
                            Array.from(event.target.files ?? []).slice(0, max),
                        )
                    }
                />
            </label>
            <p className="text-xs text-gray-500">
                Up to {max} files, {megabytes} MB each. JPG, PNG, WebP or PDF.
            </p>
            {files.length > 0 && (
                <ul className="text-xs text-gray-700">
                    {files.map((file) => (
                        <li key={file.name + file.size}>{file.name}</li>
                    ))}
                </ul>
            )}
            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
