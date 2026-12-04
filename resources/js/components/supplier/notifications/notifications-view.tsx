import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import {
    DemoNotice,
    EmptyPanel,
    outlineButton,
    Pill,
} from '@/components/supplier/kit';
import { sampleNotifications } from '@/data/supplier/business';
import type { SampleNotification } from '@/data/supplier/business';

const groups = [
    'all',
    'Orders',
    'Payments',
    'Delivery',
    'Stock',
    'Brokers',
    'Messages',
    'Settlements',
    'Platform',
] as const;

const ago = (minutes: number) =>
    minutes < 60
        ? `${Math.max(minutes, 1)} min ago`
        : minutes < 1440
          ? `${Math.round(minutes / 60)} hours ago`
          : minutes < 2880
            ? 'Yesterday'
            : `${Math.round(minutes / 1440)} days ago`;

export default function NotificationsView({
    go,
}: {
    go: (target: string) => void;
}) {
    const [group, setGroup] = useState<(typeof groups)[number]>('all');
    const [read, setRead] = useState<Set<string>>(
        new Set(
            sampleNotifications
                .filter((entry) => entry.read)
                .map((entry) => entry.id),
        ),
    );
    const list = sampleNotifications.filter(
        (entry) => group === 'all' || entry.group === group,
    );
    const unread = sampleNotifications.filter(
        (entry) => !read.has(entry.id),
    ).length;

    const open = (entry: SampleNotification) => {
        setRead((value) => new Set(value).add(entry.id));
        go(entry.to);
    };

    return (
        <div className="space-y-4">
            <DemoNotice>
                Notifications are examples. Real alerts will appear here once
                they are switched on.
            </DemoNotice>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="-mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0">
                    {groups.map((value) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={group === value}
                            onClick={() => setGroup(value)}
                            className={`min-h-9 shrink-0 rounded-full border px-3 text-sm font-medium ${group === value ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}
                        >
                            {value === 'all' ? 'All' : value}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    disabled={unread === 0}
                    onClick={() =>
                        setRead(
                            new Set(
                                sampleNotifications.map((entry) => entry.id),
                            ),
                        )
                    }
                    className={`${outlineButton} disabled:opacity-50`}
                >
                    <CheckCheck aria-hidden="true" className="h-4 w-4" />
                    Mark all as read ({unread})
                </button>
            </div>
            {list.length === 0 ? (
                <EmptyPanel icon={Bell} title="No notifications here" />
            ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                    {list.map((entry) => (
                        <li key={entry.id}>
                            <button
                                type="button"
                                onClick={() => open(entry)}
                                className="flex min-h-16 w-full items-start gap-3 px-4 py-3 text-left hover:bg-page/60"
                            >
                                <span
                                    className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${read.has(entry.id) ? 'bg-transparent' : 'bg-brand'}`}
                                />
                                <span className="min-w-0 flex-1">
                                    <span
                                        className={`block text-sm ${read.has(entry.id) ? '' : 'font-semibold'}`}
                                    >
                                        {entry.text}
                                    </span>
                                    <span className="mt-0.5 block text-xs text-muted-ink">
                                        {ago(entry.minutesAgo)}
                                    </span>
                                </span>
                                <Pill tone="grey">{entry.group}</Pill>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
