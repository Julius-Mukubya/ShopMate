import { Head, Link, useForm } from '@inertiajs/react';
import { MessageSquare } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import SellerShell from '@/components/seller/seller-shell';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Props = {
    workspace?: 'customer' | 'seller' | 'broker';
    conversations: {
        id: number;
        with: string;
        subject: string | null;
        lastAt: string | null;
        preview: string | null;
        unread: boolean;
    }[];
    open: {
        id: number;
        subject: string | null;
        canSend: boolean;
        messages: {
            id: number;
            mine: boolean;
            by: string;
            body: string;
            at: string | null;
        }[];
    } | null;
};

const at = (iso: string | null) =>
    iso
        ? new Intl.DateTimeFormat('en-UG', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(iso))
        : '';

export default function Messages({
    conversations,
    open,
    workspace = 'customer',
}: Props) {
    const base =
        workspace === 'seller'
            ? '/seller/messages'
            : workspace === 'broker'
              ? '/broker/messages'
              : '/messages';
    const form = useForm({ body: '' });

    const content = (
        <>
            <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
                <nav
                    aria-label="Conversations"
                    className="rounded-2xl border border-gray-200 bg-white shadow-sm"
                >
                    {conversations.length === 0 ? (
                        <p className="flex items-center gap-2 p-4 text-sm text-gray-500">
                            <MessageSquare
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            No messages yet. Message a shop from its page.
                        </p>
                    ) : (
                        <ul className="divide-y divide-gray-100">
                            {conversations.map((conversation) => (
                                <li key={conversation.id}>
                                    <Link
                                        href={`${base}/${conversation.id}`}
                                        aria-current={
                                            open?.id === conversation.id
                                                ? 'page'
                                                : undefined
                                        }
                                        className={`block px-4 py-3 text-sm hover:bg-gray-50 ${open?.id === conversation.id ? 'bg-gray-50' : ''}`}
                                    >
                                        <span
                                            className={`block ${conversation.unread ? 'font-bold' : 'font-medium'}`}
                                        >
                                            {conversation.with}
                                            {conversation.unread && (
                                                <span className="sr-only">
                                                    {' '}
                                                    (unread)
                                                </span>
                                            )}
                                        </span>
                                        {conversation.preview && (
                                            <span
                                                className={`block truncate ${conversation.unread ? 'font-semibold text-gray-900' : 'text-gray-600'}`}
                                            >
                                                {conversation.preview}
                                            </span>
                                        )}
                                        <span className="block text-xs text-gray-500">
                                            {at(conversation.lastAt)}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </nav>

                <section className="flex min-h-80 flex-col rounded-2xl border border-gray-200 bg-white shadow-sm">
                    {open === null ? (
                        <p className="m-auto p-6 text-sm text-gray-500">
                            Choose a conversation.
                        </p>
                    ) : (
                        <>
                            <ol
                                className="flex-1 space-y-3 overflow-y-auto p-4"
                                aria-live="polite"
                            >
                                {open.messages.map((message) => (
                                    <li
                                        key={message.id}
                                        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${message.mine ? 'ml-auto bg-primary text-primary-foreground' : 'bg-gray-100'}`}
                                    >
                                        <p className="text-xs opacity-80">
                                            {message.mine ? 'You' : message.by}{' '}
                                            · {at(message.at)}
                                        </p>
                                        <p className="whitespace-pre-wrap">
                                            {message.body}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                            {open.canSend ? (
                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        form.post(`/messages/${open.id}`, {
                                            preserveScroll: true,
                                            onSuccess: () => form.reset(),
                                        });
                                    }}
                                    className="space-y-2 border-t border-gray-200 p-3"
                                >
                                    <textarea
                                        value={form.data.body}
                                        onChange={(event) =>
                                            form.setData(
                                                'body',
                                                event.target.value,
                                            )
                                        }
                                        rows={2}
                                        maxLength={5000}
                                        required
                                        aria-label="Your message"
                                        placeholder="Write a message"
                                        className="w-full rounded-md border border-input px-3 py-2 text-sm"
                                    />
                                    <InputError message={form.errors.body} />
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                    >
                                        Send
                                    </Button>
                                </form>
                            ) : (
                                <p className="border-t border-gray-200 p-3 text-sm text-gray-500">
                                    You can’t reply in this conversation.
                                </p>
                            )}
                        </>
                    )}
                </section>
            </div>
        </>
    );

    // A supplier reads messages inside the Supplier Centre; everyone else in their account.
    if (workspace === 'seller') {
        return (
            <SellerShell title="Messages" active="messages">
                {content}
            </SellerShell>
        );
    }

    if (workspace === 'broker') {
        return (
            <BrokerCentreLayout section="messages" title="Messages">
                <Head title="Messages · Aire" />
                {content}
            </BrokerCentreLayout>
        );
    }

    return (
        <>
            <Head title="Messages" />
            <AccountSidebarLayout breadcrumbLabel="Messages">
                {content}
            </AccountSidebarLayout>
        </>
    );
}
