import { router } from '@inertiajs/react';
import {
    Ban,
    Handshake,
    History,
    Store,
    UserCog,
    UserRoundCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Avatar,
    Badge,
    card,
    Chips,
    formatDate,
    roleTone,
    SearchBox,
    Table,
} from '@/components/workspace/ui';
import type { Tone } from '@/components/workspace/ui';
import {
    buttonClass,
    EmptyState,
    Errors,
    inputClass,
    secondaryButtonClass,
} from '@/lib/shop';

export type Person = {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    role: string;
    roleKey: string;
    canSell: boolean;
    canBroker: boolean;
    shopName: string | null;
    suspended: boolean;
    suspensionReason: string | null;
    joinedAt: string | null;
    manageable: boolean;
    /** Why selling cannot be turned on from here, or null if it can. */
    sellingBlock: string | null;
    /** Why broker access cannot be turned on from here. */
    brokerBlock: string | null;
    /** Why this person cannot be made staff, or null if they can. */
    staffBlock: string | null;
    /** Problems with this account's roles, for support to settle. */
    conflicts: string[];
};

export type People = {
    data: Person[];
    page: number;
    lastPage: number;
    total: number;
    search: string;
    filter: string;
    counts: Record<string, number>;
};

export type ActivityEntry = {
    id: number;
    action: string;
    actionKey: string;
    actor: string;
    target: string;
    targetEmail: string | null;
    details: Record<string, string>;
    at: string | null;
};

const filters = [
    { value: 'all', label: 'Everyone' },
    { value: 'customers', label: 'Shoppers' },
    { value: 'sellers', label: 'Sellers' },
    { value: 'brokers', label: 'Brokers' },
    { value: 'staff', label: 'Staff' },
    { value: 'suspended', label: 'Suspended' },
] as const;

const dangerButtonClass =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50';

/** Reload only the people list with new search, filter or page. */
function visitPeople(params: { q?: string; filter?: string; page?: number }) {
    const url = new URL(window.location.href);
    const set = (key: string, value: string | undefined) => {
        if (value === undefined || value === '' || value === 'all') {
            url.searchParams.delete(key);
        } else {
            url.searchParams.set(key, value);
        }
    };
    url.searchParams.set('section', 'users');
    if (params.q !== undefined) {
        set('people_q', params.q);
        url.searchParams.delete('page');
    }
    if (params.filter !== undefined) {
        set('people', params.filter);
        url.searchParams.delete('page');
    }
    if (params.page !== undefined) {
        set('page', params.page > 1 ? String(params.page) : undefined);
    }
    router.get(
        url.pathname + url.search,
        {},
        {
            only: ['people'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        },
    );
}

/** Post an access change, then toast; errors come back to the caller. */
function send(
    url: string,
    data: Record<string, string | boolean>,
    done: string,
    callbacks: {
        setBusy: (busy: boolean) => void;
        setErrors: (errors: Record<string, string>) => void;
        onDone?: () => void;
    },
) {
    callbacks.setBusy(true);
    callbacks.setErrors({});
    router.post(url, data, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
            toast.success(done);
            callbacks.onDone?.();
        },
        onError: (errors) => callbacks.setErrors(errors),
        onFinish: () => callbacks.setBusy(false),
    });
}

function AccessBadges({ person }: { person: Person }) {
    return (
        <span className="flex flex-wrap gap-1.5">
            <Badge tone={roleTone(person.roleKey)}>{person.role}</Badge>
            {person.canSell && person.roleKey !== 'seller' && (
                <Badge tone="blue">Sells</Badge>
            )}
            {person.canBroker && person.roleKey !== 'broker' && (
                <Badge tone="blue">Brokers</Badge>
            )}
            {person.suspended && <Badge tone="red">Suspended</Badge>}
        </span>
    );
}

