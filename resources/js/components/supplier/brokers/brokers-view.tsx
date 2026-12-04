import {
    Handshake,
    Mail,
    MessageSquare,
    Phone,
    ShoppingBag,
    UserCheck,
    UserX,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    ConfirmDialog,
    DemoNotice,
    EmptyPanel,
    Metric,
    outlineButton,
    Pill,
    previewToast,
    primaryButton,
    SourceSwitch,
    Tabs,
    useDataSource,
} from '@/components/supplier/kit';
import { Badge } from '@/components/workspace/ui';
import {
    brokerStats,
    ordersIn,
    periodFor,
    summarise,
} from '@/data/supplier/business-stats';
import { productById, sampleBrokers } from '@/data/supplier/business';
import type { SampleBroker } from '@/data/supplier/business';
import { label, money } from '@/lib/shop';

export type LiveApplication = {
    id: number;
    brokerName: string;
    brokerEmail: string;
    status: string;
    pricingModel: string | null;
    maxMarkupPercent: string | null;
    pitchNote: string | null;
};

type Decision = 'approve' | 'reject' | 'revoke';
type Group = 'active' | 'pending' | 'ended';

const sampleGroup = (broker: SampleBroker): Group =>
    broker.status === 'active'
        ? 'active'
        : broker.status === 'pending'
          ? 'pending'
          : 'ended';

