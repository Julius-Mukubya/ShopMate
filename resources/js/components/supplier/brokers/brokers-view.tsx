import { Handshake, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import {
    EmptyPanel,
    Metric,
    outlineButton,
    primaryButton,
    Tabs,
} from '@/components/supplier/kit';
import ProductBrokers from '@/components/supplier/brokers/product-brokers';
import type { BrokerProduct } from '@/components/supplier/brokers/product-brokers';
import { Badge } from '@/components/workspace/ui';
import { label } from '@/lib/shop';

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

const groupOf = (application: LiveApplication): Group =>
    application.status === 'approved'
        ? 'active'
        : application.status === 'pending'
          ? 'pending'
          : 'ended';

/** Brokers who asked to resell your products, and the partnerships you have agreed. */
export default function BrokersView({
    applications,
    products = [],
    decide,
}: {
    applications: LiveApplication[];
    products?: BrokerProduct[];
    decide: (id: number, decision: Decision) => void;
}) {
    const [tab, setTab] = useState<Group>('active');
    const count = (group: Group) =>
        applications.filter((entry) => groupOf(entry) === group).length;
    const list = applications.filter((entry) => groupOf(entry) === tab);

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Metric
                    icon={UserCheck}
                    tone="bg-green-50 text-green-700"
                    label="Active brokers"
                    value={count('active')}
                    hint="Can sell your products"
                />
                <Metric
                    icon={Handshake}
                    tone="bg-amber-50 text-amber-700"
                    label="Waiting for you"
                    value={count('pending')}
                    hint="Applications to review"
                />
                <Metric
                    icon={UserX}
                    tone="bg-gray-100 text-gray-700"
                    label="Rejected or ended"
                    value={count('ended')}
                    hint="No longer partners"
                />
                <Metric
                    icon={Handshake}
                    label="Total applications"
                    value={applications.length}
                    hint="Everyone who has applied"
                />
            </div>

            <ProductBrokers products={products} />

            <Tabs
                label="Brokers"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'active', label: 'Active', count: count('active') },
                    {
                        id: 'pending',
                        label: 'Pending requests',
                        count: count('pending'),
                    },
                    {
                        id: 'ended',
                        label: 'Rejected or ended',
                        count: count('ended'),
                    },
                ]}
            />

            {applications.length === 0 ? (
                <EmptyPanel
                    icon={Handshake}
                    title="No brokers have applied yet"
                >
                    Turn on broker applications under My Shop, then brokers can
                    apply to resell your products.
                </EmptyPanel>
            ) : list.length === 0 ? (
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
                                        application.status === 'approved'
                                            ? 'green'
                                            : application.status === 'pending'
                                              ? 'amber'
                                              : 'grey'
                                    }
                                >
                                    {label(application.status)}
                                </Badge>
                            </div>
                            <p className="mt-0.5 text-sm text-muted-ink">
                                {application.brokerEmail}
                                {application.pricingModel === 'commission'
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
                                                decide(application.id, 'reject')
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
                                            decide(application.id, 'revoke')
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
            )}
        </div>
    );
}
