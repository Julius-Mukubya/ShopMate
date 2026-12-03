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
import type { FormEvent, ReactNode } from 'react';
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
    const [shop, setShop] = useState(person.shopName ?? '');
    const [location, setLocation] = useState('');
    const staffRoles = ['customer', 'operations', 'support', 'finance'];
    const [role, setRole] = useState(
        staffRoles.includes(person.roleKey) ? person.roleKey : 'customer',
    );
    const [reason, setReason] = useState('');
    const callbacks = { setBusy, setErrors };
    const staff = ['operations', 'support', 'finance'].includes(person.roleKey);
    const base = `/admin/users/${person.id}`;

    const turnOnSelling = (event: FormEvent) => {
        event.preventDefault();
        send(
            `${base}/selling`,
            {
                enabled: true,
                shop_name: shop.trim(),
                location: location.trim(),
            },
            `${person.name} can now sell.`,
            callbacks,
        );
    };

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
                ) : (
                    <form onSubmit={turnOnSelling} className="space-y-3">
                        {person.shopName ? (
                            <p className="text-sm text-muted-ink">
                                Their shop <b>{person.shopName}</b> comes back
                                with its products.
                            </p>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className="text-sm font-medium">
                                    Shop name
                                    <input
                                        required
                                        maxLength={120}
                                        value={shop}
                                        onChange={(event) =>
                                            setShop(event.target.value)
                                        }
                                        className={`${inputClass} mt-1`}
                                    />
                                </label>
                                <label className="text-sm font-medium">
                                    Location{' '}
                                    <span className="font-normal text-muted-ink">
                                        (optional)
                                    </span>
                                    <input
                                        maxLength={120}
                                        value={location}
                                        onChange={(event) =>
                                            setLocation(event.target.value)
                                        }
                                        placeholder="e.g. Ntinda, Kampala"
                                        className={`${inputClass} mt-1`}
                                    />
                                </label>
                            </div>
                        )}
                        <button
                            type="submit"
                            disabled={busy}
                            className={buttonClass}
                        >
                            Turn on selling
                        </button>
                    </form>
                )}
            </Part>

            <Part icon={Handshake} title="Broker access">
                {staff ? (
                    <p className="text-sm text-muted-ink">
                        Staff accounts can’t broker.
                    </p>
                ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm">
                            {person.canBroker
                                ? 'Can resell other shops’ products.'
                                : 'Can’t broker yet.'}
                        </p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                send(
                                    `${base}/broker`,
                                    { enabled: !person.canBroker },
                                    person.canBroker
                                        ? `${person.name} can no longer broker.`
                                        : `${person.name} can now broker.`,
                                    callbacks,
                                )
                            }
                            className={
                                person.canBroker
                                    ? secondaryButtonClass
                                    : buttonClass
                            }
                        >
                            {person.canBroker
                                ? 'Turn off broker access'
                                : 'Turn on broker access'}
                        </button>
                    </div>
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
                {(person.canSell || person.canBroker) && (
                    <p className="text-xs text-muted-ink">
                        Sellers and brokers can’t be staff. Turn off their
                        selling and broker access first.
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

/** On a "Seller access request" case: open the shop in one step. */
export function ApproveSeller({
    userId,
    name,
    canSell,
    requestedShop,
    requestedLocation,
    caseId,
}: {
    userId: number;
    name: string;
    canSell: boolean;
    requestedShop: string | null;
    requestedLocation: string | null;
    caseId: string;
}) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [shop, setShop] = useState(requestedShop ?? '');
    const [location, setLocation] = useState(requestedLocation ?? '');

    if (canSell) {
        return <Badge tone="green">Selling is on</Badge>;
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`${buttonClass} min-h-9 px-3 py-1.5`}
            >
                <Store aria-hidden="true" className="h-4 w-4" />
                Turn on selling
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Open a shop for {name}</DialogTitle>
                        <DialogDescription>
                            They can add products straight away. Each product is
                            still reviewed before it goes live.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            send(
                                `/admin/users/${userId}/selling`,
                                {
                                    enabled: true,
                                    shop_name: shop.trim(),
                                    location: location.trim(),
                                },
                                `${name} can now sell. Request marked resolved.`,
                                {
                                    setBusy,
                                    setErrors,
                                    onDone: () => {
                                        setOpen(false);
                                        router.patch(
                                            `/admin/support-cases/${caseId}`,
                                            { status: 'resolved' },
                                            { preserveScroll: true },
                                        );
                                    },
                                },
                            );
                        }}
                    >
                        <Errors errors={errors} />
                        <label className="block text-sm font-medium">
                            Shop name
                            <input
                                required
                                maxLength={120}
                                value={shop}
                                onChange={(event) =>
                                    setShop(event.target.value)
                                }
                                className={`${inputClass} mt-1`}
                            />
                        </label>
                        <label className="block text-sm font-medium">
                            Location
                            <input
                                maxLength={120}
                                value={location}
                                onChange={(event) =>
                                    setLocation(event.target.value)
                                }
                                className={`${inputClass} mt-1`}
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={busy}
                            className={`${buttonClass} w-full`}
                        >
                            Turn on selling
                        </button>
                    </form>
                </DialogContent>
            </Dialog>
        </>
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
