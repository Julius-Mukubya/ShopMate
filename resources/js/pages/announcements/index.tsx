import { Head, Link } from '@inertiajs/react';
import { Megaphone } from 'lucide-react';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Card = {
    id: number;
    title: string;
    excerpt: string;
    body: string | null;
    linkUrl: string | null;
    linkLabel: string;
    startsAt: string | null;
    endsAt: string | null;
    viewed: boolean;
};

type Page = {
    data: Card[];
    prev_page_url: string | null;
    next_page_url: string | null;
};

const when = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleDateString('en-UG', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : '';

export default function Announcements({ items }: { items: Page }) {
    return (
        <>
            <Head title="Announcements" />
            <AccountSidebarLayout breadcrumbLabel="Announcements">
                <div className="space-y-4">
                    <h1 className="text-xl font-bold">Announcements</h1>
                    {items.data.length === 0 ? (
                        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
                            <Megaphone
                                aria-hidden="true"
                                className="mx-auto size-8 text-gray-400"
                            />
                            <p className="mt-2 font-semibold">
                                No announcements right now
                            </p>
                            <p className="text-sm text-gray-600">
                                News from Aire for you will stay here while it
                                applies.
                            </p>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {items.data.map((card) => (
                                <li
                                    key={card.id}
                                    className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <h2 className="text-base font-bold">
                                            {card.title}
                                        </h2>
                                        {!card.viewed && (
                                            <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">
                                                New
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 text-sm text-gray-700">
                                        {card.excerpt}
                                        {card.body === null ? '…' : ''}
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {when(card.startsAt)}
                                        {card.endsAt
                                            ? ` · until ${when(card.endsAt)}`
                                            : ''}
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-x-4 text-sm font-semibold">
                                        <Link
                                            href={`/announcements/${card.id}`}
                                            className="text-brand underline"
                                        >
                                            Read in full
                                        </Link>
                                        {card.linkUrl && (
                                            <a
                                                href={card.linkUrl}
                                                className="text-brand underline"
                                            >
                                                {card.linkLabel}
                                            </a>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                    {(items.prev_page_url || items.next_page_url) && (
                        <nav className="flex justify-between text-sm font-semibold">
                            {items.prev_page_url ? (
                                <Link
                                    href={items.prev_page_url}
                                    className="text-brand underline"
                                >
                                    Newer
                                </Link>
                            ) : (
                                <span />
                            )}
                            {items.next_page_url && (
                                <Link
                                    href={items.next_page_url}
                                    className="text-brand underline"
                                >
                                    Older
                                </Link>
                            )}
                        </nav>
                    )}
                </div>
            </AccountSidebarLayout>
        </>
    );
}