export default function BrokersView({
    applications,
    decide,
}: {
    applications: LiveApplication[];
    decide: (id: number, decision: Decision) => void;
}) {
    const [source, setSource] = useDataSource();
    const [tab, setTab] = useState<Group>('active');
    const [open, setOpen] = useState<SampleBroker | null>(null);
    const [confirm, setConfirm] = useState<{
        broker: SampleBroker;
        action: Decision;
    } | null>(null);
    const month = useMemo(() => brokerStats(ordersIn(periodFor('30d'))), []);
    const monthTotals = useMemo(
        () => summarise(ordersIn(periodFor('30d'))),
        [],
    );

    const liveGroup = (application: LiveApplication): Group =>
        application.status === 'approved'
            ? 'active'
            : application.status === 'pending'
              ? 'pending'
              : 'ended';

    const live = {
        active: applications.filter((entry) => liveGroup(entry) === 'active')
            .length,
        pending: applications.filter((entry) => liveGroup(entry) === 'pending')
            .length,
        ended: applications.filter((entry) => liveGroup(entry) === 'ended')
            .length,
    };
    const sample = {
        active: sampleBrokers.filter((entry) => sampleGroup(entry) === 'active')
            .length,
        pending: sampleBrokers.filter(
            (entry) => sampleGroup(entry) === 'pending',
        ).length,
        ended: sampleBrokers.filter((entry) => sampleGroup(entry) === 'ended')
            .length,
    };
    const counts = source === 'live' ? live : sample;
    const promoted = new Set(
        sampleBrokers
            .filter((entry) => entry.status === 'active')
            .flatMap((entry) => entry.promotes),
    ).size;

    const tabs = [
        { id: 'active' as const, label: 'Active', count: counts.active },
        {
            id: 'pending' as const,
            label: 'Pending requests',
            count: counts.pending,
        },
        {
            id: 'ended' as const,
            label: 'Rejected or ended',
            count: counts.ended,
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <SourceSwitch
                    value={source}
                    onChange={setSource}
                    liveLabel="My brokers"
                />
            </div>
            {source === 'sample' && (
                <DemoNotice>
                    These brokers and their results are examples. Approving or
                    ending a partnership here changes nothing.
                </DemoNotice>
            )}

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Metric
                    icon={UserCheck}
                    tone="bg-green-50 text-green-700"
                    label="Active brokers"
                    value={counts.active}
                    hint="Approved and selling"
                />
                <Metric
                    icon={Handshake}
                    tone="bg-amber-50 text-amber-700"
                    label="Waiting for you"
                    value={counts.pending}
                    hint="Applications to review"
                />
                <Metric
                    icon={UserX}
                    tone="bg-gray-100 text-gray-700"
                    label="Rejected or ended"
                    value={counts.ended}
                    hint="No longer partners"
                />
                {source === 'sample' ? (
                    <Metric
                        icon={Handshake}
                        label="Products promoted"
                        value={promoted}
                        hint="Items at least one broker offers"
                    />
                ) : (
                    <Metric
                        icon={Handshake}
                        label="Total applications"
                        value={applications.length}
                        hint="Everyone who has applied"
                    />
                )}
                {source === 'sample' && (
                    <>
                        <Metric
                            icon={ShoppingBag}
                            tone="bg-sky-50 text-sky-700"
                            label="Orders via brokers"
                            value={monthTotals.brokerOrders}
                            hint="Last 30 days"
                        />
                        <Metric
                            icon={Wallet}
                            tone="bg-indigo-50 text-indigo-700"
                            label="Your earnings via brokers"
                            value={money(monthTotals.broker)}
                            hint="Your price only. Last 30 days."
                        />
                    </>
                )}
            </div>

            <Tabs label="Brokers" value={tab} onChange={setTab} tabs={tabs} />

            {source === 'live' ? (
                (() => {
                    const list = applications.filter(
                        (entry) => liveGroup(entry) === tab,
                    );

                    if (applications.length === 0) {
                        return (
                            <EmptyPanel
                                icon={Handshake}
                                title="No brokers have applied yet"
                            >
                                Turn on broker applications under My Shop, then
                                brokers can apply to resell your products.
                                <button
                                    type="button"
                                    onClick={() => setSource('sample')}
                                    className="mt-2 block min-h-11 w-full font-semibold text-brand"
                                >
                                    See how this page looks with sample data
                                </button>
                            </EmptyPanel>
                        );
                    }

                    return list.length === 0 ? (
                        <EmptyPanel icon={Handshake} title="Nobody here">
                            There are no brokers in this group.
                        </EmptyPanel>
                    ) : (
                        <ul className="space-y-3">
                            {list.map((application) => (
                                <li
                                    key={application.id}
                                    className="rounded-2xl border border-line bg-white p-3 sm:p-5"
                                >
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-semibold">
                                            {application.brokerName}
                                        </p>
                                        <Badge
                                            tone={
                                                application.status ===
                                                'approved'
                                                    ? 'green'
                                                    : application.status ===
                                                        'pending'
                                                      ? 'amber'
                                                      : 'grey'
                                            }
                                        >
                                            {label(application.status)}
                                        </Badge>
                                    </div>
                                    <p className="mt-0.5 text-sm text-muted-ink">
                                        {application.brokerEmail}
                                        {application.pricingModel ===
                                        'commission'
                                            ? ' · Old commission terms (paused)'
                                            : application.maxMarkupPercent &&
                                              ` · Markup up to ${application.maxMarkupPercent}%`}
                                    </p>
                                    {application.pitchNote && (
                                        <p className="mt-2 rounded-lg bg-page px-3 py-2 text-sm">
                                            “{application.pitchNote}”
                                        </p>
                                    )}
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {application.status === 'pending' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        decide(
                                                            application.id,
                                                            'approve',
                                                        )
                                                    }
                                                    className={primaryButton}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        decide(
                                                            application.id,
                                                            'reject',
                                                        )
                                                    }
                                                    className={outlineButton}
                                                >
                                                    Reject
                                                </button>
                                            </>
                                        )}
                                        {application.status === 'approved' && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    decide(
                                                        application.id,
                                                        'revoke',
                                                    )
                                                }
                                                className={outlineButton}
                                            >
                                                End partnership
                                            </button>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    );
                })()
            ) : (
                <ul className="space-y-3">
                    {sampleBrokers
                        .filter((entry) => sampleGroup(entry) === tab)
                        .map((broker) => {
                            const stats = month.find(
                                (entry) => entry.id === broker.id,
                            );

                            return (
                                <li
                                    key={broker.id}
                                    className="rounded-2xl border border-line bg-white p-3 sm:p-5"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 font-bold text-sky-800">
                                                {broker.shop.charAt(0)}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-semibold">
                                                    {broker.name}
                                                </p>
                                                <p className="truncate text-sm text-muted-ink">
                                                    {broker.shop} · {broker.ref}
                                                </p>
                                            </div>
                                        </div>
                                        <Pill
                                            tone={
                                                broker.status === 'active'
                                                    ? 'green'
                                                    : broker.status ===
                                                        'pending'
                                                      ? 'amber'
                                                      : 'grey'
                                            }
                                        >
                                            {broker.status === 'active'
                                                ? 'Active'
                                                : broker.status === 'pending'
                                                  ? 'Pending'
                                                  : broker.status === 'revoked'
                                                    ? 'Ended'
                                                    : 'Rejected'}
                                        </Pill>
                                    </div>
                                    {broker.note && (
                                        <p className="mt-3 rounded-lg bg-page px-3 py-2 text-sm">
                                            “{broker.note}”
                                        </p>
                                    )}
                                    {broker.status === 'active' && (
                                        <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Promotes
                                                </dt>
                                                <dd className="font-bold">
                                                    {broker.promotes.length}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    Orders, 30d
                                                </dt>
                                                <dd className="font-bold">
                                                    {stats?.orders ?? 0}
                                                </dd>
                                            </div>
                                            <div className="rounded-lg bg-page py-2">
                                                <dt className="text-xs text-muted-ink">
                                                    You earned
                                                </dt>
                                                <dd className="font-bold">
                                                    {money(stats?.revenue ?? 0)}
                                                </dd>
                                            </div>
                                        </dl>
                                    )}
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setOpen(broker)}
                                            className={outlineButton}
                                        >
                                            View details
                                        </button>
                                        {broker.status === 'pending' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirm({
                                                            broker,
                                                            action: 'approve',
                                                        })
                                                    }
                                                    className={primaryButton}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirm({
                                                            broker,
                                                            action: 'reject',
                                                        })
                                                    }
                                                    className={outlineButton}
                                                >
                                                    Reject
                                                </button>
                                            </>
                                        )}
                                        {broker.status === 'active' && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setConfirm({
                                                        broker,
                                                        action: 'revoke',
                                                    })
                                                }
                                                className={outlineButton}
                                            >
                                                End partnership
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    {sampleBrokers.filter((entry) => sampleGroup(entry) === tab)
                        .length === 0 && (
                        <EmptyPanel icon={Handshake} title="Nobody here" />
                    )}
                </ul>
            )}

            {open && (
                <ConfirmDialog
                    open
                    onClose={() => setOpen(null)}
                    title={open.name}
                    description={`${open.shop} · ${open.ref}`}
                    confirm="Close"
                    onConfirm={() => undefined}
                >
                    <div className="space-y-3 text-sm">
                        <dl className="divide-y divide-line">
                            <div className="flex justify-between py-2">
                                <dt className="text-muted-ink">
                                    Partner since
                                </dt>
                                <dd className="font-semibold">
                                    {new Date(open.since).toLocaleDateString(
                                        'en-UG',
                                        { month: 'long', year: 'numeric' },
                                    )}
                                </dd>
                            </div>
                            <div className="flex justify-between py-2">
                                <dt className="text-muted-ink">Usual markup</dt>
                                <dd className="font-semibold">
                                    {open.markup}%
                                </dd>
                            </div>
                            <div className="flex justify-between py-2">
                                <dt className="text-muted-ink">
                                    Orders, 30 days
                                </dt>
                                <dd className="font-semibold">
                                    {month.find((entry) => entry.id === open.id)
                                        ?.orders ?? 0}
                                </dd>
                            </div>
                        </dl>
                        <div>
                            <p className="font-semibold">Products promoted</p>
                            <p className="text-muted-ink">
                                {open.promotes.length
                                    ? open.promotes
                                          .map((id) => productById[id].name)
                                          .join(', ')
                                    : 'None yet'}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <a
                                href={`tel:${open.phone.replaceAll(' ', '')}`}
                                className={outlineButton}
                            >
                                <Phone aria-hidden="true" className="h-4 w-4" />
                                Call
                            </a>
                            <button
                                type="button"
                                onClick={() =>
                                    previewToast('Messaging a broker')
                                }
                                className={outlineButton}
                            >
                                <MessageSquare
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                                Message
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    previewToast('Changing a markup limit')
                                }
                                className={outlineButton}
                            >
                                <Mail aria-hidden="true" className="h-4 w-4" />
                                Change markup limit
                            </button>
                        </div>
                    </div>
                </ConfirmDialog>
            )}
            {confirm && (
                <ConfirmDialog
                    open
                    onClose={() => setConfirm(null)}
                    title={
                        confirm.action === 'approve'
                            ? `Approve ${confirm.broker.name}?`
                            : confirm.action === 'reject'
                              ? `Reject ${confirm.broker.name}?`
                              : `End the partnership with ${confirm.broker.name}?`
                    }
                    description="This is a preview, so nothing will change."
                    confirm={
                        confirm.action === 'approve'
                            ? 'Approve'
                            : confirm.action === 'reject'
                              ? 'Reject'
                              : 'End partnership'
                    }
                    danger={confirm.action !== 'approve'}
                    onConfirm={() =>
                        previewToast(
                            confirm.action === 'approve'
                                ? 'Approving a broker'
                                : confirm.action === 'reject'
                                  ? 'Rejecting a broker'
                                  : 'Ending a partnership',
                        )
                    }
                />
            )}
        </div>
    );
}
