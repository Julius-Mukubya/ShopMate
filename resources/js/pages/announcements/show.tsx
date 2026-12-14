import { Head, Link } from '@inertiajs/react';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Announcement = {
    id: number;
    title: string;
    body: string;
    linkUrl: string | null;
    linkLabel: string;
    startsAt: string | null;
    endsAt: string | null;
};

export default function AnnouncementShow({
    announcement,
}: {
    announcement: Announcement;
}) {
    return (
        <>
            <Head title={announcement.title} />
            <AccountSidebarLayout breadcrumbLabel="Announcements">
                <article className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <Link
                        href="/announcements"
                        className="text-sm font-semibold text-brand underline"
                    >
                        ← All announcements
                    </Link>
                    <h1 className="text-xl font-bold">{announcement.title}</h1>
                    <p className="text-xs text-gray-500">
                        {announcement.startsAt &&
                            new Date(announcement.startsAt).toLocaleString(
                                'en-UG',
                            )}
                        {announcement.endsAt &&
                            ` · until ${new Date(announcement.endsAt).toLocaleString('en-UG')}`}
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-line text-gray-800">
                        {announcement.body}
                    </p>
                    {announcement.linkUrl && (
                        <a
                            href={announcement.linkUrl}
                            className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                        >
                            {announcement.linkLabel}
                        </a>
                    )}
                </article>
            </AccountSidebarLayout>
        </>
    );
}
