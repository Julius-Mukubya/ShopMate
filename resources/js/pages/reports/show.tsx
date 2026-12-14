import { Head, Link } from '@inertiajs/react';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Report = {
    id: number;
    reference: string | null;
    about: string;
    reason: string;
    statusLabel: string;
    details: string | null;
    pageUrl: string | null;
    resolution: string | null;
    createdAt: string | null;
    attachments: { id: number; name: string; url: string }[];
    history: { id: number; text: string; at: string | null }[];
};

export default function ReportShow({ report }: { report: Report }) {
    return (
        <>
            <Head title={`Report ${report.reference ?? ''}`} />
            <AccountSidebarLayout breadcrumbLabel="Report a problem">
                <div className="space-y-4">
                    <Link
                        href="/reports"
                        className="text-sm font-semibold text-brand underline"
                    >
                        ← All reports
                    </Link>
                    <article className="space-y-2 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                        <p className="text-xs text-gray-500">
                            {report.reference} · {report.about}
                        </p>
                        <h1 className="text-xl font-bold">{report.reason}</h1>
                        <p className="text-sm font-semibold">
                            Status: {report.statusLabel}
                        </p>
                        {report.details && (
                            <p className="text-sm whitespace-pre-line">
                                {report.details}
                            </p>
                        )}
                        {report.pageUrl && (
                            <p className="text-xs break-all text-gray-500">
                                Page: {report.pageUrl}
                            </p>
                        )}
                        {report.attachments.length > 0 && (
                            <ul className="flex flex-wrap gap-2 text-xs">
                                {report.attachments.map((f) => (
                                    <li key={f.id}>
                                        <a
                                            href={f.url}
                                            className="rounded-lg border border-gray-300 px-2 py-1 font-medium text-brand underline"
                                        >
                                            {f.name}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {report.resolution && (
                            <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900">
                                Outcome: {report.resolution}
                            </p>
                        )}
                    </article>
                    <ol className="space-y-2" aria-label="History">
                        {report.history.map((event) => (
                            <li
                                key={event.id}
                                className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm"
                            >
                                <span className="text-xs text-gray-500">
                                    {event.at
                                        ? new Date(event.at).toLocaleString(
                                              'en-UG',
                                          )
                                        : ''}
                                </span>
                                <br />
                                {event.text}
                            </li>
                        ))}
                    </ol>
                </div>
            </AccountSidebarLayout>
        </>
    );
}
