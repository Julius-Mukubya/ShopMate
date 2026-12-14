import { Link, usePage } from '@inertiajs/react';
import { Megaphone } from 'lucide-react';

type Cards = {
    unread: number;
    cards: {
        id: number;
        title: string;
        excerpt: string;
        linkUrl: string | null;
        linkLabel: string;
    }[];
};

/**
 * Announcements for this person's role that they have not opened. They stay on the page until
 * opened (they are not toasts and do not disappear on their own). Opening one moves it to the
 * announcement centre.
 */
export default function AnnouncementCards() {
    const { announcements } = usePage<{ announcements?: Cards }>().props;

    if (!announcements || announcements.cards.length === 0) {
        return null;
    }

    return (
        <section
            aria-label="Announcements"
            className="mx-auto w-full max-w-[1400px] space-y-2 px-3 pt-3 sm:px-6"
        >
            {announcements.cards.map((card) => (
                <article
                    key={card.id}
                    className="flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand/5 p-3 sm:p-4"
                >
                    <Megaphone
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-brand"
                    />
                    <div className="min-w-0 flex-1">
                        <h2 className="text-sm font-bold">{card.title}</h2>
                        <p className="mt-0.5 text-sm text-gray-700">
                            {card.excerpt}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                            <Link
                                href={`/announcements/${card.id}`}
                                className="text-brand underline"
                            >
                                Read
                            </Link>
                            {card.linkUrl && (
                                <a
                                    href={card.linkUrl}
                                    className="text-brand underline"
                                >
                                    {card.linkLabel}
                                </a>
                            )}
                            {announcements.unread >
                                announcements.cards.length && (
                                <Link
                                    href="/announcements"
                                    className="text-gray-600 underline"
                                >
                                    All announcements ({announcements.unread}{' '}
                                    new)
                                </Link>
                            )}
                        </div>
                    </div>
                </article>
            ))}
        </section>
    );
}
