import { FileText, Lock, Star } from 'lucide-react';
import { useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    Block,
    CardLine,
    count,
    DataTable,
    day,
    Facts,
    Figure,
    Grid,
    Initials,
    LiveTag,
    money,
    NotYet,
    PageIntro,
    Pill,
    RecordHeader,
    Ref,
    SampleNotice,
    short,
    Status,
    Tabs,
    Timeline,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import {
    OrderList,
    PayoutList,
    ProductList,
    ProductThumb,
    SettlementList,
    TransactionList,
} from '@/components/admin-centre/modules/shared';
import { PeopleSection } from '@/components/admin/people';
import {
    SupplierApplicationsSection,
    VerificationDocuments,
} from '@/components/admin/supplier-applications';
import {
    brokerById,
    brokerListings,
    categoryNames,
    delegations,
    nameOfBroker,
    nameOfSupplier,
    nameOfUser,
    partnerships,
    productById,
    sampleBrokers,
    sampleProducts,
    sampleShops,
    sampleSuppliers,
    sampleUsers,
    shopById,
    shopOfBroker,
    shopOfSupplier,
    supplierById,
    townByName,
    userById,
} from '@/data/admin/base';
import type {
    SampleBroker,
    SampleShop,
    SampleSupplier,
    SampleUser,
} from '@/data/admin/base';
import {
    deliveries,
    disputes,
    payouts,
    reservedOf,
    sampleOrders,
    settlements,
    transactions,
} from '@/data/admin/commerce';
import {
    moderationCases,
    reviews,
    tickets,
    trustBadges,
    verificationApplications,
    verificationRequirements,
} from '@/data/admin/platform';
import type { VerificationApplication } from '@/data/admin/platform';

const roleLabel = {
    customer: 'Customer',
    supplier: 'Supplier',
    broker: 'Broker',
};
const regionOptions = ['Central', 'Eastern', 'Northern', 'Western'].map(
    (value) => ({ value, label: value }),
);
const verificationOptions = [
    'verified',
    'pending',
    'more_info',
    'unverified',
    'rejected',
].map((value) => ({
    value,
    label: {
        verified: 'Verified',
        pending: 'Pending',
        more_info: 'More info needed',
        unverified: 'Not verified',
        rejected: 'Rejected',
    }[value] as string,
}));

const sumMoney = (values: number[]) => values.reduce((a, b) => a + b, 0);

/* ---------------------------------------------------------------- users */

export function Users({ live, record }: ModuleProps) {
    const [tab, setTab] = useState<'live' | 'directory'>(
        record ? 'directory' : 'live',
    );
    const user = record ? userById(record) : undefined;

    if (user) {
        return <UserDetail user={user} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Users"
                description="Every account, with all the roles it holds. One person can buy, sell and broker."
                tag="mixed"
            />
            <Tabs
                label="Users"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'live', label: 'Real accounts' },
                    { id: 'directory', label: 'Full directory (sample)' },
                ]}
            />
            {tab === 'live' ? (
                live.people ? (
                    <div className="space-y-3">
                        <p className="flex items-center gap-2 text-sm text-muted-ink">
                            <LiveTag /> Search, filter and manage real accounts.
                            Changes here are saved and logged.
                        </p>
                        <PeopleSection people={live.people} canManage />
                    </div>
                ) : (
                    <NotYet>Real accounts could not be loaded.</NotYet>
                )
            ) : (
                <UserDirectory />
            )}
        </div>
    );
}

function UserDirectory() {
    const { go } = useCentre();

    return (
        <div className="space-y-3">
            <SampleNotice>
                The full directory shows the profile details a real directory
                will have: verification, last active, location and every role.
            </SampleNotice>
            <DataTable
                rows={sampleUsers}
                rowKey={(row) => row.id}
                onOpen={(row) => go('users', row.id)}
                search={(row) =>
                    `${row.name} ${row.email} ${row.phone} ${row.id}`
                }
                searchLabel="Name, email, phone or USR-…"
                exportName="users-sample"
                bulk={[
                    { label: 'Send a message' },
                    { label: 'Restrict accounts', danger: true },
                ]}
                filters={[
                    {
                        id: 'role',
                        label: 'Role',
                        options: [
                            { value: 'customer', label: 'Customer' },
                            { value: 'supplier', label: 'Supplier' },
                            { value: 'broker', label: 'Broker' },
                            { value: 'multi', label: 'More than one role' },
                        ],
                        test: (row, value) =>
                            value === 'multi'
                                ? row.roles.filter(
                                      (role) => role !== 'customer',
                                  ).length > 0 && row.roles.length > 1
                                : row.roles.includes(
                                      value as SampleUser['roles'][number],
                                  ),
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'active',
                            'restricted',
                            'suspended',
                            'deletion_requested',
                        ].map((value) => ({
                            value,
                            label:
                                value === 'deletion_requested'
                                    ? 'Deletion requested'
                                    : value.charAt(0).toUpperCase() +
                                      value.slice(1),
                        })),
                        test: (row, value) => row.status === value,
                    },
                    {
                        id: 'verification',
                        label: 'Verification',
                        options: verificationOptions,
                        test: (row, value) => row.verification === value,
                    },
                    {
                        id: 'region',
                        label: 'Region',
                        options: regionOptions,
                        test: (row, value) =>
                            townByName(row.town).region === value,
                    },
                    {
                        id: 'joined',
                        label: 'Joined',
                        options: [
                            { value: '30', label: 'Last 30 days' },
                            { value: '90', label: 'Last 90 days' },
                            { value: '365', label: 'Last year' },
                        ],
                        test: (row, value) =>
                            Date.now() - new Date(row.joined).getTime() <
                            Number(value) * 86_400_000,
                    },
                ]}
                columns={[
                    {
                        id: 'name',
                        header: 'User',
                        cell: (row) => (
                            <span className="flex items-center gap-2.5">
                                <Initials name={row.name} size="sm" />
                                <span className="min-w-0">
                                    <span className="block truncate font-medium">
                                        {row.name}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {row.id}
                                    </span>
                                </span>
                            </span>
                        ),
                        sort: (row) => row.name,
                        csv: (row) => row.name,
                    },
                    {
                        id: 'contact',
                        header: 'Contact',
                        cell: (row) => (
                            <span className="text-xs">
                                <span className="block">{row.email}</span>
                                <span className="text-muted-ink">
                                    {row.phone}
                                </span>
                            </span>
                        ),
                        csv: (row) => `${row.email} ${row.phone}`,
                        wide: true,
                    },
                    {
                        id: 'roles',
                        header: 'Roles',
                        cell: (row) => (
                            <span className="flex flex-wrap gap-1">
                                {row.roles.map((role) => (
                                    <Pill
                                        key={role}
                                        tone={
                                            role === 'customer'
                                                ? 'grey'
                                                : 'blue'
                                        }
                                    >
                                        {roleLabel[role]}
                                    </Pill>
                                ))}
                            </span>
                        ),
                        csv: (row) => row.roles.join(' + '),
                    },
                    {
                        id: 'verification',
                        header: 'Verification',
                        cell: (row) => <Status value={row.verification} />,
                        sort: (row) => row.verification,
                        csv: (row) => row.verification,
                    },
                    {
                        id: 'joined',
                        header: 'Joined',
                        cell: (row) => day(row.joined),
                        sort: (row) => row.joined,
                        csv: (row) => row.joined,
                        wide: true,
                    },
                    {
                        id: 'active',
                        header: 'Last active',
                        cell: (row) => when(row.lastActive),
                        sort: (row) => row.lastActive,
                        csv: (row) => row.lastActive,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => <Status value={row.status} />,
                        sort: (row) => row.status,
                        csv: (row) => row.status,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        media={<Initials name={row.name} />}
                        title={row.name}
                        meta={`${row.id} · ${row.town} · ${row.roles.map((role) => roleLabel[role]).join(', ')}`}
                        badges={
                            <>
                                <Status value={row.status} />
                                <Status value={row.verification} />
                            </>
                        }
                    />
                )}
            />
        </div>
    );
}

type UserTab =
    | 'account'
    | 'business'
    | 'orders'
    | 'money'
    | 'reviews'
    | 'reports'
    | 'support'
    | 'notes';

