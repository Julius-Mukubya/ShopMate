import { router } from '@inertiajs/react';
import { useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    Block,
    CardLine,
    DataTable,
    day,
    Facts,
    fieldClass,
    Figure,
    Grid,
    LiveTag,
    NotYet,
    PageIntro,
    Pill,
    RecordHeader,
    Ref,
    SampleNotice,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import type { SectionId } from '@/components/admin-centre/nav';
import { ApproveSeller } from '@/components/admin/people';
import { nameOfUser } from '@/data/admin/base';
import { buyerRequests, disputes, nameOfAdmin } from '@/data/admin/commerce';
import {
    announcements,
    moderationCases,
    notificationTopics,
    reviews,
    templates,
    tickets,
} from '@/data/admin/platform';
import type { Ticket } from '@/data/admin/platform';

/* ---------------------------------------------------------- notifications */

const channels = ['In-app', 'Email', 'Push', 'SMS'] as const;
const channelReady: Record<(typeof channels)[number], boolean> = {
    'In-app': true,
    Email: false,
    Push: false,
    SMS: false,
};

export function Notifications() {
    const [tab, setTab] = useState<'templates' | 'topics' | 'channels'>(
        'templates',
    );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Notifications"
                description="Which messages people get, through which channel, and the wording."
                tag="sample"
            />
            <SampleNotice>
                Email, push and SMS are not connected, so only in-app messages
                could be sent today. Nothing here sends a message.
            </SampleNotice>
            <Tabs
                label="Notifications"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'templates',
                        label: 'Templates',
                        count: templates.length,
                    },
                    { id: 'topics', label: 'Topics and channels' },
                    { id: 'channels', label: 'Delivery providers' },
                ]}
            />
            {tab === 'templates' && (
                <DataTable
                    rows={templates}
                    rowKey={(row) => row.id}
                    search={(row) => `${row.name} ${row.topic} ${row.preview}`}
                    searchLabel="Template, topic or wording"
                    filters={[
                        {
                            id: 'channel',
                            label: 'Channel',
                            options: channels.map((value) => ({
                                value,
                                label: value,
                            })),
                            test: (row, value) => row.channel === value,
                        },
                        {
                            id: 'topic',
                            label: 'Topic',
                            options: notificationTopics.map((value) => ({
                                value,
                                label: value,
                            })),
                            test: (row, value) => row.topic === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'name',
                            header: 'Template',
                            cell: (row) => (
                                <span className="font-medium">{row.name}</span>
                            ),
                            sort: (row) => row.name,
                        },
                        {
                            id: 'topic',
                            header: 'Topic',
                            cell: (row) => row.topic,
                            wide: true,
                        },
                        {
                            id: 'channel',
                            header: 'Channel',
                            cell: (row) => (
                                <Pill tone="grey">{row.channel}</Pill>
                            ),
                        },
                        {
                            id: 'audience',
                            header: 'Sent to',
                            cell: (row) => row.audience,
                            wide: true,
                        },
                        {
                            id: 'preview',
                            header: 'Wording',
                            cell: (row) => (
                                <span className="line-clamp-2 text-muted-ink">
                                    {row.preview}
                                </span>
                            ),
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => (
                                <Status
                                    value={row.enabled ? 'enabled' : 'disabled'}
                                    label={row.enabled ? 'On' : 'Off'}
                                />
                            ),
                        },
                        {
                            id: 'edit',
                            header: '',
                            cell: (row) => <TemplateEditor template={row} />,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.name}
                            meta={`${row.channel} · ${row.audience} · ${row.preview}`}
                            badges={
                                <Status
                                    value={row.enabled ? 'enabled' : 'disabled'}
                                    label={row.enabled ? 'On' : 'Off'}
                                />
                            }
                        />
                    )}
                />
            )}
            {tab === 'topics' && (
                <Block title="Which channel each topic uses">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] text-sm">
                            <thead>
                                <tr className="border-b border-line text-left text-xs text-muted-ink">
                                    <th className="py-2 font-medium">Topic</th>
                                    {channels.map((channel) => (
                                        <th
                                            key={channel}
                                            className="py-2 text-center font-medium"
                                        >
                                            {channel}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {notificationTopics.map((topic) => (
                                    <tr key={topic}>
                                        <td className="py-2 font-medium">
                                            {topic}
                                        </td>
                                        {channels.map((channel) => (
                                            <td
                                                key={channel}
                                                className="py-2 text-center"
                                            >
                                                <input
                                                    type="checkbox"
                                                    aria-label={`${topic} by ${channel}`}
                                                    defaultChecked={templates.some(
                                                        (row) =>
                                                            row.topic ===
                                                                topic &&
                                                            row.channel ===
                                                                channel,
                                                    )}
                                                    disabled={
                                                        !channelReady[channel]
                                                    }
                                                    className="h-4 w-4 accent-brand"
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-3 text-xs text-muted-ink">
                        Security alerts cannot be turned off by users.
                    </p>
                </Block>
            )}
            {tab === 'channels' && (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {channels.map((channel) => (
                        <Block key={channel} title={channel}>
                            <Status
                                value={
                                    channelReady[channel]
                                        ? 'healthy'
                                        : 'unconfigured'
                                }
                                label={
                                    channelReady[channel]
                                        ? 'Working'
                                        : 'Not connected'
                                }
                            />
                            <p className="mt-2 text-sm text-muted-ink">
                                {channelReady[channel]
                                    ? 'Shown inside ShopMate.'
                                    : 'Needs a provider and approval before it is set up.'}
                            </p>
                        </Block>
                    ))}
                </div>
            )}
        </div>
    );
}

function TemplateEditor({
    template,
}: {
    template: (typeof templates)[number];
}) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState(template.preview);
    const filled = template.variables.reduce(
        (result, name) =>
            result.replaceAll(
                `{${name}}`,
                {
                    name: 'Grace',
                    order: 'ORD-100412',
                    shop: 'Nile Tech Supplies',
                    amount: 'UGX 240,000',
                    items: '1 × Tecno Spark 20',
                    code: '4821',
                    broker: 'Kampala Deals Hub',
                    product: 'Kitenge dress',
                    count: '3',
                    destination: 'MTN ••• 4410',
                    case: 'DSP-900003',
                    device: 'Chrome on Android',
                    result: 'approved',
                }[name] ?? name,
            ),
        text,
    );

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="text-sm font-semibold text-brand hover:underline"
            >
                Edit
            </button>
        );
    }

    return (
        <div className="w-72 space-y-2 rounded-xl border border-line bg-page p-3 text-sm">
            <textarea
                aria-label={`Wording of ${template.name}`}
                rows={3}
                className={fieldClass}
                value={text}
                onChange={(event) => setText(event.target.value)}
            />
            <p className="text-xs text-muted-ink">
                Variables:{' '}
                {template.variables.map((name) => `{${name}}`).join(', ')}
            </p>
            <p className="rounded-lg bg-white p-2 text-xs">
                <span className="font-semibold">Preview: </span>
                {filled}
            </p>
            <div className="flex gap-2">
                <ActionButton
                    label="Save"
                    variant="primary"
                    needsReason={false}
                />
                <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-sm text-muted-ink hover:underline"
                >
                    Close
                </button>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------- announcements */

export function Announcements() {
    return (
        <div className="space-y-5">
            <PageIntro
                title="Announcements"
                description="Messages shown to groups of users, with start and end dates."
                tag="sample"
                actions={
                    <ActionButton
                        label="New announcement"
                        variant="primary"
                        needsReason={false}
                    />
                }
            />
            <SampleNotice />
            <DataTable
                rows={announcements}
                rowKey={(row) => row.id}
                search={(row) => `${row.title} ${row.body}`}
                searchLabel="Title or text"
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'draft',
                            'scheduled',
                            'published',
                            'expired',
                        ].map((value) => ({ value, label: value })),
                        test: (row, value) => row.status === value,
                    },
                ]}
                columns={[
                    {
                        id: 'title',
                        header: 'Announcement',
                        cell: (row) => (
                            <span>
                                <span className="block font-medium">
                                    {row.title}
                                </span>
                                <span className="text-xs text-muted-ink">
                                    {row.body}
                                </span>
                            </span>
                        ),
                    },
                    {
                        id: 'audience',
                        header: 'Shown to',
                        cell: (row) => row.audience,
                    },
                    {
                        id: 'publish',
                        header: 'From',
                        cell: (row) => day(row.publish),
                        sort: (row) => row.publish,
                        wide: true,
                    },
                    {
                        id: 'expires',
                        header: 'Until',
                        cell: (row) => day(row.expires),
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => <Status value={row.status} />,
                    },
                    {
                        id: 'act',
                        header: '',
                        cell: (row) =>
                            row.status === 'draft' ? (
                                <ActionButton
                                    label="Publish"
                                    needsReason={false}
                                />
                            ) : row.status === 'published' ? (
                                <ActionButton label="Withdraw" />
                            ) : null,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={row.title}
                        meta={`${row.audience} · ${day(row.publish)} – ${day(row.expires)}`}
                        badges={<Status value={row.status} />}
                    />
                )}
            />
        </div>
    );
}

/* ---------------------------------------------------------------- support */

export function Support({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'live' | 'desk'>(record ? 'desk' : 'live');
    const ticket = record
        ? tickets.find((row) => row.id === record)
        : undefined;

    if (ticket) {
        return <TicketDetail ticket={ticket} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Support tickets"
                description="Questions and problems from customers, suppliers and brokers."
                tag="mixed"
            />
            <Tabs
                label="Support"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'live',
                        label: 'Real cases',
                        count: live.dbSupportCases.length,
                    },
                    { id: 'desk', label: 'Ticket desk (sample)' },
                ]}
            />
            {tab === 'live' ? (
                <LiveCases cases={live.dbSupportCases} />
            ) : (
                <TicketDesk onOpen={(id) => go('support', id)} />
            )}
        </div>
    );
}

