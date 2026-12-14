import { Head, Link, useForm } from '@inertiajs/react';
import { LifeBuoy } from 'lucide-react';
import AttachmentField from '@/components/attachment-field';
import { Button } from '@/components/ui/button';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Ticket = {
    id: number;
    reference: string | null;
    subject: string;
    category: string;
    status: string;
    statusLabel: string;
    updatedAt: string | null;
};

type Props = {
    tickets: {
        data: Ticket[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    categories: { id: string; label: string }[];
    orders: { id: number; number: string }[];
    limits: { files: number; megabytes: number };
};

const tone: Record<string, string> = {
    open: 'bg-blue-100 text-blue-800',
    investigating: 'bg-amber-100 text-amber-800',
    awaiting_customer: 'bg-red-100 text-red-800',
    resolved: 'bg-green-100 text-green-800',
    closed: 'bg-gray-200 text-gray-700',
};

const input =
    'mt-1 block min-h-11 w-full rounded-xl border border-gray-300 px-3';

export default function SupportIndex({
    tickets,
    categories,
    orders,
    limits,
}: Props) {
    const form = useForm<{
        category: string;
        subject: string;
        message: string;
        order_id: string;
        priority: string;
        attachments: File[];
    }>({
        category: 'orders',
        subject: '',
        message: '',
        order_id: '',
        priority: 'normal',
        attachments: [],
    });

    return (
        <>
            <Head title="Support tickets" />
            <AccountSidebarLayout breadcrumbLabel="Support tickets">
                <div className="space-y-6">
                    <h1 className="text-xl font-bold">Support tickets</h1>

                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post('/support-cases', {
                                forceFormData: true,
                                onSuccess: () => form.reset(),
                            });
                        }}
                        className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
                    >
                        <h2 className="text-base font-semibold">
                            Ask for help
                        </h2>
                        <label className="block text-sm font-medium">
                            What is it about?
                            <select
                                value={form.data.category}
                                onChange={(e) =>
                                    form.setData('category', e.target.value)
                                }
                                className={input}
                            >
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        {orders.length > 0 && (
                            <label className="block text-sm font-medium">
                                Which order? (optional)
                                <select
                                    value={form.data.order_id}
                                    onChange={(e) =>
                                        form.setData('order_id', e.target.value)
                                    }
                                    className={input}
                                >
                                    <option value="">Not about an order</option>
                                    {orders.map((o) => (
                                        <option key={o.id} value={o.id}>
                                            {o.number}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.order_id && (
                                    <span className="text-sm text-red-700">
                                        {form.errors.order_id}
                                    </span>
                                )}
                            </label>
                        )}
                        <label className="block text-sm font-medium">
                            Subject
                            <input
                                value={form.data.subject}
                                maxLength={255}
                                onChange={(e) =>
                                    form.setData('subject', e.target.value)
                                }
                                className={input}
                            />
                            {form.errors.subject && (
                                <span
                                    role="alert"
                                    className="text-sm text-red-700"
                                >
                                    {form.errors.subject}
                                </span>
                            )}
                        </label>
                        <label className="block text-sm font-medium">
                            Describe the problem
                            <textarea
                                value={form.data.message}
                                maxLength={3000}
                                rows={5}
                                onChange={(e) =>
                                    form.setData('message', e.target.value)
                                }
                                className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2"
                            />
                            {form.errors.message && (
                                <span
                                    role="alert"
                                    className="text-sm text-red-700"
                                >
                                    {form.errors.message}
                                </span>
                            )}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.priority === 'high'}
                                onChange={(e) =>
                                    form.setData(
                                        'priority',
                                        e.target.checked ? 'high' : 'normal',
                                    )
                                }
                                className="h-5 w-5"
                            />
                            This is urgent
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
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Sending…' : 'Submit ticket'}
                        </Button>
                    </form>

                    <section>
                        <h2 className="mb-2 text-base font-semibold">
                            Your tickets
                        </h2>
                        {tickets.data.length === 0 ? (
                            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
                                <LifeBuoy
                                    aria-hidden="true"
                                    className="mx-auto size-8 text-gray-400"
                                />
                                <p className="mt-2 font-semibold">
                                    No tickets yet
                                </p>
                                <p className="text-sm text-gray-600">
                                    When you ask for help, you can follow the
                                    answer here.
                                </p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
                                {tickets.data.map((ticket) => (
                                    <li key={ticket.id}>
                                        <Link
                                            href={`/support/${ticket.id}`}
                                            className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50"
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-semibold">
                                                    {ticket.subject}
                                                </span>
                                                <span className="block text-xs text-gray-500">
                                                    {ticket.reference} ·{' '}
                                                    {ticket.category}
                                                </span>
                                            </span>
                                            <span
                                                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone[ticket.status] ?? 'bg-gray-100'}`}
                                            >
                                                {ticket.statusLabel}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {(tickets.prev_page_url || tickets.next_page_url) && (
                            <nav className="mt-3 flex justify-between text-sm font-semibold">
                                {tickets.prev_page_url ? (
                                    <Link
                                        href={tickets.prev_page_url}
                                        className="text-brand underline"
                                    >
                                        Newer
                                    </Link>
                                ) : (
                                    <span />
                                )}
                                {tickets.next_page_url && (
                                    <Link
                                        href={tickets.next_page_url}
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
