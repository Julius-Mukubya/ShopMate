import { Download, Eye, EyeOff, FileText } from 'lucide-react';
import { useState } from 'react';

export type EvidenceFile = {
    id: number;
    name: string;
    url: string;
    size?: number;
};

const isImage = (name: string) => /\.(jpe?g|png|webp)$/i.test(name);
const isPdf = (name: string) => /\.pdf$/i.test(name);

/**
 * Files attached to a ticket or a report. Each is hidden until the person taps it, then shown here on the page (a
 * picture, or the first pages of a PDF) instead of being downloaded. A small link still downloads it for those who want it.
 */
export default function EvidenceFiles({ files }: { files: EvidenceFile[] }) {
    const [open, setOpen] = useState<number | null>(null);

    if (files.length === 0) {
        return null;
    }

    return (
        <div className="mt-2">
            <ul className="flex flex-wrap gap-2 text-xs">
                {files.map((file) => (
                    <li key={file.id}>
                        <button
                            type="button"
                            aria-expanded={open === file.id}
                            onClick={() =>
                                setOpen(open === file.id ? null : file.id)
                            }
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 font-medium text-brand hover:bg-gray-50"
                        >
                            {open === file.id ? (
                                <EyeOff
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                            ) : (
                                <Eye
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                            )}
                            <span className="max-w-48 truncate">
                                {file.name}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>

            {files.map((file) =>
                open === file.id ? (
                    <div
                        key={file.id}
                        className="mt-2 overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
                    >
                        <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2 text-xs">
                            <span className="flex min-w-0 items-center gap-1.5 font-medium">
                                <FileText
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 text-gray-500"
                                />
                                <span className="truncate">{file.name}</span>
                            </span>
                            <a
                                href={`${file.url}?download=1`}
                                className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand hover:underline"
                            >
                                <Download
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                                Download
                            </a>
                        </div>
                        {isImage(file.name) ? (
                            <img
                                src={file.url}
                                alt={file.name}
                                className="mx-auto max-h-[70vh] w-auto max-w-full object-contain"
                            />
                        ) : isPdf(file.name) ? (
                            <iframe
                                src={file.url}
                                title={file.name}
                                className="h-[70vh] w-full bg-white"
                            />
                        ) : (
                            <p className="p-4 text-sm text-gray-600">
                                This file cannot be shown here. Use Download.
                            </p>
                        )}
                    </div>
                ) : null,
            )}
        </div>
    );
}