function LiveCases({
    cases,
}: {
    cases: ModuleProps['live']['dbSupportCases'];
}) {
    if (cases.length === 0) {
        return (
            <NotYet>
                No support cases. Questions from shoppers and sellers show up
                here.
            </NotYet>
        );
    }

    return (
        <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                <LiveTag /> Status changes are saved straight away.
            </p>
            <ul className="space-y-3">
                {cases.map((item) => (
                    <li
                        key={item.id}
                        className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-start"
                    >
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 font-semibold">
                                {item.subject}
                                {item.priority === 'High' && (
                                    <Pill tone="red">High priority</Pill>
                                )}
                            </p>
                            <p className="mt-0.5 text-sm text-muted-ink">
                                {item.customer} · {item.age}
                                {item.orderId && ` · Order ${item.orderId}`}
                            </p>
                            {item.message && (
                                <details className="mt-3 rounded-lg border border-line bg-page/60 p-3 text-sm">
                                    <summary className="cursor-pointer font-medium">
                                        View request details · #{item.id}
                                    </summary>
                                    {item.customerEmail && (
                                        <a
                                            href={`mailto:${item.customerEmail}`}
                                            className="mt-3 block font-medium break-all text-brand hover:underline"
                                        >
                                            {item.customerEmail}
                                        </a>
                                    )}
                                    <p className="mt-3 break-words whitespace-pre-wrap text-ink">
                                        {item.message}
                                    </p>
                                </details>
                            )}
                            {item.userId !== undefined && (
                                <div className="mt-3">
                                    <ApproveSeller
                                        userId={item.userId}
                                        name={item.customer}
                                        canSell={item.userCanSell ?? false}
                                        requestedShop={
                                            item.requestedShop ?? null
                                        }
                                        requestedLocation={
                                            item.requestedLocation ?? null
                                        }
                                        caseId={item.id}
                                    />
                                </div>
                            )}
                        </div>
                        <select
                            aria-label={`Status of ${item.subject}`}
                            value={item.status.toLowerCase()}
                            onChange={(event) =>
                                router.patch(
                                    `/admin/support-cases/${item.id}`,
                                    { status: event.target.value },
                                    { preserveScroll: true },
                                )
                            }
                            className={`${fieldClass} sm:max-w-44`}
                        >
                            <option value="open">Open</option>
                            <option value="investigating">Investigating</option>
                            <option value="resolved">Resolved</option>
                        </select>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function TicketDesk({ onOpen }: { onOpen: (id: string) => void }) {
    const by = (status: Ticket['status']) =>
        tickets.filter((row) => row.status === status).length;

    return (
        <div className="space-y-4">
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <Figure
                    label="New"
                    value={by('new')}
                    tone={by('new') ? 'warn' : 'default'}
                />
                <Figure label="Open" value={by('open')} />
                <Figure label="Assigned" value={by('assigned')} />
                <Figure
                    label="Escalated"
                    value={by('escalated')}
                    tone={by('escalated') ? 'bad' : 'default'}
                />
                <Figure label="Resolved" value={by('resolved')} tone="good" />
                <Figure
                    label="Past response time"
                    value={tickets.filter((row) => row.overdue).length}
                    tone="bad"
                />
            </Grid>
            <DataTable
                rows={tickets}
                rowKey={(row) => row.id}
                onOpen={(row) => onOpen(row.id)}
                search={(row) =>
                    `${row.id} ${row.subject} ${nameOfUser(row.userId)}`
                }
                searchLabel="Ticket, subject or person"
                exportName="tickets-sample"
                bulk={[{ label: 'Assign to me' }, { label: 'Mark resolved' }]}
                filters={[
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'new',
                            'open',
                            'assigned',
                            'escalated',
                            'resolved',
                        ].map((value) => ({ value, label: value })),
                        test: (row, value) => row.status === value,
                    },
                    {
                        id: 'participant',
                        label: 'From',
                        options: ['Customer', 'Supplier', 'Broker'].map(
                            (value) => ({ value, label: value }),
                        ),
                        test: (row, value) => row.participant === value,
                    },
                    {
                        id: 'category',
                        label: 'Category',
                        options: [
                            'Orders',
                            'Payments',
                            'Account',
                            'Delivery',
                            'Selling',
                            'Payouts',
                        ].map((value) => ({ value, label: value })),
                        test: (row, value) => row.category === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Ticket',
                        cell: (row) => (
                            <span className="font-medium">{row.id}</span>
                        ),
                        csv: (row) => row.id,
                    },
                    {
                        id: 'subject',
                        header: 'Subject',
                        cell: (row) => row.subject,
                        csv: (row) => row.subject,
                    },
                    {
                        id: 'who',
                        header: 'From',
                        cell: (row) =>
                            `${nameOfUser(row.userId)} (${row.participant})`,
                        csv: (row) => nameOfUser(row.userId),
                        wide: true,
                    },
                    {
                        id: 'category',
                        header: 'Category',
                        cell: (row) => row.category,
                        wide: true,
                    },
                    {
                        id: 'priority',
                        header: 'Priority',
                        cell: (row) => (
                            <Pill
                                tone={
                                    row.priority === 'urgent' ||
                                    row.priority === 'high'
                                        ? 'red'
                                        : 'grey'
                                }
                            >
                                {row.priority}
                            </Pill>
                        ),
                        sort: (row) =>
                            ['low', 'normal', 'high', 'urgent'].indexOf(
                                row.priority,
                            ),
                    },
                    {
                        id: 'assignee',
                        header: 'Assigned',
                        cell: (row) => nameOfAdmin(row.assignee),
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => (
                            <span className="flex gap-1">
                                <Status value={row.status} />
                                {row.overdue && <Pill tone="red">Late</Pill>}
                            </span>
                        ),
                        csv: (row) => row.status,
                    },
                    {
                        id: 'opened',
                        header: 'Opened',
                        cell: (row) => day(row.opened),
                        sort: (row) => row.opened,
                        csv: (row) => row.opened,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={row.subject}
                        meta={`${row.id} · ${nameOfUser(row.userId)} · ${day(row.opened)}`}
                        badges={
                            <>
                                <Status value={row.status} />
                                {row.overdue && <Pill tone="red">Late</Pill>}
                            </>
                        }
                    />
                )}
                initialSort={{ id: 'opened', dir: 'desc' }}
            />
        </div>
    );
}

function TicketDetail({ ticket }: { ticket: Ticket }) {
    const { go } = useCentre();

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('support')}
                backLabel="Support"
                title={ticket.subject}
                reference={ticket.id}
                subtitle={`${nameOfUser(ticket.userId)} · ${ticket.participant} · opened ${when(ticket.opened)}`}
                statuses={
                    <>
                        <Status value={ticket.status} />
                        <Pill
                            tone={
                                ticket.priority === 'urgent' ||
                                ticket.priority === 'high'
                                    ? 'red'
                                    : 'grey'
                            }
                        >
                            {ticket.priority} priority
                        </Pill>
                        {ticket.overdue && (
                            <Pill tone="red">Past response time</Pill>
                        )}
                    </>
                }
                actions={
                    ticket.status !== 'resolved' ? (
                        <>
                            <ActionButton
                                label="Reply"
                                needsReason={false}
                                description="The reply is shown to the person who opened the ticket."
                            />
                            <ActionButton label="Assign" needsReason={false} />
                            <ActionButton label="Escalate" />
                            <ActionButton
                                label="Mark resolved"
                                variant="primary"
                                needsReason={false}
                            />
                        </>
                    ) : (
                        <ActionButton label="Reopen" />
                    )
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Conversation (seen by the user)">
                    <Timeline events={ticket.conversation} />
                </Block>
                <Block title="Internal notes (admins only)">
                    {ticket.internal.length ? (
                        <Timeline events={ticket.internal} />
                    ) : (
                        <p className="text-sm text-muted-ink">No notes.</p>
                    )}
                </Block>
                <Block title="Details">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Person',
                                <Ref key="u" to="users" id={ticket.userId}>
                                    {nameOfUser(ticket.userId)}
                                </Ref>,
                            ],
                            ['Category', ticket.category],
                            ['Assigned', nameOfAdmin(ticket.assignee)],
                            [
                                'Order',
                                ticket.orderId ? (
                                    <Ref
                                        key="o"
                                        to="orders"
                                        id={ticket.orderId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                        ]}
                    />
                </Block>
            </div>
        </div>
    );
}

/* --------------------------------------------------------------- reported */

type ReportRow = {
    id: string;
    kind: string;
    title: string;
    reason: string;
    status: string;
    at: string;
    section: SectionId;
    record: string;
};

export function Reported() {
    const { go } = useCentre();
    const rows: ReportRow[] = [
        ...moderationCases.map((row) => ({
            id: row.id,
            kind: row.kind,
            title: row.target.label,
            reason: row.reason,
            status: row.status,
            at: row.opened,
            section: 'moderation' as const,
            record: row.id,
        })),
        ...reviews
            .filter((row) => row.reported)
            .map((row) => ({
                id: row.id,
                kind: 'Review',
                title: row.text,
                reason: 'Reported by the seller',
                status: row.status,
                at: row.at,
                section: 'reviews' as const,
                record: row.id,
            })),
        ...buyerRequests
            .filter((row) => row.status === 'reported')
            .map((row) => ({
                id: row.id,
                kind: 'Buyer request',
                title: row.title,
                reason: row.reportReason ?? 'Reported',
                status: 'new',
                at: row.created,
                section: 'requests' as const,
                record: row.id,
            })),
        ...disputes
            .filter((row) => row.status === 'escalated')
            .map((row) => ({
                id: row.id,
                kind: 'Escalated dispute',
                title: row.category,
                reason: row.description,
                status: row.status,
                at: row.opened,
                section: 'disputes' as const,
                record: row.id,
            })),
    ];

    return (
        <div className="space-y-5">
            <PageIntro
                title="Reported issues"
                description="Everything users have reported, from every module, in one list."
                tag="sample"
            />
            <SampleNotice />
            <DataTable
                rows={rows}
                rowKey={(row) => row.id}
                onOpen={(row) => go(row.section, row.record)}
                search={(row) => `${row.id} ${row.title} ${row.reason}`}
                searchLabel="Reference, item or reason"
                exportName="reported-issues-sample"
                filters={[
                    {
                        id: 'kind',
                        label: 'Type',
                        options: [...new Set(rows.map((row) => row.kind))].map(
                            (value) => ({ value, label: value }),
                        ),
                        test: (row, value) => row.kind === value,
                    },
                ]}
                columns={[
                    {
                        id: 'id',
                        header: 'Reference',
                        cell: (row) => <Ref to={row.section} id={row.record} />,
                        csv: (row) => row.id,
                    },
                    {
                        id: 'kind',
                        header: 'Type',
                        cell: (row) => row.kind,
                        csv: (row) => row.kind,
                    },
                    {
                        id: 'title',
                        header: 'Item',
                        cell: (row) => (
                            <span className="line-clamp-1">{row.title}</span>
                        ),
                        csv: (row) => row.title,
                    },
                    {
                        id: 'reason',
                        header: 'Reason',
                        cell: (row) => (
                            <span className="line-clamp-1">{row.reason}</span>
                        ),
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => <Status value={row.status} />,
                        csv: (row) => row.status,
                    },
                    {
                        id: 'at',
                        header: 'Reported',
                        cell: (row) => day(row.at),
                        sort: (row) => row.at,
                        csv: (row) => row.at,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={row.title}
                        meta={`${row.id} · ${row.kind} · ${row.reason}`}
                        badges={<Status value={row.status} />}
                    />
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
            />
        </div>
    );
}
