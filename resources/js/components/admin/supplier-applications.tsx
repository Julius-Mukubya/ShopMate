import { Link, useForm } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import type { FormEvent } from 'react';
import { Avatar, Badge, card, formatDate } from '@/components/workspace/ui';
import { buttonClass, EmptyState, Errors, inputClass } from '@/lib/shop';

/** One supplier application in the admin review list. */
export type SupplierApplicationRow = {
    id: number;
    reference: string;
    shop: string | null;
    applicant: string;
    email: string;
    status: string;
    statusLabel: string;
    submittedAt: string | null;
};

/** Whether suppliers must send a document type. */
export type VerificationDocumentRow = {
    type: string;
    label: string;
    mode: 'required' | 'optional' | 'off';
};

const applicationTone = (status: string) =>
    (
        {
            submitted: 'blue',
            changes_requested: 'amber',
            approved: 'green',
            rejected: 'red',
        } as const
    )[status as 'submitted'] ?? 'grey';

export function SupplierApplicationsSection({
    applications,
}: {
    applications: SupplierApplicationRow[];
}) {
    if (applications.length === 0) {
        return (
            <EmptyState title="No supplier applications yet">
                Applications appear here once someone sends them from Sell on
                Aire.
            </EmptyState>
        );
    }

    return (
        <ul className={`${card} divide-y divide-line`}>
            {applications.map((application) => (
                <li key={application.id}>
                    <Link
                        href={`/admin/supplier-applications/${application.id}`}
                        className="flex items-center gap-3 p-4 hover:bg-page"
                    >
                        <Avatar
                            name={application.shop ?? application.applicant}
                        />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">
                                {application.shop ?? 'Unnamed shop'}
                            </span>
                            <span className="block truncate text-sm text-muted-ink">
                                {application.applicant} ·{' '}
                                {application.reference}
                                {application.submittedAt
                                    ? ` · ${formatDate(application.submittedAt)}`
                                    : ''}
                            </span>
                        </span>
                        <Badge tone={applicationTone(application.status)}>
                            {application.statusLabel}
                        </Badge>
                        <ArrowRight
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 text-muted-ink"
                        />
                    </Link>
                </li>
            ))}
        </ul>
    );
}

export function VerificationDocuments({
    documents,
}: {
    documents: VerificationDocumentRow[];
}) {
    const form = useForm({
        documents: Object.fromEntries(
            documents.map((document) => [document.type, document.mode]),
        ) as Record<string, string>,
    });
    const save = (event: FormEvent) => {
        event.preventDefault();
        form.patch('/admin/settings/documents', { preserveScroll: true });
    };

    return (
        <form onSubmit={save} className={`${card} max-w-2xl p-5 sm:p-6`}>
            <h2 className="font-bold">Verification documents</h2>
            <p className="text-sm text-muted-ink">
                Choose which papers suppliers must send. Papers about a
                registered business are only asked of registered businesses.
            </p>
            <ul className="mt-4 divide-y divide-line">
                {documents.map((document) => (
                    <li
                        key={document.type}
                        className="flex items-center justify-between gap-3 py-3"
                    >
                        <label
                            htmlFor={`doc-${document.type}`}
                            className="text-sm font-medium"
                        >
                            {document.label}
                        </label>
                        <select
                            id={`doc-${document.type}`}
                            value={form.data.documents[document.type]}
                            onChange={(event) =>
                                form.setData('documents', {
                                    ...form.data.documents,
                                    [document.type]: event.target.value,
                                })
                            }
                            className={`${inputClass} w-36! shrink-0`}
                        >
                            <option value="required">Required</option>
                            <option value="optional">Optional</option>
                            <option value="off">Not asked</option>
                        </select>
                    </li>
                ))}
            </ul>
            <Errors errors={form.errors} />
            <div className="mt-5 flex items-center gap-3">
                <button disabled={form.processing} className={buttonClass}>
                    Save documents
                </button>
                {form.recentlySuccessful && (
                    <p
                        role="status"
                        className="text-sm font-medium text-green-700"
                    >
                        Saved.
                    </p>
                )}
            </div>
        </form>
    );
}