export function PeopleSection({
    people,
    canManage,
}: {
    people: People;
    canManage: boolean;
}) {
    const [query, setQuery] = useState(people.search);
    const [managing, setManaging] = useState<number | null>(null);
    const first = useRef(true);

    // Search on the server a moment after typing stops.
    useEffect(() => {
        if (first.current) {
            first.current = false;

            return;
        }
        const timer = window.setTimeout(
            () => visitPeople({ q: query.trim() }),
            350,
        );

        return () => window.clearTimeout(timer);
    }, [query]);

    const person = people.data.find((item) => item.id === managing) ?? null;
    const manageButton = (item: Person) =>
        canManage && item.manageable ? (
            <button
                type="button"
                onClick={() => setManaging(item.id)}
                className={`${secondaryButtonClass} min-h-9 px-3 py-1.5`}
            >
                Manage
            </button>
        ) : null;

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <Chips
                    value={people.filter}
                    onChange={(filter) => visitPeople({ filter })}
                    options={filters.map((filter) => ({
                        value: filter.value,
                        label: filter.label,
                        count: people.counts[filter.value] ?? 0,
                    }))}
                />
                <SearchBox
                    value={query}
                    onChange={setQuery}
                    label="Search name, email or phone"
                />
            </div>

            {people.data.length === 0 ? (
                <EmptyState title="Nobody matches">
                    Try another name, or choose Everyone.
                </EmptyState>
            ) : (
                <Table
                    head={['Name', 'Contact', 'Access', 'Joined', '']}
                    rows={people.data.map((item) => [
                        <span
                            key="n"
                            className="flex items-center gap-3 font-medium"
                        >
                            <Avatar name={item.name} />
                            <span className="min-w-0">
                                <span className="block">{item.name}</span>
                                {item.shopName &&
                                    item.shopName !== item.name && (
                                        <span className="block text-xs font-normal text-muted-ink">
                                            Shop: {item.shopName}
                                        </span>
                                    )}
                            </span>
                        </span>,
                        <span key="e" className="break-all text-muted-ink">
                            {item.email ?? item.phone ?? '—'}
                        </span>,
                        <AccessBadges key="a" person={item} />,
                        <span
                            key="j"
                            className="whitespace-nowrap text-muted-ink"
                        >
                            {formatDate(item.joinedAt)}
                        </span>,
                        <span key="m" className="flex justify-end">
                            {manageButton(item)}
                        </span>,
                    ])}
                    phone={people.data.map((item) => (
                        <div key={item.id} className="space-y-3">
                            <div className="flex items-center gap-3">
                                <Avatar name={item.name} />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-semibold">
                                        {item.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-ink">
                                        {item.email ??
                                            item.phone ??
                                            'No contact'}{' '}
                                        · Joined {formatDate(item.joinedAt)}
                                    </p>
                                </div>
                                {manageButton(item)}
                            </div>
                            <AccessBadges person={item} />
                        </div>
                    ))}
                />
            )}

            <nav
                aria-label="People pages"
                className="flex items-center justify-between gap-3 text-sm text-muted-ink"
            >
                <span>
                    {people.total} {people.total === 1 ? 'person' : 'people'}
                    {people.lastPage > 1 &&
                        ` · page ${people.page} of ${people.lastPage}`}
                </span>
                {people.lastPage > 1 && (
                    <span className="flex gap-2">
                        <button
                            type="button"
                            disabled={people.page <= 1}
                            onClick={() =>
                                visitPeople({ page: people.page - 1 })
                            }
                            className={`${secondaryButtonClass} min-h-9 px-3 py-1.5 disabled:opacity-40`}
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={people.page >= people.lastPage}
                            onClick={() =>
                                visitPeople({ page: people.page + 1 })
                            }
                            className={`${secondaryButtonClass} min-h-9 px-3 py-1.5 disabled:opacity-40`}
                        >
                            Next
                        </button>
                    </span>
                )}
            </nav>

            <Dialog
                open={person !== null}
                onOpenChange={(open) => !open && setManaging(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl bg-white sm:max-w-lg">
                    {person && <ManagePerson person={person} />}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function Part({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="space-y-3 border-t border-line pt-4">
            <h3 className="flex items-center gap-2 text-sm font-bold">
                <Icon aria-hidden="true" className="h-4 w-4 text-muted-ink" />
                {title}
            </h3>
            {children}
        </section>
    );
}

/** Everything the superadmin can change for one person. */
function ManagePerson({ person }: { person: Person }) {
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const staffRoles = ['customer', 'operations', 'support', 'finance'];
    const [role, setRole] = useState(
        staffRoles.includes(person.roleKey) ? person.roleKey : 'customer',
    );
    const [reason, setReason] = useState('');
    const callbacks = { setBusy, setErrors };
    const staff = ['operations', 'support', 'finance'].includes(person.roleKey);
    const base = `/admin/users/${person.id}`;

    return (
        <>
            <DialogHeader>
                <DialogTitle>{person.name}</DialogTitle>
                <DialogDescription>
                    {person.email ?? person.phone ?? 'No contact details'} ·
                    Joined {formatDate(person.joinedAt)}
                </DialogDescription>
            </DialogHeader>
            <AccessBadges person={person} />
            <Errors errors={errors} />
            {person.conflicts.length > 0 && (
                <div
                    role="alert"
                    className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
                >
                    <p className="font-semibold">
                        This account’s roles need to be settled
                    </p>
                    <ul className="mt-1 list-disc pl-5">
                        {person.conflicts.map((conflict) => (
                            <li key={conflict}>{conflict}</li>
                        ))}
                    </ul>
                    <p className="mt-1 text-xs">
                        Nothing is changed automatically. Turn off the access
                        that should not be there.
                    </p>
                </div>
            )}

            <Part icon={Store} title="Selling">
                {staff ? (
                    <p className="text-sm text-muted-ink">
                        Staff accounts can’t sell. Change their role to Customer
                        first.
                    </p>
                ) : person.canSell ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm">
                            Selling is on
                            {person.shopName && (
                                <>
                                    {' '}
                                    for <b>{person.shopName}</b>
                                </>
                            )}
                            .
                        </p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                window.confirm(
                                    `Turn off selling for ${person.name}? Their products stop showing. Past orders are kept.`,
                                ) &&
                                send(
                                    `${base}/selling`,
                                    { enabled: false },
                                    `${person.name} can no longer sell.`,
                                    callbacks,
                                )
                            }
                            className={secondaryButtonClass}
                        >
                            Turn off selling
                        </button>
                    </div>
                ) : person.sellingBlock === null ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm">
                            Selling is off. Their supplier application was
                            approved
                            {person.shopName && (
                                <>
                                    , and <b>{person.shopName}</b> comes back
                                    with its products
                                </>
                            )}
                            .
                        </p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                send(
                                    `${base}/selling`,
                                    { enabled: true },
                                    `${person.name} can sell again.`,
                                    callbacks,
                                )
                            }
                            className={buttonClass}
                        >
                            Turn selling back on
                        </button>
                    </div>
                ) : (
                    <p className="text-sm text-muted-ink">
                        {person.sellingBlock}
                    </p>
                )}
            </Part>

            <Part icon={Handshake} title="Broker access">
                {staff ? (
                    <p className="text-sm text-muted-ink">
                        Staff accounts can’t broker.
                    </p>
                ) : person.canBroker ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm">
                            Can resell other shops’ products.
                        </p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                window.confirm(
                                    `Turn off broker access for ${person.name}? Their listings stop selling.`,
                                ) &&
                                send(
                                    `${base}/broker`,
                                    { enabled: false },
                                    `${person.name} can no longer broker.`,
                                    callbacks,
                                )
                            }
                            className={secondaryButtonClass}
                        >
                            Turn off broker access
                        </button>
                    </div>
                ) : (
                    <p className="text-sm text-muted-ink">
                        {person.brokerBlock}
                    </p>
                )}
            </Part>

            <Part icon={UserCog} title="Staff role">
                <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-0 flex-1 text-sm font-medium">
                        Role
                        <select
                            value={role}
                            onChange={(event) => setRole(event.target.value)}
                            className={`${inputClass} mt-1`}
                        >
                            <option value="customer">
                                Customer (not staff)
                            </option>
                            <option value="operations">
                                Operations — product reviews
                            </option>
                            <option value="support">
                                Support — help requests
                            </option>
                            <option value="finance">Finance — payouts</option>
                        </select>
                    </label>
                    <button
                        type="button"
                        disabled={
                            busy ||
                            role ===
                                (staffRoles.includes(person.roleKey)
                                    ? person.roleKey
                                    : 'customer')
                        }
                        onClick={() =>
                            send(
                                `${base}/role`,
                                { role },
                                `Role updated for ${person.name}.`,
                                callbacks,
                            )
                        }
                        className={secondaryButtonClass}
                    >
                        Save role
                    </button>
                </div>
                {person.staffBlock !== null && (
                    <p className="text-xs text-muted-ink">
                        {person.staffBlock}
                    </p>
                )}
            </Part>

            <Part icon={Ban} title="Suspend account">
                {person.suspended ? (
                    <div className="space-y-3">
                        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                            Suspended
                            {person.suspensionReason &&
                                `: ${person.suspensionReason}`}
                        </p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                send(
                                    `${base}/suspend`,
                                    { suspended: false },
                                    `${person.name} can sign in again.`,
                                    callbacks,
                                )
                            }
                            className={buttonClass}
                        >
                            <UserRoundCheck
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                            Lift suspension
                        </button>
                    </div>
                ) : (
                    <form
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (
                                window.confirm(
                                    `Suspend ${person.name}? They are signed out and can’t sign in, and their products and listings stop selling.`,
                                )
                            ) {
                                send(
                                    `${base}/suspend`,
                                    { suspended: true, reason: reason.trim() },
                                    `${person.name} is suspended.`,
                                    callbacks,
                                );
                            }
                        }}
                    >
                        <label className="block text-sm font-medium">
                            Reason{' '}
                            <span className="font-normal text-muted-ink">
                                (kept in the activity log)
                            </span>
                            <textarea
                                required
                                maxLength={500}
                                rows={2}
                                value={reason}
                                onChange={(event) =>
                                    setReason(event.target.value)
                                }
                                className={`${inputClass} mt-1`}
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={busy || reason.trim() === ''}
                            className={dangerButtonClass}
                        >
                            <Ban aria-hidden="true" className="h-4 w-4" />
                            Suspend account
                        </button>
                    </form>
                )}
            </Part>
        </>
    );
}

