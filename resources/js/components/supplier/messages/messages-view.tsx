import {
    ArrowLeft,
    MessageSquare,
    Package,
    Send,
    ShoppingBag,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    DemoNotice,
    EmptyPanel,
    fieldClass,
    Pill,
    previewToast,
    primaryButton,
    SearchField,
    SourceSwitch,
    useDataSource,
} from '@/components/supplier/kit';
import { productById, sampleConversations } from '@/data/supplier/business';
import type { SampleConversation } from '@/data/supplier/business';

const ago = (minutes: number) =>
    minutes < 60
        ? `${Math.max(minutes, 1)} min ago`
        : minutes < 1440
          ? `${Math.round(minutes / 60)} h ago`
          : `${Math.round(minutes / 1440)} d ago`;

export default function MessagesView({
    live,
    openOrder,
}: {
    /** The real inbox, shown as it always was. */
    live: ReactNode;
    openOrder: (number: string) => void;
}) {
    const [source, setSource] = useDataSource();
    const [selected, setSelected] = useState<string | null>(null);
    const [kind, setKind] = useState('all');
    const [search, setSearch] = useState('');
    const [read, setRead] = useState<Set<string>>(new Set());
    const [sent, setSent] = useState<Record<string, string[]>>({});
    const [draft, setDraft] = useState('');

    const list = sampleConversations.filter(
        (entry) =>
            (kind === 'all' || entry.kind === kind) &&
            (!search.trim() ||
                `${entry.name} ${entry.messages.map((message) => message.text).join(' ')}`
                    .toLowerCase()
                    .includes(search.trim().toLowerCase())),
    );
    const current = sampleConversations.find((entry) => entry.id === selected);
    const unreadOf = (entry: SampleConversation) =>
        read.has(entry.id) ? 0 : entry.unread;

    const open = (entry: SampleConversation) => {
        setSelected(entry.id);
        setRead((value) => new Set(value).add(entry.id));
    };

    return (
        <div className="space-y-4">
            <SourceSwitch
                value={source}
                onChange={setSource}
                liveLabel="My messages"
            />
            {source === 'live' ? (
                live
            ) : (
                <>
                    <DemoNotice>
                        These conversations are examples. Replies you type here
                        are not sent.
                    </DemoNotice>
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
                        <div
                            className={`min-w-0 space-y-3 ${current ? 'hidden lg:block' : ''}`}
                        >
                            <SearchField
                                value={search}
                                onChange={setSearch}
                                placeholder="Search messages"
                                className=""
                            />
                            <div className="flex gap-2 overflow-x-auto">
                                {['all', 'Customer', 'Broker', 'Platform'].map(
                                    (value) => (
                                        <button
                                            key={value}
                                            type="button"
                                            aria-pressed={kind === value}
                                            onClick={() => setKind(value)}
                                            className={`min-h-9 shrink-0 rounded-full border px-3 text-sm font-medium ${kind === value ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}
                                        >
                                            {value === 'all' ? 'All' : value}
                                        </button>
                                    ),
                                )}
                            </div>
                            {list.length === 0 ? (
                                <EmptyPanel
                                    icon={MessageSquare}
                                    title="No conversations"
                                />
                            ) : (
                                <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                                    {list.map((entry) => {
                                        const last =
                                            entry.messages[
                                                entry.messages.length - 1
                                            ];
                                        const unread = unreadOf(entry);

                                        return (
                                            <li key={entry.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => open(entry)}
                                                    className={`flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left hover:bg-page/60 ${selected === entry.id ? 'bg-brand-light/50' : ''}`}
                                                >
                                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand">
                                                        {entry.name.charAt(0)}
                                                    </span>
                                                    <span className="min-w-0 flex-1">
                                                        <span className="flex items-center justify-between gap-2">
                                                            <span
                                                                className={`truncate text-sm ${unread ? 'font-bold' : 'font-medium'}`}
                                                            >
                                                                {entry.name}
                                                            </span>
                                                            <span className="shrink-0 text-xs text-muted-ink">
                                                                {ago(
                                                                    last.minutesAgo,
                                                                )}
                                                            </span>
                                                        </span>
                                                        <span className="block truncate text-sm text-muted-ink">
                                                            {last.text}
                                                        </span>
                                                        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                                                            {entry.kind}
                                                            {entry.reference &&
                                                                ` · ${entry.reference.label}`}
                                                        </span>
                                                    </span>
                                                    {unread > 0 && (
                                                        <span className="mt-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                                                            {unread}
                                                        </span>
                                                    )}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        <div
                            className={`min-w-0 ${current ? '' : 'hidden lg:block'}`}
                        >
                            {!current ? (
                                <EmptyPanel
                                    icon={MessageSquare}
                                    title="Choose a conversation"
                                />
                            ) : (
                                <section className="flex min-h-[26rem] flex-col rounded-2xl border border-line bg-white">
                                    <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                                        <button
                                            type="button"
                                            onClick={() => setSelected(null)}
                                            aria-label="Back to conversations"
                                            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-page lg:hidden"
                                        >
                                            <ArrowLeft
                                                aria-hidden="true"
                                                className="h-5 w-5"
                                            />
                                        </button>
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold">
                                                {current.name}
                                            </p>
                                            <p className="text-xs text-muted-ink">
                                                {current.kind}
                                            </p>
                                        </div>
                                        {current.reference?.orderNumber && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openOrder(
                                                        current.reference!
                                                            .orderNumber!,
                                                    )
                                                }
                                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-brand-light"
                                            >
                                                <ShoppingBag
                                                    aria-hidden="true"
                                                    className="h-4 w-4"
                                                />
                                                {current.reference.orderNumber}
                                            </button>
                                        )}
                                        {current.reference?.productId && (
                                            <Pill tone="blue">
                                                <Package
                                                    aria-hidden="true"
                                                    className="mr-1 h-3 w-3"
                                                />
                                                {
                                                    productById[
                                                        current.reference
                                                            .productId
                                                    ].name
                                                }
                                            </Pill>
                                        )}
                                    </header>
                                    <ul className="flex-1 space-y-2 px-4 py-4">
                                        {current.messages.map(
                                            (message, index) => (
                                                <li
                                                    key={index}
                                                    className={`flex ${message.from === 'me' ? 'justify-end' : ''}`}
                                                >
                                                    <p
                                                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${message.from === 'me' ? 'bg-brand text-white' : 'bg-page'}`}
                                                    >
                                                        {message.text}
                                                        <span
                                                            className={`mt-0.5 block text-[11px] ${message.from === 'me' ? 'text-white/70' : 'text-slate-500'}`}
                                                        >
                                                            {ago(
                                                                message.minutesAgo,
                                                            )}
                                                        </span>
                                                    </p>
                                                </li>
                                            ),
                                        )}
                                        {(sent[current.id] ?? []).map(
                                            (text, index) => (
                                                <li
                                                    key={`s${index}`}
                                                    className="flex justify-end"
                                                >
                                                    <p className="max-w-[85%] rounded-2xl bg-brand px-3.5 py-2 text-sm text-white">
                                                        {text}
                                                        <span className="mt-0.5 block text-[11px] text-white/70">
                                                            Just now · not sent
                                                            (preview)
                                                        </span>
                                                    </p>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                    <form
                                        onSubmit={(event) => {
                                            event.preventDefault();

                                            if (!draft.trim()) {
                                                return;
                                            }

                                            setSent((value) => ({
                                                ...value,
                                                [current.id]: [
                                                    ...(value[current.id] ??
                                                        []),
                                                    draft.trim(),
                                                ],
                                            }));
                                            setDraft('');
                                            previewToast('Sending messages');
                                        }}
                                        className="flex gap-2 border-t border-line p-3"
                                    >
                                        <input
                                            value={draft}
                                            onChange={(event) =>
                                                setDraft(event.target.value)
                                            }
                                            aria-label="Your reply"
                                            placeholder="Write a reply"
                                            className={fieldClass}
                                        />
                                        <button
                                            className={primaryButton}
                                            aria-label="Send"
                                        >
                                            <Send
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />
                                        </button>
                                    </form>
                                </section>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