function UserDetail({ user }: { user: SampleUser }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<UserTab>('account');
    const supplier = sampleSuppliers.find((row) => row.userId === user.id);
    const broker = sampleBrokers.find((row) => row.userId === user.id);
    const shops = sampleShops.filter(
        (shop) =>
            shop.ownerUserId === user.id ||
            shop.managerUserIds.includes(user.id),
    );
    const orders = sampleOrders.filter((row) => row.customerId === user.id);
    const userTxns = transactions.filter((row) =>
        orders.some((order) => order.id === row.orderId),
    );
    const written = reviews.filter((row) => row.authorId === user.id);
    const reports = moderationCases.filter((row) => row.accountId === user.id);
    const support = tickets.filter((row) => row.userId === user.id);
    const application = verificationApplications.find(
        (row) =>
            (row.applicant.kind === 'user' && row.applicant.id === user.id) ||
            (supplier &&
                row.applicant.kind === 'supplier' &&
                row.applicant.id === supplier.id) ||
            (broker &&
                row.applicant.kind === 'broker' &&
                row.applicant.id === broker.id),
    );

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('users')}
                backLabel="All users"
                title={user.name}
                reference={user.id}
                subtitle={`Joined ${day(user.joined)}`}
                media={<Initials name={user.name} size="lg" />}
                statuses={
                    <>
                        <Status value={user.status} />
                        <Status value={user.verification} />
                        {user.roles.map((role) => (
                            <Pill key={role} tone="blue">
                                {roleLabel[role]}
                            </Pill>
                        ))}
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label="Manage roles"
                            description="Add or remove selling and broker access. Customer access cannot be removed."
                        />
                        {user.status === 'active' ? (
                            <>
                                <ActionButton
                                    label="Restrict"
                                    description="Keeps the account but blocks chosen actions, such as reviews or payouts."
                                />
                                <ActionButton
                                    label="Suspend"
                                    variant="danger"
                                    danger
                                    description="Signs the person out and hides their shops and listings until restored."
                                />
                            </>
                        ) : (
                            <ActionButton
                                label="Restore account"
                                variant="primary"
                                description="Lifts the restriction or suspension."
                            />
                        )}
                        {user.status === 'deletion_requested' && (
                            <ActionButton
                                label="Review deletion request"
                                description="Check for open orders, balances or disputes before the account is deleted."
                            />
                        )}
                    </>
                }
            />
            {user.statusReason && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <strong>Why:</strong> {user.statusReason}
                </p>
            )}
            <Tabs
                label="User record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'account', label: 'Account' },
                    {
                        id: 'business',
                        label: 'Shops and roles',
                        count: shops.length,
                    },
                    { id: 'orders', label: 'Orders', count: orders.length },
                    {
                        id: 'money',
                        label: 'Transactions',
                        count: userTxns.length,
                    },
                    { id: 'reviews', label: 'Reviews', count: written.length },
                    { id: 'reports', label: 'Reports', count: reports.length },
                    { id: 'support', label: 'Support', count: support.length },
                    { id: 'notes', label: 'Notes and activity' },
                ]}
            />
            {tab === 'account' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Personal and account information">
                        <Facts
                            columns="sm:grid-cols-2"
                            items={[
                                ['Full name', user.name],
                                ['Email', user.email],
                                ['Phone', user.phone],
                                [
                                    'Town',
                                    `${user.town} (${townByName(user.town).region})`,
                                ],
                                ['Joined', day(user.joined)],
                                ['Last active', when(user.lastActive)],
                                ['Password', 'Never shown'],
                                [
                                    'Saved payment details',
                                    'Only the last digits are kept',
                                ],
                            ]}
                        />
                    </Block>
                    <Block title="Verification">
                        {application ? (
                            <div className="space-y-2 text-sm">
                                <p>
                                    <Ref
                                        to="verification"
                                        id={application.id}
                                    />{' '}
                                    · {application.type}
                                </p>
                                <Status value={application.status} />
                                <p className="text-muted-ink">
                                    Submitted {day(application.submitted)}
                                </p>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-ink">
                                No verification application. Shoppers do not
                                need one.
                            </p>
                        )}
                        <div className="mt-4">
                            <ActionButton
                                label="Change verification status"
                                description="Badges are given by a reviewer, never by sales figures."
                            />
                        </div>
                    </Block>
                </div>
            )}
            {tab === 'business' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Supplier participation">
                        {supplier ? (
                            <p className="text-sm">
                                Owns{' '}
                                <Ref to="suppliers" id={supplier.id}>
                                    {supplier.business}
                                </Ref>{' '}
                                · <Status value={supplier.status} />
                            </p>
                        ) : (
                            <p className="text-sm text-muted-ink">
                                Not a supplier.
                            </p>
                        )}
                    </Block>
                    <Block title="Broker participation">
                        {broker ? (
                            <p className="text-sm">
                                Runs{' '}
                                <Ref to="brokers" id={broker.id}>
                                    {broker.shopName}
                                </Ref>{' '}
                                · <Status value={broker.status} />
                            </p>
                        ) : (
                            <p className="text-sm text-muted-ink">
                                Not a broker.
                            </p>
                        )}
                    </Block>
                    <Block title="Shops">
                        {shops.length === 0 ? (
                            <p className="text-sm text-muted-ink">No shops.</p>
                        ) : (
                            <ul className="divide-y divide-line text-sm">
                                {shops.map((shop) => (
                                    <li key={shop.id} className="py-2">
                                        <Ref to="shops" id={shop.id}>
                                            {shop.name}
                                        </Ref>{' '}
                                        ·{' '}
                                        {shop.ownerUserId === user.id
                                            ? 'Owner'
                                            : 'Delegated manager'}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Block>
                </div>
            )}
            {tab === 'orders' && <OrderList orders={orders} />}
            {tab === 'money' && <TransactionList rows={userTxns} />}
            {tab === 'reviews' && (
                <ReviewList rows={written} empty="No reviews written." />
            )}
            {tab === 'reports' && (
                <Block title="Reports and complaints">
                    {reports.length === 0 ? (
                        <p className="text-sm text-muted-ink">No reports.</p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {reports.map((row) => (
                                <li key={row.id} className="py-2">
                                    <Ref to="moderation" id={row.id} /> ·{' '}
                                    {row.reason} · <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
            {tab === 'support' && (
                <Block title="Support history">
                    {support.length === 0 ? (
                        <p className="text-sm text-muted-ink">No tickets.</p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {support.map((row) => (
                                <li key={row.id} className="py-2">
                                    <Ref to="support" id={row.id} /> ·{' '}
                                    {row.subject} ·{' '}
                                    <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
            {tab === 'notes' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Administrative notes">
                        {user.notes.length === 0 ? (
                            <p className="text-sm text-muted-ink">No notes.</p>
                        ) : (
                            <ul className="list-disc space-y-1 pl-5 text-sm">
                                {user.notes.map((note) => (
                                    <li key={note}>{note}</li>
                                ))}
                            </ul>
                        )}
                        <div className="mt-3">
                            <ActionButton
                                label="Add a note"
                                needsReason={false}
                                description="Notes are only seen by administrators."
                            />
                        </div>
                    </Block>
                    <Block title="Account activity">
                        <Timeline
                            events={[
                                {
                                    at: user.joined,
                                    text: 'Created the account',
                                    by: user.name,
                                },
                                ...orders.slice(0, 3).map((order) => ({
                                    at: order.placed,
                                    text: `Placed ${order.id}`,
                                    by: user.name,
                                })),
                                {
                                    at: user.lastActive,
                                    text: 'Last signed in',
                                    by: user.name,
                                },
                            ]}
                        />
                    </Block>
                </div>
            )}
        </div>
    );
}

function ReviewList({ rows, empty }: { rows: typeof reviews; empty: string }) {
    if (rows.length === 0) {
        return <NotYet>{empty}</NotYet>;
    }

    return (
        <ul className="space-y-2">
            {rows.map((row) => (
                <li
                    key={row.id}
                    className="rounded-xl border border-line bg-white p-3 text-sm"
                >
                    <p className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-0.5 font-semibold">
                            <Star
                                aria-hidden="true"
                                className="h-4 w-4 fill-amber-400 text-amber-400"
                            />
                            {row.rating}
                        </span>
                        <Ref to="reviews" id={row.id} />
                        {row.reported && <Pill tone="red">Reported</Pill>}
                        <span className="ml-auto text-xs text-muted-ink">
                            {day(row.at)}
                        </span>
                    </p>
                    <p className="mt-1">{row.text}</p>
                    <p className="mt-1 text-xs text-muted-ink">
                        {nameOfUser(row.authorId)} ·{' '}
                        {row.productId
                            ? productById(row.productId)?.name
                            : shopById(row.shopId)?.name}
                    </p>
                </li>
            ))}
        </ul>
    );
}

/* ------------------------------------------------------------ suppliers */

function supplierStats(supplier: SampleSupplier) {
    const orders = sampleOrders.filter((row) => row.supplierId === supplier.id);
    const sold = orders.filter(
        (row) => row.payment !== 'unpaid' && row.payment !== 'failed',
    );
    const done = sold.filter((row) => row.status === 'delivered');
    const cancelled = orders.filter((row) => row.status === 'cancelled');
    const shopReviews = reviews.filter((row) =>
        sampleProducts.some(
            (product) =>
                product.id === row.productId &&
                product.supplierId === supplier.id,
        ),
    );

    return {
        orders,
        sales: sumMoney(
            sold.map(
                (row) =>
                    row.goods -
                    (row.discountFundedBy === 'supplier' ? row.discount : 0),
            ),
        ),
        brokerSales: sumMoney(
            sold.filter((row) => row.brokerId).map((row) => row.goods),
        ),
        fulfilment: sold.length
            ? Math.round((done.length / sold.length) * 100)
            : 0,
        cancellation: orders.length
            ? Math.round((cancelled.length / orders.length) * 100)
            : 0,
        lateDeliveries: orders.filter((row) => row.overdue).length,
        rating: shopReviews.length
            ? Math.round(
                  (shopReviews.reduce((sum, row) => sum + row.rating, 0) /
                      shopReviews.length) *
                      10,
              ) / 10
            : null,
        products: sampleProducts.filter(
            (row) => row.supplierId === supplier.id,
        ),
        activeBrokers: partnerships.filter(
            (row) => row.supplierId === supplier.id && row.status === 'active',
        ).length,
        owed: sumMoney(
            settlements
                .filter(
                    (row) =>
                        row.beneficiary.id === supplier.id &&
                        [
                            'pending',
                            'awaiting_eligibility',
                            'available',
                            'on_hold',
                        ].includes(row.status),
                )
                .map((row) => row.amount),
        ),
        compliance: sampleProducts.filter(
            (row) =>
                row.supplierId === supplier.id &&
                ['restricted', 'changes_requested'].includes(row.moderation),
        ).length,
    };
}

export function Suppliers({ record }: ModuleProps) {
    const { go } = useCentre();
    const supplier = record ? supplierById(record) : undefined;

    if (supplier) {
        return <SupplierDetail supplier={supplier} />;
    }

    const rows = sampleSuppliers.map((row) => ({
        row,
        stats: supplierStats(row),
    }));

    return (
        <div className="space-y-5">
            <PageIntro
                title="Suppliers"
                description="Businesses that own products and stock. Selling access for real accounts is turned on from Users."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 lg:grid-cols-4">
                <Figure label="Suppliers" value={sampleSuppliers.length} />
                <Figure
                    label="Waiting for verification"
                    value={
                        sampleSuppliers.filter((row) =>
                            ['pending', 'more_info', 'unverified'].includes(
                                row.verification,
                            ),
                        ).length
                    }
                    tone="warn"
                    onClick={() => go('verification')}
                />
                <Figure
                    label="Restricted or suspended"
                    value={
                        sampleSuppliers.filter((row) =>
                            ['restricted', 'suspended'].includes(row.status),
                        ).length
                    }
                    tone="bad"
                />
                <Figure
                    label="Sales through brokers"
                    value={short(
                        sumMoney(rows.map((item) => item.stats.brokerSales)),
                    )}
                    note="Supplier prices of broker-sold goods"
                />
            </Grid>
            <DataTable
                rows={rows}
                rowKey={(item) => item.row.id}
                onOpen={(item) => go('suppliers', item.row.id)}
                search={(item) =>
                    `${item.row.business} ${item.row.id} ${nameOfUser(item.row.userId)} ${item.row.town}`
                }
                searchLabel="Business, owner or SUP-…"
                exportName="suppliers-sample"
                filters={[
                    {
                        id: 'verification',
                        label: 'Verification',
                        options: verificationOptions,
                        test: (item, value) => item.row.verification === value,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'active',
                            'applied',
                            'restricted',
                            'suspended',
                        ].map((value) => ({
                            value,
                            label:
                                value.charAt(0).toUpperCase() + value.slice(1),
                        })),
                        test: (item, value) => item.row.status === value,
                    },
                    {
                        id: 'region',
                        label: 'Region',
                        options: regionOptions,
                        test: (item, value) =>
                            townByName(item.row.town).region === value,
                    },
                ]}
                columns={[
                    {
                        id: 'name',
                        header: 'Supplier',
                        cell: ({ row }) => (
                            <span className="flex items-center gap-2.5">
                                <Initials
                                    name={row.business}
                                    size="sm"
                                    square
                                />
                                <span className="min-w-0">
                                    <span className="block truncate font-medium">
                                        {row.business}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {row.id} · {nameOfUser(row.userId)}
                                    </span>
                                </span>
                            </span>
                        ),
                        sort: ({ row }) => row.business,
                        csv: ({ row }) => row.business,
                    },
                    {
                        id: 'town',
                        header: 'Location',
                        cell: ({ row }) => row.town,
                        sort: ({ row }) => row.town,
                        csv: ({ row }) => row.town,
                        wide: true,
                    },
                    {
                        id: 'verification',
                        header: 'Verification',
                        cell: ({ row }) => <Status value={row.verification} />,
                        csv: ({ row }) => row.verification,
                    },
                    {
                        id: 'products',
                        header: 'Products',
                        cell: ({ stats }) => stats.products.length,
                        sort: ({ stats }) => stats.products.length,
                        csv: ({ stats }) => stats.products.length,
                    },
                    {
                        id: 'brokers',
                        header: 'Brokers',
                        cell: ({ stats }) => stats.activeBrokers,
                        sort: ({ stats }) => stats.activeBrokers,
                        csv: ({ stats }) => stats.activeBrokers,
                        wide: true,
                    },
                    {
                        id: 'orders',
                        header: 'Orders',
                        cell: ({ stats }) => stats.orders.length,
                        sort: ({ stats }) => stats.orders.length,
                        csv: ({ stats }) => stats.orders.length,
                    },
                    {
                        id: 'sales',
                        header: 'Sales',
                        cell: ({ stats }) => (
                            <span className="font-semibold whitespace-nowrap">
                                {short(stats.sales)}
                            </span>
                        ),
                        sort: ({ stats }) => stats.sales,
                        csv: ({ stats }) => stats.sales,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: ({ row }) => <Status value={row.status} />,
                        csv: ({ row }) => row.status,
                    },
                ]}
                mobile={({ row, stats }) => (
                    <CardLine
                        media={<Initials name={row.business} square />}
                        title={row.business}
                        meta={`${row.id} · ${row.town} · ${stats.products.length} products`}
                        right={short(stats.sales)}
                        badges={
                            <>
                                <Status value={row.status} />
                                <Status value={row.verification} />
                            </>
                        }
                    />
                )}
                initialSort={{ id: 'sales', dir: 'desc' }}
            />
        </div>
    );
}

type SupplierTab =
    | 'overview'
    | 'business'
    | 'documents'
    | 'products'
    | 'inventory'
    | 'orders'
    | 'deliveries'
    | 'brokers'
    | 'money'
    | 'reviews'
    | 'reports'
    | 'notes';

function SupplierDetail({ supplier }: { supplier: SampleSupplier }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<SupplierTab>('overview');
    const stats = supplierStats(supplier);
    const shop = shopOfSupplier(supplier.id);
    const links = partnerships.filter((row) => row.supplierId === supplier.id);
    const application = verificationApplications.find(
        (row) =>
            row.applicant.kind === 'supplier' &&
            row.applicant.id === supplier.id,
    );
    const owed = settlements.filter(
        (row) => row.beneficiary.id === supplier.id,
    );
    const supplierPayouts = payouts.filter(
        (row) => row.beneficiary.id === supplier.id,
    );
    const supplierDeliveries = deliveries.filter(
        (row) => row.supplierId === supplier.id,
    );
    const supplierReviews = reviews.filter((row) =>
        stats.products.some((product) => product.id === row.productId),
    );
    const supplierDisputes = disputes.filter((row) =>
        stats.orders.some((order) => order.id === row.orderId),
    );

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('suppliers')}
                backLabel="All suppliers"
                title={supplier.business}
                reference={supplier.id}
                subtitle={`${supplier.town} · since ${day(supplier.since)}`}
                media={<Initials name={supplier.business} size="lg" square />}
                statuses={
                    <>
                        <Status value={supplier.status} />
                        <Status value={supplier.verification} />
                        <Pill tone="grey">
                            {supplier.entity === 'registered_business'
                                ? 'Registered business'
                                : 'Individual trader'}
                        </Pill>
                    </>
                }
                actions={
                    <>
                        {supplier.verification !== 'verified' && (
                            <ActionButton
                                label="Review verification"
                                variant="primary"
                                needsReason={false}
                                description="Opens the application and its documents."
                            />
                        )}
                        <ActionButton
                            label="Restrict products"
                            description="Hides chosen products. The shop and account stay open."
                        />
                        <ActionButton
                            label="Restrict shop"
                            description="Hides the shop from the marketplace. The account can still sign in and see orders."
                        />
                        {supplier.status === 'suspended' ? (
                            <ActionButton
                                label="Restore account"
                                variant="primary"
                            />
                        ) : (
                            <ActionButton
                                label="Suspend account"
                                variant="danger"
                                danger
                                description="Signs the owner out and hides the shop and every product, including broker listings of them."
                            />
                        )}
                    </>
                }
            />
            <Tabs
                label="Supplier record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'overview', label: 'Overview' },
                    { id: 'business', label: 'Business' },
                    { id: 'documents', label: 'Documents' },
                    {
                        id: 'products',
                        label: 'Products',
                        count: stats.products.length,
                    },
                    { id: 'inventory', label: 'Inventory' },
                    {
                        id: 'orders',
                        label: 'Orders',
                        count: stats.orders.length,
                    },
                    {
                        id: 'deliveries',
                        label: 'Deliveries',
                        count: supplierDeliveries.length,
                    },
                    { id: 'brokers', label: 'Brokers', count: links.length },
                    { id: 'money', label: 'Settlements and payouts' },
                    {
                        id: 'reviews',
                        label: 'Reviews',
                        count: supplierReviews.length,
                    },
                    {
                        id: 'reports',
                        label: 'Reports and disputes',
                        count: supplierDisputes.length,
                    },
                    { id: 'notes', label: 'Notes and activity' },
                ]}
            />
            {tab === 'overview' && (
                <>
                    <Grid className="grid-cols-2 lg:grid-cols-4">
                        <Figure
                            label="Orders fulfilled"
                            value={`${stats.fulfilment}%`}
                            note="Paid orders delivered"
                        />
                        <Figure
                            label="Average processing"
                            value={`${supplier.processingHours} h`}
                            note="From payment to dispatch"
                            tone={
                                supplier.processingHours > 36
                                    ? 'warn'
                                    : 'default'
                            }
                        />
                        <Figure
                            label="Cancellation rate"
                            value={`${stats.cancellation}%`}
                            tone={stats.cancellation > 15 ? 'warn' : 'default'}
                        />
                        <Figure
                            label="Late deliveries"
                            value={stats.lateDeliveries}
                            tone={stats.lateDeliveries > 0 ? 'warn' : 'default'}
                        />
                        <Figure
                            label="Customer rating"
                            value={stats.rating ?? '—'}
                            note={`${supplierReviews.length} reviews`}
                        />
                        <Figure label="Sales" value={short(stats.sales)} />
                        <Figure
                            label="Through brokers"
                            value={short(stats.brokerSales)}
                            note="Supplier price only; markup is the broker’s"
                        />
                        <Figure
                            label="Owed to this supplier"
                            value={short(stats.owed)}
                            note="Not yet paid out"
                        />
                    </Grid>
                    <Block title="Compliance">
                        <p className="text-sm">
                            {stats.compliance === 0
                                ? 'No product compliance issues.'
                                : `${stats.compliance} product${stats.compliance === 1 ? ' is' : 's are'} restricted or waiting for changes.`}
                        </p>
                    </Block>
                </>
            )}
            {tab === 'business' && (
                <Block title="Business information">
                    <Facts
                        items={[
                            ['Business name', supplier.business],
                            [
                                'Owner',
                                <Ref key="o" to="users" id={supplier.userId}>
                                    {nameOfUser(supplier.userId)}
                                </Ref>,
                            ],
                            [
                                'Type',
                                supplier.entity === 'registered_business'
                                    ? 'Registered business'
                                    : 'Individual trader',
                            ],
                            ['Main category', categoryNames[supplier.category]],
                            [
                                'Location',
                                `${supplier.town}, ${townByName(supplier.town).district}`,
                            ],
                            [
                                'Shop',
                                shop ? (
                                    <Ref key="s" to="shops" id={shop.id}>
                                        {shop.name}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            ['Delivery', 'Arranged by the supplier'],
                            ['Selling since', day(supplier.since)],
                        ]}
                    />
                </Block>
            )}
            {tab === 'documents' && (
                <Block title="Verification documents">
                    {application ? (
                        <ApplicationDocs application={application} />
                    ) : (
                        <p className="text-sm text-muted-ink">
                            No application on file.
                        </p>
                    )}
                </Block>
            )}
            {tab === 'products' && <ProductList products={stats.products} />}
            {tab === 'inventory' && (
                <Block title="Stock, counted once">
                    <InventoryRows products={stats.products} />
                </Block>
            )}
            {tab === 'orders' && <OrderList orders={stats.orders} />}
            {tab === 'deliveries' && (
                <Block title="Deliveries">
                    <ul className="divide-y divide-line text-sm">
                        {supplierDeliveries.slice(0, 12).map((row) => (
                            <li
                                key={row.id}
                                className="flex flex-wrap items-center gap-2 py-2"
                            >
                                <Ref to="deliveries" id={row.id} />
                                <span className="text-muted-ink">
                                    to {row.destination}
                                </span>
                                <Status value={row.status} />
                            </li>
                        ))}
                    </ul>
                </Block>
            )}
            {tab === 'brokers' && <PartnershipTable rows={links} />}
            {tab === 'money' && (
                <div className="space-y-5">
                    <Block title="Settlements">
                        <SettlementList rows={owed} />
                    </Block>
                    <Block title="Payouts">
                        <PayoutList rows={supplierPayouts} />
                    </Block>
                </div>
            )}
            {tab === 'reviews' && (
                <ReviewList rows={supplierReviews} empty="No reviews yet." />
            )}
            {tab === 'reports' && (
                <Block title="Disputes on this supplier’s orders">
                    {supplierDisputes.length === 0 ? (
                        <p className="text-sm text-muted-ink">No disputes.</p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {supplierDisputes.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 py-2"
                                >
                                    <Ref to="disputes" id={row.id} />
                                    {row.category}
                                    <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="mt-3">
                        <ActionButton
                            label="Open an investigation"
                            description="Starts a case that groups complaints about this supplier."
                        />
                    </div>
                </Block>
            )}
            {tab === 'notes' && (
                <Block title="Activity history">
                    <Timeline
                        events={[
                            {
                                at: supplier.since,
                                text: 'Applied to sell',
                                by: nameOfUser(supplier.userId),
                            },
                            ...(application?.history ?? []),
                            ...links.map((row) => ({
                                at: row.started,
                                text: `Partnership with ${nameOfBroker(row.brokerId)} (${row.status})`,
                                by: 'System',
                            })),
                        ].sort((a, b) => a.at.localeCompare(b.at))}
                    />
                </Block>
            )}
        </div>
    );
}

function InventoryRows({ products }: { products: typeof sampleProducts }) {
    return (
        <ul className="divide-y divide-line text-sm">
            {products.map((product) => {
                const reserved = reservedOf(product.id);
                const listings = brokerListings.filter(
                    (row) =>
                        row.productId === product.id && row.status === 'active',
                ).length;

                return (
                    <li
                        key={product.id}
                        className="flex flex-wrap items-center gap-3 py-2"
                    >
                        <ProductThumb product={product} size="h-9 w-9" />
                        <Ref to="inventory" id={product.id}>
                            {product.name}
                        </Ref>
                        <span className="text-muted-ink">
                            {product.stock} total · {reserved} reserved ·{' '}
                            {Math.max(product.stock - reserved, 0)} available
                        </span>
                        {listings > 0 && (
                            <Pill tone="blue">
                                Shared with {listings} broker listing
                                {listings === 1 ? '' : 's'}
                            </Pill>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

/* --------------------------------------------------------------- brokers */

function brokerStats(broker: SampleBroker) {
    const orders = sampleOrders.filter((row) => row.brokerId === broker.id);
    const sold = orders.filter((row) =>
        ['paid', 'partially_refunded'].includes(row.payment),
    );

    return {
        orders,
        markup: sumMoney(
            sold.map((row) => row.brokerShare - row.refundSplit.broker),
        ),
        gmv: sumMoney(sold.map((row) => row.goods + row.markup)),
        supplierEarnings: sumMoney(sold.map((row) => row.goods)),
        listings: brokerListings.filter((row) => row.brokerId === broker.id),
        links: partnerships.filter((row) => row.brokerId === broker.id),
    };
}

export function Brokers({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'brokers' | 'links' | 'delegations'>(
        'brokers',
    );

    if (record?.startsWith('BRK-')) {
        const broker = brokerById(record);
        if (broker) {
            return <BrokerDetail broker={broker} />;
        }
    }
    if (record?.startsWith('REL-')) {
        const link = partnerships.find((row) => row.id === record);
        if (link) {
            return <PartnershipDetail link={link} />;
        }
    }
    if (record?.startsWith('DLG-')) {
        const delegation = delegations.find((row) => row.id === record);
        if (delegation) {
            return <DelegationDetail delegation={delegation} />;
        }
    }

    const rows = sampleBrokers.map((row) => ({ row, stats: brokerStats(row) }));

    return (
        <div className="space-y-5">
            <PageIntro
                title="Brokers"
                description="Brokers sell suppliers’ products at an agreed markup, and some help suppliers run their business."
                tag="sample"
            />
            <SampleNotice />
            <Tabs
                label="Brokers"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'brokers',
                        label: 'Brokers',
                        count: sampleBrokers.length,
                    },
                    {
                        id: 'links',
                        label: 'Supplier partnerships',
                        count: partnerships.length,
                    },
                    {
                        id: 'delegations',
                        label: 'Delegated management',
                        count: delegations.length,
                    },
                ]}
            />
            {tab === 'brokers' && (
                <DataTable
                    rows={rows}
                    rowKey={(item) => item.row.id}
                    onOpen={(item) => go('brokers', item.row.id)}
                    search={(item) =>
                        `${item.row.shopName} ${item.row.id} ${nameOfUser(item.row.userId)}`
                    }
                    searchLabel="Shop, broker or BRK-…"
                    exportName="brokers-sample"
                    filters={[
                        {
                            id: 'verification',
                            label: 'Verification',
                            options: verificationOptions,
                            test: (item, value) =>
                                item.row.verification === value,
                        },
                        {
                            id: 'status',
                            label: 'Status',
                            options: ['active', 'applied', 'suspended'].map(
                                (value) => ({
                                    value,
                                    label:
                                        value.charAt(0).toUpperCase() +
                                        value.slice(1),
                                }),
                            ),
                            test: (item, value) => item.row.status === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'name',
                            header: 'Broker',
                            cell: ({ row }) => (
                                <span className="flex items-center gap-2.5">
                                    <Initials name={row.shopName} size="sm" />
                                    <span className="min-w-0">
                                        <span className="block truncate font-medium">
                                            {row.shopName}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {row.id} · {nameOfUser(row.userId)}
                                        </span>
                                    </span>
                                </span>
                            ),
                            sort: ({ row }) => row.shopName,
                            csv: ({ row }) => row.shopName,
                        },
                        {
                            id: 'verification',
                            header: 'Verification',
                            cell: ({ row }) => (
                                <Status value={row.verification} />
                            ),
                            csv: ({ row }) => row.verification,
                        },
                        {
                            id: 'suppliers',
                            header: 'Suppliers',
                            cell: ({ stats }) =>
                                stats.links.filter(
                                    (link) => link.status === 'active',
                                ).length,
                            sort: ({ stats }) => stats.links.length,
                            csv: ({ stats }) => stats.links.length,
                        },
                        {
                            id: 'listings',
                            header: 'Products promoted',
                            cell: ({ stats }) =>
                                stats.listings.filter(
                                    (row) => row.status === 'active',
                                ).length,
                            csv: ({ stats }) => stats.listings.length,
                            wide: true,
                        },
                        {
                            id: 'orders',
                            header: 'Orders',
                            cell: ({ stats }) => stats.orders.length,
                            sort: ({ stats }) => stats.orders.length,
                            csv: ({ stats }) => stats.orders.length,
                        },
                        {
                            id: 'markup',
                            header: 'Markup earned',
                            cell: ({ stats }) => (
                                <span className="font-semibold">
                                    {short(stats.markup)}
                                </span>
                            ),
                            sort: ({ stats }) => stats.markup,
                            csv: ({ stats }) => stats.markup,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: ({ row }) => <Status value={row.status} />,
                            csv: ({ row }) => row.status,
                        },
                    ]}
                    mobile={({ row, stats }) => (
                        <CardLine
                            media={<Initials name={row.shopName} />}
                            title={row.shopName}
                            meta={`${row.id} · ${stats.orders.length} orders`}
                            right={short(stats.markup)}
                            badges={
                                <>
                                    <Status value={row.status} />
                                    <Status value={row.verification} />
                                </>
                            }
                        />
                    )}
                    initialSort={{ id: 'markup', dir: 'desc' }}
                />
            )}
            {tab === 'links' && (
                <PartnershipTable rows={partnerships} withFilters />
            )}
            {tab === 'delegations' && <DelegationTable />}
        </div>
    );
}

function PartnershipTable({
    rows,
    withFilters = false,
}: {
    rows: typeof partnerships;
    withFilters?: boolean;
}) {
    const { go } = useCentre();

    return (
        <DataTable
            rows={rows}
            rowKey={(row) => row.id}
            onOpen={(row) => go('brokers', row.id)}
            search={
                withFilters
                    ? (row) =>
                          `${row.id} ${nameOfSupplier(row.supplierId)} ${nameOfBroker(row.brokerId)}`
                    : undefined
            }
            searchLabel="Supplier, broker or REL-…"
            exportName={withFilters ? 'partnerships-sample' : undefined}
            filters={
                withFilters
                    ? [
                          {
                              id: 'status',
                              label: 'Status',
                              options: [
                                  'pending',
                                  'active',
                                  'rejected',
                                  'suspended',
                                  'terminated',
                              ].map((value) => ({
                                  value,
                                  label:
                                      value.charAt(0).toUpperCase() +
                                      value.slice(1),
                              })),
                              test: (row, value) => row.status === value,
                          },
                      ]
                    : []
            }
            pageSize={10}
            empty="No partnerships."
            columns={[
                {
                    id: 'id',
                    header: 'Reference',
                    cell: (row) => <Ref to="brokers" id={row.id} />,
                    csv: (row) => row.id,
                },
                {
                    id: 'supplier',
                    header: 'Supplier',
                    cell: (row) => nameOfSupplier(row.supplierId),
                    sort: (row) => nameOfSupplier(row.supplierId),
                    csv: (row) => nameOfSupplier(row.supplierId),
                },
                {
                    id: 'broker',
                    header: 'Broker',
                    cell: (row) => nameOfBroker(row.brokerId),
                    sort: (row) => nameOfBroker(row.brokerId),
                    csv: (row) => nameOfBroker(row.brokerId),
                },
                {
                    id: 'products',
                    header: 'Products',
                    cell: (row) =>
                        brokerListings.filter(
                            (listing) =>
                                listing.brokerId === row.brokerId &&
                                productById(listing.productId)?.supplierId ===
                                    row.supplierId,
                        ).length,
                },
                {
                    id: 'markup',
                    header: 'Markup limit',
                    cell: (row) => `${Math.round(row.maxMarkup * 100)}%`,
                    csv: (row) => row.maxMarkup,
                },
                {
                    id: 'sales',
                    header: 'Sales generated',
                    cell: (row) =>
                        short(
                            sumMoney(
                                sampleOrders
                                    .filter(
                                        (order) =>
                                            order.brokerId === row.brokerId &&
                                            order.supplierId ===
                                                row.supplierId &&
                                            order.payment === 'paid',
                                    )
                                    .map((order) => order.goods + order.markup),
                            ),
                        ),
                    wide: true,
                },
                {
                    id: 'since',
                    header: 'Started',
                    cell: (row) => day(row.started),
                    sort: (row) => row.started,
                    wide: true,
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => <Status value={row.status} />,
                    csv: (row) => row.status,
                },
            ]}
            mobile={(row) => (
                <CardLine
                    title={`${nameOfBroker(row.brokerId)} → ${nameOfSupplier(row.supplierId)}`}
                    meta={`${row.id} · limit ${Math.round(row.maxMarkup * 100)}%`}
                    badges={<Status value={row.status} />}
                />
            )}
        />
    );
}

function DelegationTable() {
    const { go } = useCentre();

    return (
        <div className="space-y-3">
            <p className="text-sm text-muted-ink">
                The business owner keeps ownership. A delegated manager only
                gets the permissions listed, and the owner can revoke them.
            </p>
            <DataTable
                rows={delegations}
                rowKey={(row) => row.id}
                onOpen={(row) => go('brokers', row.id)}
                columns={[
                    {
                        id: 'id',
                        header: 'Reference',
                        cell: (row) => <Ref to="brokers" id={row.id} />,
                    },
                    {
                        id: 'owner',
                        header: 'Business owner',
                        cell: (row) => nameOfSupplier(row.supplierId),
                    },
                    {
                        id: 'manager',
                        header: 'Delegated manager',
                        cell: (row) => nameOfUser(row.managerUserId),
                    },
                    {
                        id: 'perms',
                        header: 'Permissions',
                        cell: (row) => row.permissions.join(', '),
                        wide: true,
                    },
                    {
                        id: 'date',
                        header: 'Granted',
                        cell: (row) => day(row.granted),
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => <Status value={row.status} />,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={`${nameOfUser(row.managerUserId)} manages ${nameOfSupplier(row.supplierId)}`}
                        meta={`${row.id} · ${row.permissions.length} permissions`}
                        badges={<Status value={row.status} />}
                    />
                )}
            />
        </div>
    );
}

type BrokerTab =
    | 'profile'
    | 'own'
    | 'listings'
    | 'links'
    | 'orders'
    | 'money'
    | 'reviews'
    | 'disputes';

function BrokerDetail({ broker }: { broker: SampleBroker }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<BrokerTab>('profile');
    const stats = brokerStats(broker);
    const shop = shopOfBroker(broker.id);
    const ownSupplier = shop?.supplierId
        ? supplierById(shop.supplierId)
        : undefined;
    const ownProducts = ownSupplier
        ? sampleProducts.filter((row) => row.supplierId === ownSupplier.id)
        : [];
    const brokerSettlements = settlements.filter(
        (row) =>
            row.beneficiary.kind === 'broker' &&
            row.beneficiary.id === broker.id,
    );
    const brokerReviews = reviews.filter((row) => row.shopId === shop?.id);
    const brokerDisputes = disputes.filter((row) =>
        stats.orders.some((order) => order.id === row.orderId),
    );
    const violations = stats.listings.filter((row) => row.violation);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('brokers')}
                backLabel="All brokers"
                title={broker.shopName}
                reference={broker.id}
                subtitle={`${nameOfUser(broker.userId)} · ${broker.town}`}
                media={<Initials name={broker.shopName} size="lg" />}
                statuses={
                    <>
                        <Status value={broker.status} />
                        <Status value={broker.verification} />
                        {ownSupplier && (
                            <Pill tone="blue">Also sells own products</Pill>
                        )}
                        {violations.length > 0 && (
                            <Pill tone="red">
                                {violations.length} markup violations
                            </Pill>
                        )}
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label="Pause broker listings"
                            description="Hides this broker’s listings. Suppliers’ own listings stay live."
                        />
                        {broker.status === 'suspended' ? (
                            <ActionButton
                                label="Restore broker"
                                variant="primary"
                            />
                        ) : (
                            <ActionButton
                                label="Suspend broker"
                                variant="danger"
                                danger
                                description="Hides the broker’s shop and listings and pauses payouts."
                            />
                        )}
                    </>
                }
            />
            <Grid className="grid-cols-2 lg:grid-cols-4">
                <Figure label="Orders generated" value={stats.orders.length} />
                <Figure
                    label="Sales value"
                    value={short(stats.gmv)}
                    note="What customers paid for goods"
                />
                <Figure
                    label="Earned for suppliers"
                    value={short(stats.supplierEarnings)}
                />
                <Figure
                    label="Gross markup earned"
                    value={short(stats.markup)}
                    note="The broker’s own money"
                />
            </Grid>
            <Tabs
                label="Broker record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'profile', label: 'Profile' },
                    ...(ownSupplier
                        ? [
                              {
                                  id: 'own' as const,
                                  label: 'Own products',
                                  count: ownProducts.length,
                              },
                          ]
                        : []),
                    {
                        id: 'listings',
                        label: 'Supplier products',
                        count: stats.listings.length,
                    },
                    {
                        id: 'links',
                        label: 'Partnerships',
                        count: stats.links.length,
                    },
                    {
                        id: 'orders',
                        label: 'Orders',
                        count: stats.orders.length,
                    },
                    { id: 'money', label: 'Markup and settlements' },
                    {
                        id: 'reviews',
                        label: 'Reviews',
                        count: brokerReviews.length,
                    },
                    {
                        id: 'disputes',
                        label: 'Disputes',
                        count: brokerDisputes.length,
                    },
                ]}
            />
            {tab === 'profile' && (
                <Block title="Broker profile">
                    <Facts
                        items={[
                            [
                                'Broker',
                                <Ref key="u" to="users" id={broker.userId}>
                                    {nameOfUser(broker.userId)}
                                </Ref>,
                            ],
                            [
                                'Storefront',
                                shop ? (
                                    <Ref key="s" to="shops" id={shop.id}>
                                        {shop.name}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            ['Location', broker.town],
                            ['Broker since', day(broker.since)],
                            [
                                'Own supplier business',
                                ownSupplier ? (
                                    <Ref
                                        key="o"
                                        to="suppliers"
                                        id={ownSupplier.id}
                                    >
                                        {ownSupplier.business}
                                    </Ref>
                                ) : (
                                    'None'
                                ),
                            ],
                            [
                                'Delegated access',
                                delegations
                                    .filter(
                                        (row) =>
                                            row.managerUserId === broker.userId,
                                    )
                                    .map((row) =>
                                        nameOfSupplier(row.supplierId),
                                    )
                                    .join(', ') || 'None',
                            ],
                        ]}
                    />
                </Block>
            )}
            {tab === 'own' && <ProductList products={ownProducts} />}
            {tab === 'listings' && <ListingTable listings={stats.listings} />}
            {tab === 'links' && <PartnershipTable rows={stats.links} />}
            {tab === 'orders' && <OrderList orders={stats.orders} />}
            {tab === 'money' && (
                <div className="space-y-5">
                    <SettlementList rows={brokerSettlements} />
                    <PayoutList
                        rows={payouts.filter(
                            (row) =>
                                row.beneficiary.kind === 'broker' &&
                                row.beneficiary.id === broker.id,
                        )}
                    />
                </div>
            )}
            {tab === 'reviews' && (
                <ReviewList rows={brokerReviews} empty="No reviews yet." />
            )}
            {tab === 'disputes' && (
                <Block title="Disputes">
                    {brokerDisputes.length === 0 ? (
                        <p className="text-sm text-muted-ink">No disputes.</p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {brokerDisputes.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 py-2"
                                >
                                    <Ref to="disputes" id={row.id} />{' '}
                                    {row.category} <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
        </div>
    );
}

function ListingTable({ listings }: { listings: typeof brokerListings }) {
    return (
        <DataTable
            rows={listings}
            rowKey={(row) => row.id}
            pageSize={10}
            empty="No broker listings."
            columns={[
                {
                    id: 'product',
                    header: 'Product',
                    cell: (row) => {
                        const product = productById(row.productId)!;

                        return (
                            <span className="flex items-center gap-2.5">
                                <ProductThumb
                                    product={product}
                                    size="h-9 w-9"
                                />
                                <Ref to="products" id={product.id}>
                                    {product.name}
                                </Ref>
                            </span>
                        );
                    },
                },
                {
                    id: 'owner',
                    header: 'Inventory owner',
                    cell: (row) =>
                        nameOfSupplier(productById(row.productId)?.supplierId),
                },
                {
                    id: 'base',
                    header: 'Supplier price',
                    cell: (row) =>
                        money(productById(row.productId)?.price ?? 0),
                },
                {
                    id: 'markup',
                    header: 'Markup',
                    cell: (row) => (
                        <span
                            className={
                                row.violation
                                    ? 'font-semibold text-red-700'
                                    : ''
                            }
                        >
                            {money(row.markup)}
                        </span>
                    ),
                },
                {
                    id: 'price',
                    header: 'Broker price',
                    cell: (row) => (
                        <span className="font-semibold">
                            {money(
                                (productById(row.productId)?.price ?? 0) +
                                    row.markup,
                            )}
                        </span>
                    ),
                },
                {
                    id: 'status',
                    header: 'Status',
                    cell: (row) => (
                        <span className="flex gap-1">
                            <Status value={row.status} />
                            {row.violation && (
                                <Pill tone="red">Above limit</Pill>
                            )}
                        </span>
                    ),
                },
            ]}
            mobile={(row) => {
                const product = productById(row.productId)!;

                return (
                    <CardLine
                        media={<ProductThumb product={product} />}
                        title={product.name}
                        meta={`${money(product.price)} + ${money(row.markup)} markup`}
                        right={money(product.price + row.markup)}
                        badges={
                            <>
                                <Status value={row.status} />
                                {row.violation && (
                                    <Pill tone="red">Above limit</Pill>
                                )}
                            </>
                        }
                    />
                );
            }}
        />
    );
}

function PartnershipDetail({ link }: { link: (typeof partnerships)[number] }) {
    const { go } = useCentre();
    const listings = brokerListings.filter(
        (row) =>
            row.brokerId === link.brokerId &&
            productById(row.productId)?.supplierId === link.supplierId,
    );
    const orders = sampleOrders.filter(
        (row) =>
            row.brokerId === link.brokerId &&
            row.supplierId === link.supplierId,
    );
    const sold = orders.filter((row) => row.payment === 'paid');

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('brokers')}
                backLabel="Brokers"
                title={`${nameOfBroker(link.brokerId)} sells for ${nameOfSupplier(link.supplierId)}`}
                reference={link.id}
                subtitle={`Started ${day(link.started)}`}
                statuses={
                    <>
                        <Status value={link.status} />
                        {listings.some((row) => row.violation) && (
                            <Pill tone="red">Markup violation</Pill>
                        )}
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label="Investigate"
                            description="Opens a case about this partnership."
                        />
                        {link.status === 'active' && (
                            <ActionButton
                                label="Suspend partnership"
                                danger
                                variant="danger"
                                description="Pauses the broker’s listings of this supplier’s products."
                            />
                        )}
                        {link.status !== 'terminated' && (
                            <ActionButton
                                label="End partnership"
                                danger
                                variant="danger"
                            />
                        )}
                    </>
                }
            />
            {link.note && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    {link.note}
                </p>
            )}
            <Grid className="grid-cols-2 lg:grid-cols-4">
                <Figure
                    label="Markup limit"
                    value={`${Math.round(link.maxMarkup * 100)}%`}
                    note="Of the supplier’s price"
                />
                <Figure label="Products authorised" value={listings.length} />
                <Figure label="Orders" value={orders.length} />
                <Figure
                    label="Sales generated"
                    value={short(
                        sumMoney(sold.map((row) => row.goods + row.markup)),
                    )}
                />
            </Grid>
            <Block title="Authorised products and prices">
                <ListingTable listings={listings} />
            </Block>
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Parties">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Supplier (owns the stock)',
                                <Ref
                                    key="s"
                                    to="suppliers"
                                    id={link.supplierId}
                                >
                                    {nameOfSupplier(link.supplierId)}
                                </Ref>,
                            ],
                            [
                                'Broker (sells it)',
                                <Ref key="b" to="brokers" id={link.brokerId}>
                                    {nameOfBroker(link.brokerId)}
                                </Ref>,
                            ],
                        ]}
                    />
                </Block>
                <Block title="Relationship activity">
                    <Timeline
                        events={[
                            {
                                at: link.started,
                                text: 'Broker asked to sell',
                                by: nameOfBroker(link.brokerId),
                            },
                            ...(link.status !== 'pending'
                                ? [
                                      {
                                          at: link.started,
                                          text:
                                              link.status === 'rejected'
                                                  ? 'Supplier declined'
                                                  : 'Supplier approved',
                                          by: nameOfSupplier(link.supplierId),
                                      },
                                  ]
                                : []),
                            ...(link.ended
                                ? [
                                      {
                                          at: link.ended,
                                          text: 'Partnership ended',
                                          by: nameOfSupplier(link.supplierId),
                                          note: link.note,
                                      },
                                  ]
                                : []),
                        ]}
                    />
                </Block>
            </div>
            <OrderList orders={orders} />
        </div>
    );
}

function DelegationDetail({
    delegation,
}: {
    delegation: (typeof delegations)[number];
}) {
    const { go } = useCentre();
    const supplier = supplierById(delegation.supplierId)!;

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('brokers')}
                backLabel="Brokers"
                title={`${nameOfUser(delegation.managerUserId)} helps run ${supplier.business}`}
                reference={delegation.id}
                subtitle={`Granted ${day(delegation.granted)}`}
                statuses={<Status value={delegation.status} />}
                actions={
                    delegation.status !== 'revoked' ? (
                        <ActionButton
                            label="Revoke access"
                            danger
                            variant="danger"
                            description="The manager loses every delegated permission at once. Ownership does not change."
                        />
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Ownership and access">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Business owner',
                                <Ref key="o" to="users" id={supplier.userId}>
                                    {nameOfUser(supplier.userId)}
                                </Ref>,
                            ],
                            [
                                'Business',
                                <Ref key="b" to="suppliers" id={supplier.id}>
                                    {supplier.business}
                                </Ref>,
                            ],
                            [
                                'Delegated manager',
                                <Ref
                                    key="m"
                                    to="users"
                                    id={delegation.managerUserId}
                                >
                                    {nameOfUser(delegation.managerUserId)}
                                </Ref>,
                            ],
                            [
                                'Owns the business?',
                                'No. Management access only.',
                            ],
                            ['Granted', day(delegation.granted)],
                            ['Revoked', day(delegation.revoked)],
                        ]}
                    />
                </Block>
                <Block title="Authorised permissions">
                    <ul className="space-y-2 text-sm">
                        {delegation.permissions.map((permission) => (
                            <li
                                key={permission}
                                className="flex items-center gap-2"
                            >
                                <Lock
                                    aria-hidden="true"
                                    className="h-4 w-4 text-brand"
                                />
                                {permission}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted-ink">
                        Payouts, bank details and closing the shop always stay
                        with the owner.
                    </p>
                </Block>
            </div>
            <Block title="Management activity">
                <Timeline
                    events={[
                        {
                            at: delegation.granted,
                            text: 'Access granted',
                            by: nameOfUser(supplier.userId),
                        },
                        {
                            at: delegation.lastAction,
                            text: 'Updated product stock',
                            by: nameOfUser(delegation.managerUserId),
                        },
                        ...(delegation.revoked
                            ? [
                                  {
                                      at: delegation.revoked,
                                      text: 'Access revoked',
                                      by: 'Ruth Nambi',
                                  },
                              ]
                            : []),
                    ]}
                />
            </Block>
        </div>
    );
}

/* ----------------------------------------------------------------- shops */

function shopProducts(shop: SampleShop) {
    const own = shop.supplierId
        ? sampleProducts.filter((row) => row.supplierId === shop.supplierId)
        : [];
    const listed = shop.brokerId
        ? brokerListings.filter((row) => row.brokerId === shop.brokerId)
        : [];

    return { own, listed };
}

export function Shops({ record }: ModuleProps) {
    const { go } = useCentre();
    const shop = record ? shopById(record) : undefined;

    if (shop) {
        return <ShopDetail shop={shop} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Shops"
                description="Every storefront. A shop can sell its own stock, suppliers’ stock through a broker, or both."
                tag="sample"
            />
            <SampleNotice />
            <DataTable
                rows={sampleShops}
                rowKey={(row) => row.id}
                onOpen={(row) => go('shops', row.id)}
                search={(row) =>
                    `${row.name} ${row.id} ${nameOfUser(row.ownerUserId)}`
                }
                searchLabel="Shop, owner or SHP-…"
                exportName="shops-sample"
                bulk={[{ label: 'Feature' }, { label: 'Hide', danger: true }]}
                filters={[
                    {
                        id: 'kind',
                        label: 'Shop type',
                        options: [
                            { value: 'supplier', label: 'Supplier shop' },
                            { value: 'broker', label: 'Broker shop' },
                            {
                                value: 'trader',
                                label: 'Mixed: own and sourced',
                            },
                        ],
                        test: (row, value) => row.kind === value,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: [
                            'active',
                            'under_review',
                            'restricted',
                            'suspended',
                        ].map((value) => ({
                            value,
                            label:
                                value === 'under_review'
                                    ? 'Under review'
                                    : value.charAt(0).toUpperCase() +
                                      value.slice(1),
                        })),
                        test: (row, value) => row.status === value,
                    },
                    {
                        id: 'visibility',
                        label: 'Visibility',
                        options: [
                            { value: 'public', label: 'Public' },
                            { value: 'hidden', label: 'Hidden' },
                        ],
                        test: (row, value) => row.visibility === value,
                    },
                    {
                        id: 'region',
                        label: 'Region',
                        options: regionOptions,
                        test: (row, value) =>
                            townByName(row.town).region === value,
                    },
                ]}
                columns={[
                    {
                        id: 'name',
                        header: 'Shop',
                        cell: (row) => (
                            <span className="flex items-center gap-2.5">
                                <Initials name={row.name} size="sm" square />
                                <span className="min-w-0">
                                    <span className="block truncate font-medium">
                                        {row.name}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {row.id} · {nameOfUser(row.ownerUserId)}
                                    </span>
                                </span>
                            </span>
                        ),
                        sort: (row) => row.name,
                        csv: (row) => row.name,
                    },
                    {
                        id: 'kind',
                        header: 'Type',
                        cell: (row) =>
                            ({
                                supplier: 'Supplier',
                                broker: 'Broker',
                                trader: 'Mixed',
                            })[row.kind],
                        csv: (row) => row.kind,
                        wide: true,
                    },
                    {
                        id: 'managers',
                        header: 'Managers',
                        cell: (row) => row.managerUserIds.length || '—',
                        wide: true,
                    },
                    {
                        id: 'category',
                        header: 'Category',
                        cell: (row) => categoryNames[row.category],
                        csv: (row) => categoryNames[row.category],
                        wide: true,
                    },
                    {
                        id: 'town',
                        header: 'Location',
                        cell: (row) => row.town,
                        sort: (row) => row.town,
                        csv: (row) => row.town,
                    },
                    {
                        id: 'products',
                        header: 'Products',
                        cell: (row) => {
                            const items = shopProducts(row);

                            return items.own.length + items.listed.length;
                        },
                    },
                    {
                        id: 'followers',
                        header: 'Followers',
                        cell: (row) => count(row.followers),
                        sort: (row) => row.followers,
                        csv: (row) => row.followers,
                    },
                    {
                        id: 'rating',
                        header: 'Rating',
                        cell: (row) => (row.rating ? `${row.rating} ★` : '—'),
                        sort: (row) => row.rating,
                        csv: (row) => row.rating,
                    },
                    {
                        id: 'verification',
                        header: 'Verified',
                        cell: (row) => <Status value={row.verification} />,
                        csv: (row) => row.verification,
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => (
                            <span className="flex flex-wrap gap-1">
                                <Status value={row.status} />
                                {row.visibility === 'hidden' && (
                                    <Status value="hidden" />
                                )}
                                {row.featured && (
                                    <Pill tone="blue">Featured</Pill>
                                )}
                            </span>
                        ),
                        csv: (row) => `${row.status} ${row.visibility}`,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        media={<Initials name={row.name} square />}
                        title={row.name}
                        meta={`${row.id} · ${row.town} · ${count(row.followers)} followers`}
                        right={row.rating ? `${row.rating} ★` : undefined}
                        badges={
                            <>
                                <Status value={row.status} />
                                {row.featured && (
                                    <Pill tone="blue">Featured</Pill>
                                )}
                            </>
                        }
                    />
                )}
            />
        </div>
    );
}

type ShopTab =
    | 'preview'
    | 'identity'
    | 'people'
    | 'products'
    | 'orders'
    | 'reviews'
    | 'traffic'
    | 'reports';

function ShopDetail({ shop }: { shop: SampleShop }) {
    const { go } = useCentre();
    const [tab, setTab] = useState<ShopTab>('preview');
    const items = shopProducts(shop);
    const orders = sampleOrders.filter((row) => row.shopId === shop.id);
    const sold = orders.filter((row) => row.payment === 'paid');
    const shopReviews = reviews.filter((row) => row.shopId === shop.id);
    const reports = moderationCases.filter((row) => row.target.id === shop.id);
    const previewProducts = [
        ...items.own,
        ...items.listed.map((row) => productById(row.productId)!),
    ].slice(0, 4);

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('shops')}
                backLabel="All shops"
                title={shop.name}
                reference={shop.id}
                subtitle={`${shop.town} · opened ${day(shop.opened)}`}
                media={<Initials name={shop.name} size="lg" square />}
                statuses={
                    <>
                        <Status value={shop.status} />
                        <Status value={shop.visibility} />
                        <Status value={shop.verification} />
                        {shop.featured && <Pill tone="blue">Featured</Pill>}
                    </>
                }
                actions={
                    <>
                        <ActionButton
                            label={
                                shop.visibility === 'public'
                                    ? 'Hide shop'
                                    : 'Make public'
                            }
                            description="Visibility only. The owner’s account is not touched."
                        />
                        <ActionButton
                            label={
                                shop.featured
                                    ? 'Stop featuring'
                                    : 'Feature shop'
                            }
                            needsReason={false}
                        />
                        {shop.status === 'active' ? (
                            <ActionButton
                                label="Restrict shop"
                                variant="danger"
                                danger
                                description="Keeps the shop up but blocks new listings and promotions."
                            />
                        ) : (
                            <ActionButton
                                label="Restore shop"
                                variant="primary"
                            />
                        )}
                    </>
                }
            />
            {shop.pendingName && (
                <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
                    <p className="flex-1">
                        Asked to rename the shop to{' '}
                        <strong>{shop.pendingName}</strong>.
                    </p>
                    <ActionButton
                        label="Approve new name"
                        variant="primary"
                        needsReason={false}
                    />
                    <ActionButton label="Decline" />
                </div>
            )}
            <Tabs
                label="Shop record"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'preview', label: 'Public preview' },
                    { id: 'identity', label: 'Identity and branding' },
                    { id: 'people', label: 'Owner and managers' },
                    {
                        id: 'products',
                        label: 'Products',
                        count: items.own.length + items.listed.length,
                    },
                    { id: 'orders', label: 'Orders', count: orders.length },
                    {
                        id: 'reviews',
                        label: 'Reviews',
                        count: shopReviews.length,
                    },
                    { id: 'traffic', label: 'Traffic and sales' },
                    { id: 'reports', label: 'Reports', count: reports.length },
                ]}
            />
            {tab === 'preview' && (
                <div className="overflow-hidden rounded-2xl border border-line bg-white">
                    <div className="h-24 bg-gradient-to-r from-navy to-brand sm:h-32" />
                    <div className="-mt-8 flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end">
                        <span className="rounded-2xl bg-white p-1 shadow">
                            <Initials name={shop.name} size="lg" square />
                        </span>
                        <div className="flex-1">
                            <p className="text-lg font-bold">{shop.name}</p>
                            <p className="text-sm text-muted-ink">
                                {shop.tagline}
                            </p>
                            <p className="text-xs text-muted-ink">
                                {shop.town} · {count(shop.followers)} followers
                                {shop.rating ? ` · ${shop.rating} ★` : ''}
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 border-t border-line p-5 sm:grid-cols-4">
                        {previewProducts.map((product) => (
                            <div
                                key={product.id}
                                className="rounded-xl border border-line p-2"
                            >
                                <img
                                    src={product.image}
                                    alt=""
                                    className="aspect-square w-full rounded-lg bg-page object-contain p-2"
                                />
                                <p className="mt-2 line-clamp-2 text-sm">
                                    {product.name}
                                </p>
                                <p className="text-sm font-bold">
                                    {money(
                                        product.price +
                                            (items.listed.find(
                                                (row) =>
                                                    row.productId ===
                                                    product.id,
                                            )?.markup ?? 0),
                                    )}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {tab === 'identity' && (
                <Block title="Business identity">
                    <Facts
                        items={[
                            ['Shop name', shop.name],
                            ['Tagline', shop.tagline],
                            ['Main category', categoryNames[shop.category]],
                            ['Location', shop.town],
                            [
                                'Type',
                                {
                                    supplier: 'Supplier shop: own stock',
                                    broker: 'Broker shop: suppliers’ stock',
                                    trader: 'Mixed: own and suppliers’ stock',
                                }[shop.kind],
                            ],
                            [
                                'Verification',
                                <Status key="v" value={shop.verification} />,
                            ],
                        ]}
                    />
                </Block>
            )}
            {tab === 'people' && (
                <Block title="Owner and authorised managers">
                    <ul className="divide-y divide-line text-sm">
                        <li className="flex items-center gap-2 py-2">
                            <Ref to="users" id={shop.ownerUserId}>
                                {nameOfUser(shop.ownerUserId)}
                            </Ref>
                            <Pill tone="blue">Owner</Pill>
                        </li>
                        {shop.managerUserIds.map((id) => (
                            <li
                                key={id}
                                className="flex items-center gap-2 py-2"
                            >
                                <Ref to="users" id={id}>
                                    {nameOfUser(id)}
                                </Ref>
                                <Pill tone="grey">Delegated manager</Pill>
                            </li>
                        ))}
                    </ul>
                </Block>
            )}
            {tab === 'products' && (
                <div className="space-y-5">
                    {items.own.length > 0 && (
                        <Block title="Own stock">
                            <ProductList products={items.own} />
                        </Block>
                    )}
                    {items.listed.length > 0 && (
                        <Block title="Sourced from suppliers">
                            <ListingTable listings={items.listed} />
                        </Block>
                    )}
                </div>
            )}
            {tab === 'orders' && <OrderList orders={orders} />}
            {tab === 'reviews' && (
                <ReviewList rows={shopReviews} empty="No reviews yet." />
            )}
            {tab === 'traffic' && (
                <Grid className="grid-cols-2 lg:grid-cols-4">
                    <Figure
                        label="Visits, 30 days"
                        value={count(shop.visits)}
                    />
                    <Figure label="Orders" value={orders.length} />
                    <Figure
                        label="Conversion"
                        value={`${shop.visits ? ((sold.length / shop.visits) * 100).toFixed(1) : 0}%`}
                    />
                    <Figure
                        label="Sales"
                        value={short(
                            sumMoney(sold.map((row) => row.goods + row.markup)),
                        )}
                    />
                </Grid>
            )}
            {tab === 'reports' && (
                <Block title="Reported content">
                    {reports.length === 0 ? (
                        <p className="text-sm text-muted-ink">
                            No reports about this shop.
                        </p>
                    ) : (
                        <ul className="divide-y divide-line text-sm">
                            {reports.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex flex-wrap items-center gap-2 py-2"
                                >
                                    <Ref to="moderation" id={row.id} />{' '}
                                    {row.reason} <Status value={row.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Block>
            )}
        </div>
    );
}

/* ---------------------------------------------------------- verification */

const applicantName = (row: VerificationApplication) =>
    row.applicant.kind === 'supplier'
        ? nameOfSupplier(row.applicant.id)
        : row.applicant.kind === 'broker'
          ? nameOfBroker(row.applicant.id)
          : row.applicant.kind === 'shop'
            ? (shopById(row.applicant.id)?.name ?? row.applicant.id)
            : nameOfUser(row.applicant.id);

const applicantSection = (row: VerificationApplication) =>
    (
        {
            supplier: 'suppliers',
            broker: 'brokers',
            shop: 'shops',
            user: 'users',
        } as const
    )[row.applicant.kind];

export function Verification({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'applications' | 'requirements' | 'badges'>(
        'applications',
    );
    const application = record
        ? verificationApplications.find((row) => row.id === record)
        : undefined;

    if (application) {
        return <ApplicationDetail application={application} />;
    }

    const by = (status: string) =>
        verificationApplications.filter((row) => row.status === status).length;

    return (
        <div className="space-y-5">
            <PageIntro
                title="Verification and compliance"
                description="Applications, the documents each participant must send, and the badges they earn."
            />
            <Block title="Supplier applications" tag="live">
                <p className="mb-3 text-sm text-muted-ink">
                    Real applications sent from Sell on Aire. Open one to see
                    its answers and documents, then approve, reject or ask for
                    changes.
                </p>
                <SupplierApplicationsSection
                    applications={live.supplierApplications}
                />
            </Block>
            {live.verificationDocuments.length > 0 && (
                <VerificationDocuments documents={live.verificationDocuments} />
            )}
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <Figure
                    label="Pending"
                    value={by('pending')}
                    tone={by('pending') ? 'warn' : 'default'}
                />
                <Figure label="Under review" value={by('under_review')} />
                <Figure label="Approved" value={by('approved')} tone="good" />
                <Figure label="Rejected" value={by('rejected')} />
                <Figure label="More info needed" value={by('more_info')} />
                <Figure
                    label="Expired documents"
                    value={by('expired')}
                    tone={by('expired') ? 'bad' : 'default'}
                />
            </Grid>
            <Tabs
                label="Verification"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'applications', label: 'Applications' },
                    { id: 'requirements', label: 'Requirements' },
                    { id: 'badges', label: 'Trust badges' },
                ]}
            />
            {tab === 'applications' && (
                <DataTable
                    rows={verificationApplications}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('verification', row.id)}
                    search={(row) =>
                        `${row.id} ${applicantName(row)} ${row.type}`
                    }
                    searchLabel="Applicant or VER-…"
                    filters={[
                        {
                            id: 'status',
                            label: 'Status',
                            options: [
                                'pending',
                                'under_review',
                                'approved',
                                'rejected',
                                'more_info',
                                'expired',
                            ].map((value) => ({
                                value,
                                label: value.replace('_', ' '),
                            })),
                            test: (row, value) => row.status === value,
                        },
                        {
                            id: 'type',
                            label: 'Type',
                            options: [
                                'Supplier',
                                'Broker',
                                'Business owner',
                                'Individual trader',
                                'Registered business',
                            ].map((value) => ({ value, label: value })),
                            test: (row, value) => row.type === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'id',
                            header: 'Application',
                            cell: (row) => (
                                <Ref to="verification" id={row.id} />
                            ),
                        },
                        {
                            id: 'who',
                            header: 'Applicant',
                            cell: (row) => applicantName(row),
                            sort: (row) => applicantName(row),
                        },
                        { id: 'type', header: 'Type', cell: (row) => row.type },
                        {
                            id: 'docs',
                            header: 'Documents',
                            cell: (row) =>
                                `${row.docs.filter((doc) => doc.status === 'accepted').length}/${row.docs.length} accepted`,
                            wide: true,
                        },
                        {
                            id: 'reviewer',
                            header: 'Reviewer',
                            cell: (row) =>
                                row.reviewer ? 'Moses Tumusiime' : 'Unassigned',
                            wide: true,
                        },
                        {
                            id: 'submitted',
                            header: 'Submitted',
                            cell: (row) => day(row.submitted),
                            sort: (row) => row.submitted,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={applicantName(row)}
                            meta={`${row.id} · ${row.type} · ${day(row.submitted)}`}
                            badges={<Status value={row.status} />}
                        />
                    )}
                    initialSort={{ id: 'submitted', dir: 'desc' }}
                />
            )}
            {tab === 'requirements' && (
                <div className="space-y-3">
                    <p className="text-sm text-muted-ink">
                        What each participant must upload. Changing these is a
                        preview until the rules are approved.
                    </p>
                    <DataTable
                        rows={verificationRequirements}
                        rowKey={(row) => row.id}
                        filters={[
                            {
                                id: 'who',
                                label: 'Participant',
                                options: [
                                    ...new Set(
                                        verificationRequirements.map(
                                            (row) => row.participant,
                                        ),
                                    ),
                                ].map((value) => ({ value, label: value })),
                                test: (row, value) => row.participant === value,
                            },
                        ]}
                        toolbar={
                            <ActionButton
                                label="Add requirement"
                                needsReason={false}
                                variant="primary"
                            />
                        }
                        columns={[
                            {
                                id: 'who',
                                header: 'Participant',
                                cell: (row) => row.participant,
                            },
                            {
                                id: 'doc',
                                header: 'Document',
                                cell: (row) => (
                                    <span className="font-medium">
                                        {row.document}
                                    </span>
                                ),
                            },
                            {
                                id: 'desc',
                                header: 'Description',
                                cell: (row) => row.description,
                                wide: true,
                            },
                            {
                                id: 'mandatory',
                                header: 'Required',
                                cell: (row) =>
                                    row.mandatory ? 'Required' : 'Optional',
                            },
                            {
                                id: 'expires',
                                header: 'Expires',
                                cell: (row) =>
                                    row.expires ? 'Yes, must be renewed' : 'No',
                            },
                        ]}
                        mobile={(row) => (
                            <CardLine
                                title={row.document}
                                meta={`${row.participant} · ${row.mandatory ? 'Required' : 'Optional'}`}
                            />
                        )}
                    />
                </div>
            )}
            {tab === 'badges' && (
                <div className="grid gap-3 md:grid-cols-3">
                    {trustBadges.map((badge) => (
                        <Block key={badge.id} title={badge.name}>
                            <p className="text-sm">{badge.criteria}</p>
                            <p className="mt-2 text-sm text-muted-ink">
                                {badge.holders} holders ·{' '}
                                {badge.visible ? 'Shown to shoppers' : 'Hidden'}
                            </p>
                            <div className="mt-2">
                                <Status value={badge.status} />
                            </div>
                            <p className="mt-3 text-xs text-muted-ink">
                                Given by a reviewer after checking documents.
                                Never given automatically for sales.
                            </p>
                            <div className="mt-3">
                                <ActionButton label="Edit criteria" />
                            </div>
                        </Block>
                    ))}
                </div>
            )}
        </div>
    );
}

function ApplicationDocs({
    application,
}: {
    application: VerificationApplication;
}) {
    return (
        <ul className="divide-y divide-line text-sm">
            {application.docs.map((doc) => (
                <li
                    key={doc.name}
                    className="flex flex-wrap items-center gap-2 py-2.5"
                >
                    <FileText
                        aria-hidden="true"
                        className="h-4 w-4 text-brand"
                    />
                    <span className="flex-1 font-medium">{doc.name}</span>
                    {doc.expires && (
                        <span className="text-xs text-muted-ink">
                            Expires {day(doc.expires)}
                        </span>
                    )}
                    <Status value={doc.status} />
                    {doc.status !== 'missing' && (
                        <ActionButton
                            label="View"
                            needsReason={false}
                            title={doc.name}
                            description="Documents open only in this protected view, for administrators with the Verification permission. Each opening is logged."
                            confirm="Open"
                        />
                    )}
                </li>
            ))}
        </ul>
    );
}

function ApplicationDetail({
    application,
}: {
    application: VerificationApplication;
}) {
    const { go } = useCentre();
    const name = applicantName(application);
    const open = ['pending', 'under_review', 'more_info'].includes(
        application.status,
    );

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('verification')}
                backLabel="All applications"
                title={name}
                reference={application.id}
                subtitle={`${application.type} · submitted ${day(application.submitted)}`}
                statuses={<Status value={application.status} />}
                actions={
                    open ? (
                        <>
                            <ActionButton
                                label="Approve"
                                variant="primary"
                                description="Gives the verified badge and records you as the reviewer."
                            />
                            <ActionButton
                                label="Ask for more information"
                                description="The applicant sees your reason and can upload again."
                            />
                            <ActionButton
                                label="Reject"
                                variant="danger"
                                danger
                            />
                        </>
                    ) : application.status === 'approved' ? (
                        <ActionButton
                            label="Revoke verification"
                            variant="danger"
                            danger
                            description="Removes the badge. The reason is shown to the applicant."
                        />
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Applicant">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Name',
                                <Ref
                                    key="a"
                                    to={applicantSection(application)}
                                    id={application.applicant.id}
                                >
                                    {name}
                                </Ref>,
                            ],
                            ['Account type', application.type],
                            ['Submitted', when(application.submitted)],
                            [
                                'Reviewer',
                                application.reviewer
                                    ? 'Moses Tumusiime'
                                    : 'Unassigned',
                            ],
                        ]}
                    />
                </Block>
                <Block title="Documents">
                    <ApplicationDocs application={application} />
                </Block>
                <Block title="Application history">
                    <Timeline events={application.history} />
                </Block>
                <Block title="Internal review notes">
                    {application.notes.length === 0 ? (
                        <p className="text-sm text-muted-ink">No notes.</p>
                    ) : (
                        <ul className="list-disc space-y-1 pl-5 text-sm">
                            {application.notes.map((note) => (
                                <li key={note}>{note}</li>
                            ))}
                        </ul>
                    )}
                    <p className="mt-3 text-xs text-muted-ink">
                        Only administrators see these notes.
                    </p>
                </Block>
            </div>
        </div>
    );
}
