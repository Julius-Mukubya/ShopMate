import { Form, Link, usePage } from '@inertiajs/react';
import { Check, ExternalLink, Minus, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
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
    Initials,
    LiveTag,
    NotYet,
    PageIntro,
    Pill,
    preview,
    primary,
    RecordHeader,
    Ref,
    SampleNotice,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
    words,
} from '@/components/admin-centre/kit';
import type { SectionId } from '@/components/admin-centre/nav';
import { PlatformSettings } from '@/components/admin/live';
import InputError from '@/components/input-error';
import { adminById, sampleAdmins } from '@/data/admin/commerce';
import type { AdminRoleId, SampleAdmin } from '@/data/admin/commerce';
import {
    auditLog,
    failedJobs,
    featureFlags,
    feePolicies,
    hasPermission,
    incidents,
    legalDocuments,
    permissionActions,
    permissionModules,
    roleChanges,
    roleDescriptions,
    roleNames,
    sensitiveActions,
    services,
} from '@/data/admin/platform';
import type { Auth } from '@/types/auth';

const roleIds = Object.keys(roleNames) as AdminRoleId[];
const staffRoles = ['superadmin', 'operations', 'support', 'finance'];

/* ---------------------------------------------------------------- admins */

export function Admins({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'live' | 'team'>(record ? 'team' : 'live');
    const admin = record ? adminById(record) : undefined;

    if (admin) {
        return <AdminDetail admin={admin} />;
    }

    const realStaff = live.registeredUsers.filter((row) =>
        staffRoles.includes(row.roleKey),
    );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Administrators"
                description="Who can work in the admin centre, and with which role."
                tag="mixed"
                actions={
                    <ActionButton
                        label="Invite administrator"
                        variant="primary"
                        needsReason={false}
                        description="Real staff roles are given with php artisan shopmate:assign-role until invitations are built."
                    />
                }
            />
            <Tabs
                label="Administrators"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'live',
                        label: 'Real staff accounts',
                        count: realStaff.length,
                    },
                    {
                        id: 'team',
                        label: 'Admin team (sample)',
                        count: sampleAdmins.length,
                    },
                ]}
            />
            {tab === 'live' ? (
                <div className="space-y-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                        <LiveTag /> Accounts with a staff role among the newest
                        registered users. Change roles from Users.
                    </p>
                    {realStaff.length === 0 ? (
                        <NotYet>
                            No staff accounts in the latest sign-ups.
                        </NotYet>
                    ) : (
                        <DataTable
                            rows={realStaff}
                            rowKey={(row) => row.id}
                            columns={[
                                {
                                    id: 'name',
                                    header: 'Name',
                                    cell: (row) => (
                                        <span className="flex items-center gap-2.5">
                                            <Initials
                                                name={row.name}
                                                size="sm"
                                            />
                                            <span className="font-medium">
                                                {row.name}
                                            </span>
                                        </span>
                                    ),
                                },
                                {
                                    id: 'email',
                                    header: 'Email',
                                    cell: (row) => row.email ?? '—',
                                },
                                {
                                    id: 'role',
                                    header: 'Role',
                                    cell: (row) => (
                                        <Pill tone="blue">{row.role}</Pill>
                                    ),
                                },
                                {
                                    id: 'joined',
                                    header: 'Joined',
                                    cell: (row) => row.joinedAt ?? '—',
                                },
                            ]}
                            mobile={(row) => (
                                <CardLine
                                    media={<Initials name={row.name} />}
                                    title={row.name}
                                    meta={row.email ?? ''}
                                    badges={<Pill tone="blue">{row.role}</Pill>}
                                />
                            )}
                        />
                    )}
                </div>
            ) : (
                <>
                    <SampleNotice>
                        These roles are a proposal. Today there are four staff
                        roles: superadmin, operations, support and finance.
                    </SampleNotice>
                    <DataTable
                        rows={sampleAdmins}
                        rowKey={(row) => row.id}
                        onOpen={(row) => go('admins', row.id)}
                        search={(row) => `${row.name} ${row.email} ${row.id}`}
                        searchLabel="Name, email or ADM-…"
                        filters={[
                            {
                                id: 'role',
                                label: 'Role',
                                options: roleIds.map((value) => ({
                                    value,
                                    label: roleNames[value],
                                })),
                                test: (row, value) => row.role === value,
                            },
                            {
                                id: 'status',
                                label: 'Status',
                                options: ['active', 'invited', 'disabled'].map(
                                    (value) => ({ value, label: value }),
                                ),
                                test: (row, value) => row.status === value,
                            },
                        ]}
                        columns={[
                            {
                                id: 'name',
                                header: 'Administrator',
                                cell: (row) => (
                                    <span className="flex items-center gap-2.5">
                                        <Initials name={row.name} size="sm" />
                                        <span>
                                            <span className="block font-medium">
                                                {row.name}
                                            </span>
                                            <span className="text-xs text-muted-ink">
                                                {row.email}
                                            </span>
                                        </span>
                                    </span>
                                ),
                                sort: (row) => row.name,
                            },
                            {
                                id: 'role',
                                header: 'Role',
                                cell: (row) => (
                                    <span className="flex flex-wrap gap-1">
                                        <Pill tone="blue">
                                            {roleNames[row.role]}
                                        </Pill>
                                        {row.primary && (
                                            <Pill tone="amber">Primary</Pill>
                                        )}
                                    </span>
                                ),
                            },
                            {
                                id: '2fa',
                                header: 'Two-step sign-in',
                                cell: (row) =>
                                    row.twoFactor ? (
                                        <Status value="enabled" label="On" />
                                    ) : (
                                        <Status value="failed" label="Off" />
                                    ),
                                wide: true,
                            },
                            {
                                id: 'active',
                                header: 'Last active',
                                cell: (row) => when(row.lastActive),
                                sort: (row) => row.lastActive,
                            },
                            {
                                id: 'status',
                                header: 'Status',
                                cell: (row) => <Status value={row.status} />,
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                media={<Initials name={row.name} />}
                                title={row.name}
                                meta={`${roleNames[row.role]} · ${when(row.lastActive)}`}
                                badges={<Status value={row.status} />}
                            />
                        )}
                    />
                </>
            )}
        </div>
    );
}

