import { Head, Link, useForm } from '@inertiajs/react';
import AttachmentField from '@/components/attachment-field';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Evidence = { id: number; name: string; size: number; url: string };

type Ticket = {
    id: number;
    reference: string | null;
    subject: string;
    category: string;
    status: string;
    statusLabel: string;
    message: string;
    order: string | null;
    createdAt: string | null;
    canReply: boolean;
    attachments: Evidence[];
    conversation: {
        id: number;
        body: string;
        fromSupport: boolean;
        author: string;
        at: string | null;
        attachments: Evidence[];
    }[];
};

const stamp = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-UG') : '';

function Files({ files }: { files: Evidence[] }) {
    return files.length === 0 ? null : (
        <ul className="mt-2 flex flex-wrap gap-2 text-xs">
            {files.map((f) => (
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
    );
}

export default function SupportShow({
    ticket,
    limits,
}: {
    ticket: Ticket;
    limits: { files: number; megabytes: number };
}) {
    const form = useForm<{ body: string; attachments: File[] }>({
        body: '',
        attachments: [],
    });

    return (
        <>
            <Head title={ticket.subject} />
            <AccountSidebarLayout breadcrumbLabel="Support tickets">
                <div className="space-y-4">
                    <Link
                        href="/support"
                        className="text-sm font-semibold text-brand underline"
                    >
                        ← All tickets
                    </Link>
                    <header className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                        <p className="text-xs text-gray-500">
                            {ticket.reference} · {ticket.category}
                            {ticket.order ? ` · Order ${ticket.order}` : ''}
                        </p>
                        <h1 className="text-xl font-bold">{ticket.subject}</h1>
                        <p className="mt-1 text-sm font-semibold">
                            Status: {ticket.statusLabel}
                        </p>
                        {ticket.status === 'awaiting_customer' && (
                            <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                                We are waiting for your reply.
                            </p>
                        )}
                    </header>

                    <ol className="space-y-3" aria-label="Conversation">
                        <li className="rounded-2xl border border-gray-200 bg-white p-4">
                            <p className="text-xs font-semibold text-gray-500">
                                You · {stamp(ticket.createdAt)}
                            </p>
                            <p className="mt-1 text-sm whitespace-pre-line">
                                {ticket.message}
                            </p>
                            <Files files={ticket.attachments} />
                        </li>
                        {ticket.conversation.map((reply) => (
                            <li
                                key={reply.id}
                                className={`rounded-2xl border p-4 ${reply.fromSupport ? 'border-brand/30 bg-brand/5' : 'border-gray-200 bg-white'}`}
                            >
                                <p className="text-xs font-semibold text-gray-500">
                                    {reply.author} · {stamp(reply.at)}
                                </p>
                                <p className="mt-1 text-sm whitespace-pre-line">
                                    {reply.body}
                                </p>
                                <Files files={reply.attachments} />
                            </li>
                        ))}
                    </ol>

                    {ticket.canReply ? (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(
                                    `/support-cases/${ticket.id}/replies`,
                                    {
                                        forceFormData: true,
                                        preserveScroll: true,
                                        onSuccess: () => form.reset(),
                                    },
                                );
                            }}
                            className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                        >
                            <label className="block text-sm font-medium">
                                {ticket.status === 'resolved'
                                    ? 'Not solved? Reply to reopen this ticket'
                                    : 'Your reply'}
                                <textarea
                                    value={form.data.body}
                                    maxLength={3000}
                                    rows={4}
                                    onChange={(e) =>
                                        form.setData('body', e.target.value)
                                    }
                                    className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2"
                                />
                                {form.errors.body && (
                                    <span
                                        role="alert"
                                        className="text-sm text-red-700"
                                    >
                                        {form.errors.body}
                                    </span>
                                )}
                            </label>
                            <AttachmentField
                                files={form.data.attachments}
                                onChange={(files) =>
                                    form.setData('attachments', files)
                                }
                                max={limits.files}
                                megabytes={limits.megabytes}
                                error={form.errors.attachments}
                            />
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Sending…' : 'Send reply'}
                            </Button>
                        </form>
                    ) : (
                        <p className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
                            This ticket is closed. If you still need help,{' '}
                            <Link
                                href="/support"
                                className="font-semibold text-brand underline"
                            >
                                open a new ticket
                            </Link>
                            .
                        </p>
                    )}
                </div>
            </AccountSidebarLayout>
        </>
    );
}
