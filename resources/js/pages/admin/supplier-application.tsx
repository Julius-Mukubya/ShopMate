import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Badge, card, formatDate } from '@/components/workspace/ui';
import {
    buttonClass,
    Errors,
    inputClass,
    secondaryButtonClass,
} from '@/lib/shop';

type Application = {
    id: number;
    reference: string;
    status: string;
    statusLabel: string;
    submittedAt: string | null;
    decidedAt: string | null;
    reviewNote: string | null;
    termsAcceptedAt: string | null;
    termsVersion: string | null;
    phoneVerified: boolean | null;
    logoUrl: string | null;
    canDecide: boolean;
    applicant: {
        id: number;
        name: string;
        email: string;
        mobile: string | null;
        role: string;
        joinedAt: string | null;
    };
    documents: {
        id: number;
        type: string;
        label: string;
        name: string;
        isImage: boolean;
        size: number;
        url: string;
    }[];
    events: {
        type: string;
        actor: string | null;
        from: string | null;
        to: string | null;
        note: string | null;
        at: string | null;
    }[];
    shopName: string | null;
    businessPhone: string | null;
    category: string | null;
    operationType: string | null;
    description: string | null;
    businessEmail: string | null;
    socialLinks: Record<string, string | null>;
    district: string | null;
    town: string | null;
    street: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    legalName: string | null;
    dateOfBirth: string | null;
    nationality: string | null;
    relationship: string | null;
    idType: string | null;
    idNumber: string | null;
    isRegistered: boolean | null;
    registeredName: string | null;
    registrationNumber: string | null;
    tin: string | null;
    licences: string | null;
};

const tone = (status: string) =>
    (
        {
            submitted: 'blue',
            changes_requested: 'amber',
            approved: 'green',
            rejected: 'red',
        } as const
    )[status as 'submitted'] ?? 'grey';

const words = (value: string | null) =>
    value
        ? value
              .replace(/_/g, ' ')
              .replace(/^./, (letter) => letter.toUpperCase())
        : null;

const eventLabels: Record<string, string> = {
    started: 'Started',
    submitted: 'Application sent',
    resubmitted: 'Updated application sent',
    changes_requested: 'More information asked for',
    approved: 'Approved',
    rejected: 'Not approved',
    document_viewed: 'Paper opened',
};

function Rows({ items }: { items: [string, ReactNode][] }) {
    return (
        <dl className="divide-y divide-line">
            {items
                .filter(
                    ([, value]) =>
                        value !== null && value !== undefined && value !== '',
                )
                .map(([label, value]) => (
                    <div
                        key={label}
                        className="grid grid-cols-3 gap-3 py-2 text-sm"
                    >
                        <dt className="text-muted-ink">{label}</dt>
                        <dd className="col-span-2 font-medium break-words">
                            {value}
                        </dd>
                    </div>
                ))}
        </dl>
    );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className={`${card} p-5`}>
            <h2 className="mb-2 font-bold">{title}</h2>
            {children}
        </section>
    );
}