function AdminDetail({ admin }: { admin: SampleAdmin }) {
    const { go } = useCentre();
    const actions = auditLog.filter((row) => row.actor === admin.name);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('admins')}
                backLabel="Administrators"
                title={admin.name}
                reference={admin.id}
                subtitle={`${roleNames[admin.role]} · added ${day(admin.added)}`}
                media={<Initials name={admin.name} size="lg" />}
                statuses={
                    <>
                        <Status value={admin.status} />
                        {admin.primary && (
                            <Pill tone="amber">
                                Primary super administrator
                            </Pill>
                        )}
                    </>
                }
                actions={
                    admin.primary ? undefined : (
                        <>
                            <ActionButton
                                label="Change role"
                                description="Role changes are logged and the administrator is told."
                            />
                            <ActionButton label="Force sign-out" />
                            {admin.status === 'disabled' ? (
                                <ActionButton
                                    label="Enable"
                                    variant="primary"
                                />
                            ) : (
                                <ActionButton
                                    label="Disable"
                                    variant="danger"
                                    danger
                                />
                            )}
                        </>
                    )
                }
            />
            {admin.primary && (
                <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <ShieldAlert aria-hidden="true" className="h-4 w-4" /> The
                    primary super administrator cannot be disabled or demoted
                    from here.
                </p>
            )}
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Account">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            ['Email', admin.email],
                            ['Phone', admin.phone],
                            [
                                'Role',
                                <button
                                    key="r"
                                    type="button"
                                    onClick={() => go('roles', admin.role)}
                                    className="font-medium text-brand hover:underline"
                                >
                                    {roleNames[admin.role]}
                                </button>,
                            ],
                            [
                                'Two-step sign-in',
                                admin.twoFactor ? 'On' : 'Off',
                            ],
                            ['Last active', when(admin.lastActive)],
                        ]}
                    />
                </Block>
                <Block title="Recent actions">
                    {actions.length ? (
                        <Timeline
                            events={actions.map((row) => ({
                                at: row.at,
                                text: row.action,
                                by: row.module,
                                note: row.reason,
                            }))}
                        />
                    ) : (
                        <p className="text-sm text-muted-ink">
                            No recorded actions.
                        </p>
                    )}
                </Block>
            </div>
        </div>
    );
}

/* ----------------------------------------------------------------- roles */

