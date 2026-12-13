import { Link } from '@inertiajs/react';
import { AlertTriangle, MessageSquare } from 'lucide-react';
import { useCentre } from '@/components/supplier/centre-api';
import {
    dateTime,
    EmptyPanel,
    Panel,
    primaryButton,
} from '@/components/supplier/kit';

type Data = {
    items: {
        id: number;
        subject: string | null;
        with: string;
        preview: string;
        fromMe: boolean;
        at: string | null;
    }[];
};

/** Conversations with customers and brokers. They open on the Messages page, where you can reply. */
export default function MessagesView() {
    const { data, error } = useCentre<Data>('/seller/centre/conversations');

    if (error) {
        return (
            <EmptyPanel
                icon={AlertTriangle}
                title="Messages could not be loaded"
            >
                {error}
            </EmptyPanel>
        );
    }

    if (data === null) {
        return <p className="p-4 text-sm text-muted-ink">Loading messages…</p>;
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-end">
                <Link href="/seller/messages" className={primaryButton}>
                    Open all messages
                </Link>
            </div>
            {data.items.length === 0 ? (
                <EmptyPanel icon={MessageSquare} title="No messages yet">
                    When a customer or broker writes to your shop, the
                    conversation appears here.
                </EmptyPanel>
            ) : (
                <Panel flush>
                    <ul className="divide-y divide-line">
                        {data.items.map((item) => (
                            <li key={item.id}>
                                <Link
                                    href={`/seller/messages/${item.id}`}
                                    className="block px-3 py-3 hover:bg-page sm:px-5"
                                >
                                    <div className="flex items-baseline justify-between gap-3">
                                        <p className="truncate font-semibold">
                                            {item.with || 'Conversation'}
                                        </p>
                                        {item.at && (
                                            <span className="shrink-0 text-xs text-muted-ink">
                                                {dateTime.format(
                                                    new Date(item.at),
                                                )}
                                            </span>
                                        )}
                                    </div>
                                    {item.subject && (
                                        <p className="text-xs text-muted-ink">
                                            {item.subject}
                                        </p>
                                    )}
                                    <p className="truncate text-sm text-muted-ink">
                                        {item.fromMe ? 'You: ' : ''}
                                        {item.preview}
                                    </p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}
        </div>
    );
}