/**
 * On an old "Seller access request" case. Selling is never opened from the
 * case: the person applies from Sell on Aire and the application is reviewed.
 */
export function SellerRequestStatus({ canSell }: { canSell: boolean }) {
    if (canSell) {
        return <Badge tone="green">Selling is on</Badge>;
    }

    return (
        <p className="text-xs text-muted-ink">
            Ask them to apply from Sell on Aire. Selling starts when their
            supplier application is approved under Verification.
        </p>
    );
}

const activityTone: Record<string, Tone> = {
    selling_on: 'green',
    broker_on: 'green',
    unsuspended: 'green',
    selling_off: 'amber',
    broker_off: 'amber',
    role_changed: 'blue',
    suspended: 'red',
};

const when = new Intl.DateTimeFormat('en-UG', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
});

/** Every access change, newest first. Entries can't be edited. */
export function ActivitySection({ entries }: { entries: ActivityEntry[] }) {
    if (entries.length === 0) {
        return (
            <EmptyState title="No access changes yet">
                When you turn selling or broker access on or off, change a role
                or suspend someone, it’s recorded here.
            </EmptyState>
        );
    }

    return (
        <div className="space-y-3">
            <p className="text-sm text-muted-ink">
                The last {entries.length} access changes. This log can’t be
                edited.
            </p>
            <ul className={`${card} divide-y divide-line`}>
                {entries.map((entry) => (
                    <li
                        key={entry.id}
                        className="flex flex-col gap-1 p-4 sm:flex-row sm:items-start sm:gap-4"
                    >
                        <History
                            aria-hidden="true"
                            className="hidden h-5 w-5 shrink-0 text-muted-ink sm:block"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 text-sm">
                                <Badge
                                    tone={
                                        activityTone[entry.actionKey] ?? 'grey'
                                    }
                                >
                                    {entry.action}
                                </Badge>
                                <span>
                                    for <b>{entry.target}</b>
                                    {entry.targetEmail && (
                                        <span className="text-muted-ink">
                                            {' '}
                                            ({entry.targetEmail})
                                        </span>
                                    )}
                                </span>
                            </p>
                            {Object.keys(entry.details).length > 0 && (
                                <p className="mt-1 text-sm break-words text-muted-ink">
                                    {Object.entries(entry.details)
                                        .map(
                                            ([key, value]) =>
                                                `${key[0].toUpperCase()}${key.slice(1)}: ${value}`,
                                        )
                                        .join(' · ')}
                                </p>
                            )}
                        </div>
                        <p className="shrink-0 text-xs text-muted-ink">
                            {entry.actor} ·{' '}
                            {entry.at ? when.format(new Date(entry.at)) : ''}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}