export function Roles({ record }: ModuleProps) {
    const { go } = useCentre();
    const role =
        record && roleIds.includes(record as AdminRoleId)
            ? (record as AdminRoleId)
            : 'marketplace';

    return (
        <div className="space-y-5">
            <PageIntro
                title="Roles and permissions"
                description="What each administrator role can see and do, module by module."
                tag="sample"
            />
            <SampleNotice>
                This matrix is a proposal for review. Real access today comes
                from the four staff roles in the code. Changing permissions
                needs approval.
            </SampleNotice>
            <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <Block title="Roles">
                    <ul className="space-y-1">
                        {roleIds.map((id) => (
                            <li key={id}>
                                <button
                                    type="button"
                                    onClick={() => go('roles', id)}
                                    className={`w-full rounded-lg px-3 py-2 text-left text-sm ${id === role ? 'bg-navy font-semibold text-white' : 'hover:bg-page'}`}
                                >
                                    {roleNames[id]}
                                    <span
                                        className={`block text-xs ${id === role ? 'text-white/70' : 'text-muted-ink'}`}
                                    >
                                        {(() => {
                                            const total = sampleAdmins.filter(
                                                (row) => row.role === id,
                                            ).length;

                                            return `${total} ${total === 1 ? 'person' : 'people'}`;
                                        })()}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block
                    title={roleNames[role]}
                    action={
                        role === 'super' ? undefined : (
                            <ActionButton
                                label="Propose changes"
                                description="Changes to sensitive permissions need a second super administrator to agree."
                            />
                        )
                    }
                >
                    <p className="mb-4 text-sm text-muted-ink">
                        {roleDescriptions[role]}
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] text-xs">
                            <thead>
                                <tr className="border-b border-line text-left text-muted-ink">
                                    <th className="py-2 pr-2 font-medium">
                                        Module
                                    </th>
                                    {permissionActions.map((action) => (
                                        <th
                                            key={action}
                                            className="px-1 py-2 text-center font-medium"
                                        >
                                            {action}
                                            {sensitiveActions.includes(
                                                action,
                                            ) && (
                                                <span className="block text-[10px] text-amber-700">
                                                    sensitive
                                                </span>
                                            )}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                                {permissionModules.map((module) => (
                                    <tr key={module}>
                                        <td className="py-2 pr-2 text-sm font-medium">
                                            {module}
                                        </td>
                                        {permissionActions.map((action) => {
                                            const allowed = hasPermission(
                                                role,
                                                module,
                                                action,
                                            );

                                            return (
                                                <td
                                                    key={action}
                                                    className="px-1 py-2 text-center"
                                                >
                                                    {allowed ? (
                                                        <Check
                                                            aria-label="Allowed"
                                                            className={`mx-auto h-4 w-4 ${sensitiveActions.includes(action) ? 'text-amber-600' : 'text-green-600'}`}
                                                        />
                                                    ) : (
                                                        <Minus
                                                            aria-label="Not allowed"
                                                            className="mx-auto h-4 w-4 text-slate-300"
                                                        />
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Block>
            </div>
            <Block title="Recent permission changes">
                <Timeline events={roleChanges} />
            </Block>
        </div>
    );
}

/* ----------------------------------------------------------------- audit */

export function Audit({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'live' | 'all'>(record ? 'all' : 'live');
    const entry = record
        ? auditLog.find((row) => row.id === record)
        : undefined;

    if (entry) {
        return (
            <div className="space-y-5">
                <SampleNotice />
                <RecordHeader
                    back={() => go('audit')}
                    backLabel="Audit log"
                    title={entry.action}
                    reference={entry.id}
                    subtitle={`${entry.actor} · ${when(entry.at)}`}
                    statuses={
                        <Status
                            value={
                                entry.result === 'Succeeded'
                                    ? 'completed'
                                    : 'failed'
                            }
                            label={entry.result}
                        />
                    }
                />
                <Block title="Entry">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            ['Administrator', entry.actor],
                            ['Category', entry.category],
                            ['Module', entry.module],
                            [
                                'Record',
                                <Ref
                                    key="r"
                                    to={entry.record.section as SectionId}
                                    id={entry.record.id}
                                />,
                            ],
                            ['Before', entry.before ?? '—'],
                            ['After', entry.after ?? '—'],
                            ['Reason', entry.reason],
                            ['Second approval', entry.approval ?? '—'],
                            ['IP address', entry.ip],
                        ]}
                    />
                    <p className="mt-3 text-xs text-muted-ink">
                        Audit entries cannot be edited or deleted.
                    </p>
                </Block>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Audit log"
                description="Every important administrative action: who, what, when and why."
                tag="mixed"
            />
            <Tabs
                label="Audit"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'live',
                        label: 'Real access changes',
                        count: live.activity.length,
                    },
                    {
                        id: 'all',
                        label: 'Full audit trail (sample)',
                        count: auditLog.length,
                    },
                ]}
            />
            {tab === 'live' ? (
                <div className="space-y-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-ink">
                        <LiveTag /> Role, selling and suspension changes
                        recorded by the system.
                    </p>
                    <DataTable
                        rows={live.activity}
                        rowKey={(row) => String(row.id)}
                        search={(row) =>
                            `${row.action} ${row.actor} ${row.target} ${row.targetEmail ?? ''}`
                        }
                        searchLabel="Action, admin or account"
                        exportName="access-changes"
                        empty="No access changes recorded yet."
                        columns={[
                            {
                                id: 'at',
                                header: 'When',
                                cell: (row) => when(row.at),
                                sort: (row) => row.at ?? '',
                                csv: (row) => row.at ?? '',
                            },
                            {
                                id: 'actor',
                                header: 'By',
                                cell: (row) => row.actor,
                                csv: (row) => row.actor,
                            },
                            {
                                id: 'action',
                                header: 'Action',
                                cell: (row) => (
                                    <span className="font-medium">
                                        {row.action}
                                    </span>
                                ),
                                csv: (row) => row.action,
                            },
                            {
                                id: 'target',
                                header: 'Account',
                                cell: (row) => (
                                    <span>
                                        <span className="block">
                                            {row.target}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {row.targetEmail}
                                        </span>
                                    </span>
                                ),
                                csv: (row) => row.target,
                            },
                            {
                                id: 'details',
                                header: 'Details',
                                cell: (row) =>
                                    Object.entries(row.details)
                                        .map(
                                            ([key, value]) =>
                                                `${words(key)}: ${value}`,
                                        )
                                        .join(' · '),
                                wide: true,
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                title={row.action}
                                meta={`${row.target} · ${row.actor} · ${when(row.at)}`}
                            />
                        )}
                        initialSort={{ id: 'at', dir: 'desc' }}
                    />
                </div>
            ) : (
                <>
                    <SampleNotice />
                    <DataTable
                        rows={auditLog}
                        rowKey={(row) => row.id}
                        onOpen={(row) => go('audit', row.id)}
                        search={(row) =>
                            `${row.id} ${row.actor} ${row.action} ${row.record.id} ${row.reason}`
                        }
                        searchLabel="Admin, action, record or reason"
                        exportName="audit-sample"
                        filters={[
                            {
                                id: 'category',
                                label: 'Category',
                                options: [
                                    ...new Set(
                                        auditLog.map((row) => row.category),
                                    ),
                                ].map((value) => ({ value, label: value })),
                                test: (row, value) => row.category === value,
                            },
                            {
                                id: 'actor',
                                label: 'Administrator',
                                options: [
                                    ...new Set(
                                        auditLog.map((row) => row.actor),
                                    ),
                                ].map((value) => ({ value, label: value })),
                                test: (row, value) => row.actor === value,
                            },
                            {
                                id: 'result',
                                label: 'Result',
                                options: ['Succeeded', 'Failed', 'Blocked'].map(
                                    (value) => ({ value, label: value }),
                                ),
                                test: (row, value) => row.result === value,
                            },
                        ]}
                        columns={[
                            {
                                id: 'at',
                                header: 'When',
                                cell: (row) => (
                                    <span className="whitespace-nowrap">
                                        {when(row.at)}
                                    </span>
                                ),
                                sort: (row) => row.at,
                                csv: (row) => row.at,
                            },
                            {
                                id: 'actor',
                                header: 'Administrator',
                                cell: (row) => row.actor,
                                csv: (row) => row.actor,
                            },
                            {
                                id: 'action',
                                header: 'Action',
                                cell: (row) => (
                                    <span className="font-medium">
                                        {row.action}
                                    </span>
                                ),
                                csv: (row) => row.action,
                            },
                            {
                                id: 'record',
                                header: 'Record',
                                cell: (row) => (
                                    <Ref
                                        to={row.record.section as SectionId}
                                        id={row.record.id}
                                    />
                                ),
                                csv: (row) => row.record.id,
                            },
                            {
                                id: 'change',
                                header: 'Change',
                                cell: (row) =>
                                    row.before
                                        ? `${row.before} → ${row.after}`
                                        : '—',
                                wide: true,
                            },
                            {
                                id: 'reason',
                                header: 'Reason',
                                cell: (row) => (
                                    <span className="line-clamp-1">
                                        {row.reason}
                                    </span>
                                ),
                                csv: (row) => row.reason,
                                wide: true,
                            },
                            {
                                id: 'result',
                                header: 'Result',
                                cell: (row) => (
                                    <Status
                                        value={
                                            row.result === 'Succeeded'
                                                ? 'completed'
                                                : 'failed'
                                        }
                                        label={row.result}
                                    />
                                ),
                                csv: (row) => row.result,
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                title={row.action}
                                meta={`${row.actor} · ${row.record.id} · ${when(row.at)}`}
                                badges={
                                    <Status
                                        value={
                                            row.result === 'Succeeded'
                                                ? 'completed'
                                                : 'failed'
                                        }
                                        label={row.result}
                                    />
                                }
                            />
                        )}
                        initialSort={{ id: 'at', dir: 'desc' }}
                    />
                </>
            )}
        </div>
    );
}

/* ---------------------------------------------------------------- health */

export function Health() {
    const groups = [...new Set(services.map((row) => row.group))];
    const count = (status: string) =>
        services.filter((row) => row.status === status).length;

    return (
        <div className="space-y-5">
            <PageIntro
                title="System health"
                description="Whether the site, payments, messages and background work are running."
                tag="sample"
            />
            <SampleNotice>
                No monitoring is connected yet. These checks show what will be
                watched.
            </SampleNotice>
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure label="Healthy" value={count('healthy')} tone="good" />
                <Figure
                    label="Warnings"
                    value={count('warning')}
                    tone={count('warning') ? 'warn' : 'default'}
                />
                <Figure
                    label="Down"
                    value={count('down')}
                    tone={count('down') ? 'bad' : 'default'}
                />
                <Figure label="Not set up" value={count('unknown')} />
            </Grid>
            <div className="grid gap-5 lg:grid-cols-2">
                {groups.map((group) => (
                    <Block key={group} title={group}>
                        <ul className="divide-y divide-line text-sm">
                            {services
                                .filter((row) => row.group === group)
                                .map((row) => (
                                    <li
                                        key={row.name}
                                        className="flex flex-wrap items-center gap-2 py-2"
                                    >
                                        <span className="min-w-0 flex-1">
                                            <span className="block font-medium">
                                                {row.name}
                                            </span>
                                            <span className="text-xs text-muted-ink">
                                                {row.detail}
                                            </span>
                                        </span>
                                        <Status
                                            value={
                                                row.status === 'unknown'
                                                    ? 'unconfigured'
                                                    : row.status
                                            }
                                            label={
                                                row.status === 'unknown'
                                                    ? 'Not set up'
                                                    : undefined
                                            }
                                        />
                                    </li>
                                ))}
                        </ul>
                    </Block>
                ))}
                <Block title="Incidents">
                    <ul className="divide-y divide-line text-sm">
                        {incidents.map((row) => (
                            <li key={row.id} className="py-2">
                                <span className="flex flex-wrap items-center gap-2 font-medium">
                                    {row.title} <Status value={row.status} />
                                </span>
                                <span className="text-xs text-muted-ink">
                                    {row.id} · {row.impact} · started{' '}
                                    {when(row.started)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block title="Failed background jobs">
                    <ul className="divide-y divide-line text-sm">
                        {failedJobs.map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center gap-2 py-2"
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block font-medium">
                                        {row.job}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {row.error} · {when(row.at)}
                                    </span>
                                </span>
                                <ActionButton
                                    label="Retry"
                                    needsReason={false}
                                />
                            </li>
                        ))}
                    </ul>
                </Block>
            </div>
        </div>
    );
}

/* -------------------------------------------------------------- settings */

const settingSections = [
    { id: 'general', label: 'General' },
    { id: 'commerce', label: 'Fees and payouts' },
    { id: 'marketplace', label: 'Marketplace' },
    { id: 'suppliers', label: 'Suppliers' },
    { id: 'broker', label: 'Brokers' },
    { id: 'orders', label: 'Orders and delivery' },
    { id: 'payments', label: 'Payments' },
    { id: 'messages', label: 'Messages' },
    { id: 'security', label: 'Security' },
    { id: 'legal', label: 'Legal documents' },
    { id: 'features', label: 'Features' },
] as const;

type SettingSection = (typeof settingSections)[number]['id'];

function Field({
    label,
    value,
    note,
}: {
    label: string;
    value: string;
    note?: string;
}) {
    return (
        <label className="block text-sm">
            <span className="mb-1 block font-medium">{label}</span>
            <input className={fieldClass} defaultValue={value} />
            {note && (
                <span className="mt-1 block text-xs text-muted-ink">
                    {note}
                </span>
            )}
        </label>
    );
}

export function Settings({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const section: SettingSection = settingSections.some(
        (row) => row.id === record,
    )
        ? (record as SettingSection)
        : 'general';
    const previewSave = (
        <div className="mt-4">
            <ActionButton
                label="Save"
                variant="primary"
                description="This section is not connected yet. Platform-wide changes will need a reason and are logged."
            />
        </div>
    );

    return (
        <div className="space-y-5">
            <PageIntro
                title="Platform settings"
                description="How the marketplace behaves. Only the fees and payouts section is saved today."
                tag="mixed"
            />
            <div className="grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
                <nav
                    aria-label="Settings sections"
                    className="flex gap-1 overflow-x-auto lg:flex-col"
                >
                    {settingSections.map((row) => (
                        <button
                            key={row.id}
                            type="button"
                            onClick={() => go('settings', row.id)}
                            className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm ${row.id === section ? 'bg-navy font-semibold text-white' : 'hover:bg-white'}`}
                        >
                            {row.label}
                            {row.id === 'commerce' && (
                                <span className="ml-2">
                                    <LiveTag />
                                </span>
                            )}
                        </button>
                    ))}
                </nav>
                <div className="min-w-0 space-y-5">
                    {section === 'commerce' ? (
                        <>
                            <Block title="Fees and payouts" tag="live">
                                <PlatformSettings
                                    settings={live.dbPlatformSettings}
                                />
                            </Block>
                            <Block title="Fee policies" tag="sample">
                                <p className="text-sm">
                                    {feePolicies.length - 1} other fee policies
                                    are waiting for approval. See{' '}
                                    <button
                                        type="button"
                                        onClick={() => go('fees')}
                                        className="font-semibold text-brand hover:underline"
                                    >
                                        Fees and commissions
                                    </button>
                                    .
                                </p>
                            </Block>
                        </>
                    ) : (
                        <>
                            <SampleNotice>
                                This section is a preview. Nothing here is
                                saved.
                            </SampleNotice>
                            {section === 'general' && (
                                <Block title="General">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Marketplace name"
                                            value="ShopMate"
                                        />
                                        <Field
                                            label="Support email"
                                            value={
                                                live.dbPlatformSettings
                                                    .supportEmail
                                            }
                                            note="The saved value, edited under Fees and payouts."
                                        />
                                        <Field
                                            label="Support phone"
                                            value=""
                                            note="Not set"
                                        />
                                        <Field label="Country" value="Uganda" />
                                        <Field label="Currency" value="UGX" />
                                        <Field
                                            label="Time zone"
                                            value="Africa/Kampala (EAT)"
                                        />
                                        <Field
                                            label="Languages"
                                            value="English"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'marketplace' && (
                                <Block title="Marketplace">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Products need review before going live"
                                            value="Yes"
                                        />
                                        <Field
                                            label="Most photos per product"
                                            value="8"
                                        />
                                        <Field
                                            label="Buyer requests expire after"
                                            value="14 days"
                                        />
                                        <Field
                                            label="Reviews allowed after"
                                            value="Delivery confirmed"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'suppliers' && (
                                <Block title="Suppliers">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Verification before first sale"
                                            value="Not decided"
                                        />
                                        <Field
                                            label="Documents required"
                                            value="See Verification › Requirements"
                                        />
                                        <Field
                                            label="Shop name changes need approval"
                                            value="Yes"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'broker' && (
                                <Block title="Brokers">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Highest markup a supplier may allow"
                                            value={
                                                live.dbPlatformSettings
                                                    .brokerCap
                                                    ? `${live.dbPlatformSettings.brokerCap}%`
                                                    : 'Not set'
                                            }
                                            note="The saved value, edited under Fees and payouts."
                                        />
                                        <Field
                                            label="Brokers need supplier approval"
                                            value="Yes"
                                        />
                                        <Field
                                            label="Delegated management"
                                            value="Not built yet"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'orders' && (
                                <Block title="Orders and delivery">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Unpaid orders cancel after"
                                            value="Not decided"
                                        />
                                        <Field
                                            label="Supplier must dispatch within"
                                            value="Not decided"
                                        />
                                        <Field
                                            label="Delivery confirmed by"
                                            value="Customer’s delivery code"
                                        />
                                        <Field
                                            label="Return window"
                                            value="Not decided"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'payments' && (
                                <Block title="Payments">
                                    <Facts
                                        columns="sm:grid-cols-2"
                                        items={[
                                            [
                                                'Payment provider',
                                                'Flutterwave (keys set on the server)',
                                            ],
                                            ['Mobile money', 'MTN and Airtel'],
                                            ['Cards', 'Not configured'],
                                            ['Secret keys', 'Never shown here'],
                                        ]}
                                    />
                                </Block>
                            )}
                            {section === 'messages' && (
                                <Block title="Messages">
                                    <p className="text-sm">
                                        Channels and templates are managed in{' '}
                                        <button
                                            type="button"
                                            onClick={() => go('notifications')}
                                            className="font-semibold text-brand hover:underline"
                                        >
                                            Notifications
                                        </button>
                                        .
                                    </p>
                                </Block>
                            )}
                            {section === 'security' && (
                                <Block title="Security">
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <Field
                                            label="Two-step sign-in for administrators"
                                            value="Recommended, not enforced"
                                        />
                                        <Field
                                            label="Sign-out after inactivity"
                                            value="Not set"
                                        />
                                        <Field
                                            label="Second approval for payouts over"
                                            value="Not set"
                                        />
                                        <Field
                                            label="Lock account after wrong passwords"
                                            value="5 attempts"
                                        />
                                    </div>
                                    {previewSave}
                                </Block>
                            )}
                            {section === 'legal' && (
                                <Block title="Legal documents">
                                    <ul className="divide-y divide-line text-sm">
                                        {legalDocuments.map((row) => (
                                            <li
                                                key={row.name}
                                                className="flex flex-wrap items-center gap-2 py-2"
                                            >
                                                <span className="flex-1 font-medium">
                                                    {row.name}
                                                </span>
                                                <span className="text-xs text-muted-ink">
                                                    {row.version}
                                                </span>
                                                <Status value={row.status} />
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="mt-3 text-xs text-muted-ink">
                                        Policies are written and approved
                                        outside this page. Only approved
                                        documents should be published.
                                    </p>
                                </Block>
                            )}
                            {section === 'features' && (
                                <Block title="Features">
                                    <ul className="divide-y divide-line text-sm">
                                        {featureFlags.map((row) => (
                                            <li
                                                key={row.name}
                                                className="flex flex-wrap items-center gap-2 py-2"
                                            >
                                                <span className="flex-1">
                                                    <span className="block font-medium">
                                                        {row.name}
                                                    </span>
                                                    <span className="text-xs text-muted-ink">
                                                        {row.note}
                                                    </span>
                                                </span>
                                                <Status
                                                    value={
                                                        row.live
                                                            ? 'enabled'
                                                            : 'unconfigured'
                                                    }
                                                    label={
                                                        row.live
                                                            ? 'On'
                                                            : 'Not built'
                                                    }
                                                />
                                            </li>
                                        ))}
                                    </ul>
                                </Block>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

/* --------------------------------------------------------------- account */

export function Account({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const { auth } = usePage<{ auth: Auth }>().props;
    const tab =
        record === 'security' || record === 'preferences' ? record : 'profile';

    return (
        <div className="space-y-5">
            <PageIntro
                title="My account"
                description="Your profile, sign-in security and notifications."
                tag="live"
            />
            <Tabs
                label="My account"
                value={tab}
                onChange={(id) => go('account', id)}
                tabs={[
                    { id: 'profile', label: 'Profile' },
                    { id: 'security', label: 'Password and security' },
                    { id: 'preferences', label: 'Notifications and display' },
                ]}
            />
            {tab === 'profile' && (
                <Block title="Profile" tag="live">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <Initials name={auth.user.name} size="lg" />
                        <Facts
                            columns="sm:grid-cols-3"
                            items={[
                                ['Name', auth.user.name],
                                ['Email', auth.user.email],
                                [
                                    'Role',
                                    live.workspace === 'Superadmin'
                                        ? 'Super administrator'
                                        : live.workspace,
                                ],
                                [
                                    'Email verified',
                                    auth.user.email_verified_at ? 'Yes' : 'No',
                                ],
                                [
                                    'Two-step sign-in',
                                    auth.user.two_factor_enabled ? 'On' : 'Off',
                                ],
                                ['Member since', day(auth.user.created_at)],
                            ]}
                        />
                    </div>
                    <Link
                        href="/settings/profile"
                        className={`${primary} mt-4 inline-flex`}
                    >
                        Edit name and email{' '}
                        <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    </Link>
                </Block>
            )}
            {tab === 'profile' && (
                <section
                    aria-labelledby="danger-zone"
                    className="rounded-xl border border-red-200 bg-white p-4"
                >
                    <h3 id="danger-zone" className="font-semibold text-red-800">
                        Danger zone
                    </h3>
                    <ul className="mt-2 divide-y divide-line text-sm">
                        <li className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span>
                                <span className="block font-medium">
                                    Sign out of this device
                                </span>
                                <span className="text-xs text-muted-ink">
                                    You will need your password to come back.
                                </span>
                            </span>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="inline-flex min-h-11 items-center rounded-lg border border-red-200 px-4 font-semibold text-red-700 hover:bg-red-50"
                            >
                                Sign out
                            </Link>
                        </li>
                        <li className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span>
                                <span className="block font-medium">
                                    Delete my account
                                </span>
                                <span className="text-xs text-muted-ink">
                                    Permanent. Done on the profile settings
                                    page, which asks for your password.
                                </span>
                            </span>
                            <Link
                                href="/settings/profile"
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-red-200 px-4 font-semibold text-red-700 hover:bg-red-50"
                            >
                                Go to deletion
                                <ExternalLink
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                            </Link>
                        </li>
                    </ul>
                </section>
            )}
            {tab === 'security' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Change password" tag="live">
                        <Form
                            {...SecurityController.update.form()}
                            options={{ preserveScroll: true }}
                            resetOnError={[
                                'password',
                                'password_confirmation',
                                'current_password',
                            ]}
                            resetOnSuccess
                            className="space-y-4"
                        >
                            {({ processing, errors, recentlySuccessful }) => (
                                <>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            Current password
                                        </span>
                                        <input
                                            type="password"
                                            name="current_password"
                                            autoComplete="current-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.current_password}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            New password
                                        </span>
                                        <input
                                            type="password"
                                            name="password"
                                            autoComplete="new-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.password}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            Confirm new password
                                        </span>
                                        <input
                                            type="password"
                                            name="password_confirmation"
                                            autoComplete="new-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={
                                                errors.password_confirmation
                                            }
                                        />
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className={primary}
                                        >
                                            Save password
                                        </button>
                                        {recentlySuccessful && (
                                            <span className="text-sm text-green-700">
                                                Saved.
                                            </span>
                                        )}
                                    </div>
                                </>
                            )}
                        </Form>
                    </Block>
                    <Block title="Two-step sign-in and passkeys" tag="live">
                        <p className="text-sm">
                            Two-step sign-in is{' '}
                            <strong>
                                {auth.user.two_factor_enabled ? 'on' : 'off'}
                            </strong>
                            . Administrators should turn it on.
                        </p>
                        <Link
                            href="/settings/security"
                            className={`${primary} mt-4 inline-flex`}
                        >
                            Manage two-step sign-in{' '}
                            <ExternalLink
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </Link>
                    </Block>
                    <Block title="Active sessions" tag="live">
                        <ul className="divide-y divide-line text-sm">
                            <li className="flex items-center justify-between gap-2 py-2">
                                <span>
                                    <span className="block font-medium">
                                        This device
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        Signed in now
                                    </span>
                                </span>
                                <Pill tone="green">Current</Pill>
                            </li>
                        </ul>
                        <p className="mt-2 text-xs text-muted-ink">
                            A list of your other signed-in devices, with a way
                            to sign them out, is not available yet.
                        </p>
                    </Block>
                </div>
            )}
            {tab === 'preferences' && (
                <Block title="Notifications for me" tag="sample">
                    <p className="text-sm text-muted-ink">
                        Choose what you are emailed about. Saving these choices
                        is not available yet, so changes here are a preview.
                    </p>
                    <ul className="mt-2 divide-y divide-line">
                        {[
                            'Verifications waiting',
                            'Payouts to review',
                            'New disputes',
                            'Security alerts',
                            'System problems',
                        ].map((topic) => (
                            <li key={topic}>
                                <label className="flex min-h-12 items-center justify-between gap-3 text-sm">
                                    {topic}
                                    <input
                                        type="checkbox"
                                        defaultChecked
                                        onChange={() =>
                                            preview(`Email about ${topic}`)
                                        }
                                        className="h-5 w-5 rounded border-line"
                                    />
                                </label>
                            </li>
                        ))}
                    </ul>
                </Block>
            )}
            {tab === 'preferences' && (
                <Block title="Display" tag="live">
                    <p className="text-sm">
                        Light or dark appearance is set on the appearance page.
                        The sidebar remembers which groups you open on this
                        device.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                            href="/settings/appearance"
                            className={`${primary} inline-flex`}
                        >
                            Appearance{' '}
                            <ExternalLink
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </Link>
                        <button
                            type="button"
                            onClick={() => {
                                window.localStorage.removeItem(
                                    'shopmate.admin.groups.v2',
                                );
                                window.localStorage.removeItem(
                                    'shopmate.admin.sampleNotice',
                                );
                                window.localStorage.removeItem(
                                    'shopmate.admin.sidebar',
                                );
                                window.location.reload();
                            }}
                            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-page"
                        >
                            Reset sidebar layout
                        </button>
                    </div>
                </Block>
            )}
        </div>
    );
}
