import { Head, Link, useForm } from '@inertiajs/react';
import { Flag } from 'lucide-react';
import AttachmentField from '@/components/attachment-field';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Report = {
    id: number;
    reference: string | null;
    about: string;
    reason: string;
    status: string;
    statusLabel: string;
    createdAt: string | null;
};

type Props = {
    reports: {
        data: Report[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    reasons: { id: string; label: string }[];
    limits: { files: number; megabytes: number };
};

const input =
    'mt-1 block min-h-11 w-full rounded-xl border border-gray-300 px-3';

export default function ReportsIndex({ reports, reasons, limits }: Props) {
    const form = useForm<{
        subject_type: string;
        reason: string;
        details: string;
        page_url: string;
        attachments: File[];
    }>({
        subject_type: 'platform',
        reason: 'broken_page',
        details: '',
        page_url: '',
        attachments: [],
    });

    return (
        <>
            <Head title="Report a problem" />
            <AccountSidebarLayout breadcrumbLabel="Report a problem">
                <div className="space-y-6">
                    <h1 className="text-xl font-bold">Report a problem</h1>
                    <p className="text-sm text-gray-600">
                        Tell us about something that is broken, wrong or
                        suspicious on Aire. For help with an order or payment,{' '}
                        <Link
                            href="/support"
                            className="font-semibold text-brand underline"
                        >
                            open a support ticket
                        </Link>{' '}
                        instead.
                    </p>
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post('/reports', {
                                forceFormData: true,
                                onSuccess: () => form.reset(),
                            });
                        }}
                        className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                    >
                        <label className="block text-sm font-medium">
                            What kind of problem?
                            <select
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                className={input}
                            >
                                {reasons.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-sm font-medium">
                            What happened?
                            <textarea
                                value={form.data.details}
                                maxLength={2000}
                                rows={5}
                                onChange={(e) =>
                                    form.setData('details', e.target.value)
                                }
                                className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2"
                            />
                            {form.errors.details && (
                                <span
                                    role="alert"
                                    className="text-sm text-red-700"
                                >
                                    {form.errors.details}
                                </span>
                            )}
                        </label>
                        <label className="block text-sm font-medium">
                            Page address (optional)
                            <input
                                value={form.data.page_url}
                                maxLength={500}
                                placeholder="https://…"
                                onChange={(e) =>
                                    form.setData('page_url', e.target.value)
                                }
                                className={input}
                            />
                        </label>
                        <AttachmentField
                            files={form.data.attachments}
                            onChange={(files) =>
                                form.setData('attachments', files)
                            }
                            max={limits.files}
                            megabytes={limits.megabytes}
                            error={
                                form.errors.attachments ??
                                form.errors['attachments.0']
                            }
                        />
                        {form.errors.reason && (
                            <p role="alert" className="text-sm text-red-700">
                                {form.errors.reason}
                            </p>
                        )}
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Sending…' : 'Send report'}
                        </Button>
                    </form>

                    <section>
                        <h2 className="mb-2 text-base font-semibold">
                            Your reports
                        </h2>
                        {reports.data.length === 0 ? (
                            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
                                <Flag
                                    aria-hidden="true"
                                    className="mx-auto size-8 text-gray-400"
                                />
                                <p className="mt-2 font-semibold">
                                    You have not sent a report
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
                                {reports.data.map((report) => (
                                    <li key={report.id}>
                                        <Link
                                            href={`/reports/${report.id}`}
                                            className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-semibold">
                                                    {report.reason}
                                                </span>
                                                <span className="block text-xs text-gray-500">
                                                    {report.reference} ·{' '}
                                                    {report.about}
                                                </span>
                                            </span>
                                            <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold">
                                                {report.statusLabel}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {(reports.prev_page_url || reports.next_page_url) && (
                            <nav className="mt-3 flex justify-between text-sm font-semibold">
                                {reports.prev_page_url ? (
                                    <Link
                                        href={reports.prev_page_url}
                                        className="text-brand underline"
                                    >
                                        Newer
                                    </Link>
                                ) : (
                                    <span />
                                )}
                                {reports.next_page_url && (
                                    <Link
                                        href={reports.next_page_url}
                                        className="text-brand underline"
                                    >
                                        Older
                                    </Link>
                                )}
                            </nav>
                        )}
                    </section>
                </div>
            </AccountSidebarLayout>
        </>
    );
}