export default function SupplierApplicationReview({
    application,
    documentTypes,
}: {
    application: Application;
    documentTypes: Record<string, string>;
}) {
    const flash = usePage<{ flash?: { success?: string } }>().props.flash;
    const [mode, setMode] = useState<'approve' | 'changes' | 'reject' | null>(
        null,
    );
    const form = useForm({ note: '' });
    const base = `/admin/supplier-applications/${application.id}`;
    const submit = (path: string) =>
        form.post(`${base}/${path}`, {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setMode(null);
            },
        });

    const pin =
        application.latitude !== null && application.longitude !== null ? (
            <a
                className="text-brand underline"
                href={`https://www.google.com/maps?q=${application.latitude},${application.longitude}`}
                target="_blank"
                rel="noreferrer"
            >
                {application.latitude}, {application.longitude}
            </a>
        ) : null;

    return (
        <div className="min-h-svh bg-page">
            <Head title={`Application ${application.reference}`} />
            <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
                <Link
                    href="/admin/dashboard?section=suppliers"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-ink hover:text-ink"
                >
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" />{' '}
                    Supplier applications
                </Link>

                <header className="flex flex-wrap items-center gap-3">
                    {application.logoUrl && (
                        <img
                            src={application.logoUrl}
                            alt=""
                            className="h-14 w-14 rounded-full object-cover"
                        />
                    )}
                    <div className="min-w-0 flex-1">
                        <h1 className="truncate text-xl font-bold">
                            {application.shopName ?? 'Unnamed shop'}
                        </h1>
                        <p className="text-sm text-muted-ink">
                            {application.reference} · sent{' '}
                            {formatDate(application.submittedAt)}
                        </p>
                    </div>
                    <Badge tone={tone(application.status)}>
                        {application.statusLabel}
                    </Badge>
                </header>

                {flash?.success && (
                    <p
                        role="status"
                        className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
                    >
                        {flash.success}
                    </p>
                )}

                {application.reviewNote &&
                    application.status !== 'submitted' && (
                        <p className="rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-line">
                            <span className="font-semibold">
                                Reason given:{' '}
                            </span>
                            {application.reviewNote}
                        </p>
                    )}

                <div className="grid gap-5 lg:grid-cols-2">
                    <Panel title="Applicant account">
                        <Rows
                            items={[
                                ['Name', application.applicant.name],
                                ['Email', application.applicant.email],
                                ['Mobile', application.applicant.mobile],
                                ['Account role', application.applicant.role],
                                ['Joined', application.applicant.joinedAt],
                                [
                                    'Phone verified',
                                    application.phoneVerified ? 'Yes' : 'No',
                                ],
                            ]}
                        />
                    </Panel>
                    <Panel title="Business">
                        <Rows
                            items={[
                                ['Shop name', application.shopName],
                                ['Phone', application.businessPhone],
                                ['Category', words(application.category)],
                                ['Operation', words(application.operationType)],
                                ['Email', application.businessEmail],
                                ['Description', application.description],
                                ...Object.entries(
                                    application.socialLinks ?? {},
                                ).map(
                                    ([key, value]) =>
                                        [words(key) ?? key, value] as [
                                            string,
                                            ReactNode,
                                        ],
                                ),
                            ]}
                        />
                    </Panel>
                    <Panel title="Location">
                        <Rows
                            items={[
                                ['District', application.district],
                                ['Town or area', application.town],
                                ['Street', application.street],
                                ['Address', application.address],
                                ['Pin', pin],
                            ]}
                        />
                    </Panel>
                    <Panel title="Identity and registration">
                        <Rows
                            items={[
                                ['Legal name', application.legalName],
                                ['Date of birth', application.dateOfBirth],
                                ['Nationality', application.nationality],
                                [
                                    'Role in business',
                                    words(application.relationship),
                                ],
                                ['ID type', words(application.idType)],
                                ['ID number', application.idNumber],
                                [
                                    'Registered',
                                    application.isRegistered === null
                                        ? null
                                        : application.isRegistered
                                          ? 'Yes'
                                          : 'No, individual trader',
                                ],
                                ['Registered name', application.registeredName],
                                [
                                    'Registration no.',
                                    application.registrationNumber,
                                ],
                                ['TIN', application.tin],
                                ['Licences', application.licences],
                                [
                                    'Terms',
                                    application.termsAcceptedAt
                                        ? `Accepted ${formatDate(application.termsAcceptedAt)} (${application.termsVersion})`
                                        : null,
                                ],
                            ]}
                        />
                    </Panel>
                </div>

                <Panel title="Papers">
                    {application.documents.length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            No papers were added.
                        </p>
                    ) : (
                        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {application.documents.map((document) => (
                                <li
                                    key={document.id}
                                    className="rounded-xl border border-line p-2"
                                >
                                    <a
                                        href={document.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="block"
                                    >
                                        <span className="flex h-36 items-center justify-center overflow-hidden rounded-lg bg-page">
                                            {document.isImage ? (
                                                <img
                                                    src={document.url}
                                                    alt={document.label}
                                                    loading="lazy"
                                                    className="h-full w-full object-contain"
                                                />
                                            ) : (
                                                <FileText
                                                    aria-hidden="true"
                                                    className="h-10 w-10 text-muted-ink"
                                                />
                                            )}
                                        </span>
                                        <span className="mt-2 block text-sm font-semibold">
                                            {documentTypes[document.type] ??
                                                document.label}
                                        </span>
                                        <span className="block truncate text-xs text-muted-ink">
                                            {document.name}
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="mt-3 text-xs text-muted-ink">
                        Opening a paper is written to this application&apos;s
                        history.
                    </p>
                </Panel>

                {application.canDecide && (
                    <Panel title="Decision">
                        {mode === null ? (
                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    className={buttonClass}
                                    onClick={() => setMode('approve')}
                                >
                                    Approve
                                </button>
                                <button
                                    type="button"
                                    className={secondaryButtonClass}
                                    onClick={() => setMode('changes')}
                                >
                                    Ask for changes
                                </button>
                                <button
                                    type="button"
                                    className={secondaryButtonClass}
                                    onClick={() => setMode('reject')}
                                >
                                    Reject
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <p className="text-sm text-muted-ink">
                                    {mode === 'approve'
                                        ? 'The applicant gets supplier access and keeps everything they have as a customer. Verification badges and payments are decided separately.'
                                        : mode === 'changes'
                                          ? 'Say what they need to fix or add. They can then update and send it again.'
                                          : 'Say why. The applicant will read this.'}
                                </p>
                                <textarea
                                    value={form.data.note}
                                    onChange={(event) =>
                                        form.setData('note', event.target.value)
                                    }
                                    rows={3}
                                    maxLength={1000}
                                    placeholder={
                                        mode === 'approve'
                                            ? 'A note for the applicant (optional)'
                                            : 'Reason'
                                    }
                                    className={`${inputClass} w-full`}
                                />
                                <Errors errors={form.errors} />
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        disabled={form.processing}
                                        className={buttonClass}
                                        onClick={() =>
                                            submit(
                                                mode === 'approve'
                                                    ? 'approve'
                                                    : mode === 'changes'
                                                      ? 'request-changes'
                                                      : 'reject',
                                            )
                                        }
                                    >
                                        {mode === 'approve'
                                            ? 'Confirm approval'
                                            : mode === 'changes'
                                              ? 'Send request'
                                              : 'Confirm rejection'}
                                    </button>
                                    <button
                                        type="button"
                                        className={secondaryButtonClass}
                                        onClick={() => {
                                            setMode(null);
                                            form.reset();
                                            form.clearErrors();
                                        }}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </Panel>
                )}

                <Panel title="History">
                    <ol className="space-y-3">
                        {[...application.events]
                            .reverse()
                            .map((event, index) => (
                                <li
                                    key={`${event.type}-${index}`}
                                    className="text-sm"
                                >
                                    <p className="font-semibold">
                                        {eventLabels[event.type] ??
                                            words(event.type)}
                                        <span className="font-normal text-muted-ink">
                                            {' '}
                                            · {event.actor ??
                                                'Applicant'} ·{' '}
                                            {formatDate(event.at)}
                                        </span>
                                    </p>
                                    {event.note && (
                                        <p className="mt-0.5">{event.note}</p>
                                    )}
                                </li>
                            ))}
                    </ol>
                </Panel>

                <button
                    type="button"
                    className="text-sm font-semibold text-muted-ink hover:text-ink"
                    onClick={() =>
                        router.visit('/admin/dashboard?section=suppliers')
                    }
                >
                    Back to the list
                </button>
            </div>
        </div>
    );
}
