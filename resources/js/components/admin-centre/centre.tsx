import { Head, router } from '@inertiajs/react';
import { User } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { CentreContext } from '@/components/admin-centre/kit';
import type { Go } from '@/components/admin-centre/kit';
import { recordLabel, searchIndex } from '@/components/admin-centre/lookup';
import {
    Approvals,
    ActivityCentre,
    Overview,
} from '@/components/admin-centre/modules/command';
import {
    Announcements,
    Notifications,
    Reported,
    Support,
} from '@/components/admin-centre/modules/communication';
import {
    Categories,
    Inventory,
    Products,
} from '@/components/admin-centre/modules/catalogue';
import {
    Fees,
    FinanceOverview,
    Payouts,
    Reconciliation,
    Refunds,
    Settlements,
    Transactions,
} from '@/components/admin-centre/modules/finance';
import {
    Analytics,
    Campaigns,
    Featured,
    Homepage,
    Moderation,
    Reviews,
} from '@/components/admin-centre/modules/growth';
import {
    Deliveries,
    Disputes,
    Orders,
    Requests,
} from '@/components/admin-centre/modules/operations';
import {
    Brokers,
    Shops,
    Suppliers,
    Users,
    Verification,
} from '@/components/admin-centre/modules/participants';
import {
    Account,
    Admins,
    Audit,
    Health,
    Roles,
    Settings,
} from '@/components/admin-centre/modules/platform';
import { isSection, legacySections } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import type { SearchHit } from '@/components/admin-centre/search';
import AdminShell from '@/components/admin-centre/shell';
import type { ShellAlert } from '@/components/admin-centre/shell';
import type { AdminProps } from '@/components/admin-centre/types';
import { payouts as samplePayouts } from '@/data/admin/commerce';
import { incidents, services } from '@/data/admin/platform';

export type ModuleProps = { live: AdminProps; record: string | null };

const modules: Record<SectionId, ComponentType<ModuleProps>> = {
    overview: Overview,
    activity: ActivityCentre,
    approvals: Approvals,
    users: Users,
    suppliers: Suppliers,
    brokers: Brokers,
    shops: Shops,
    verification: Verification,
    products: Products,
    categories: Categories,
    inventory: Inventory,
    orders: Orders,
    deliveries: Deliveries,
    requests: Requests,
    disputes: Disputes,
    finance: FinanceOverview,
    transactions: Transactions,
    settlements: Settlements,
    payouts: Payouts,
    refunds: Refunds,
    fees: Fees,
    reconciliation: Reconciliation,
    analytics: Analytics,
    campaigns: Campaigns,
    featured: Featured,
    homepage: Homepage,
    moderation: Moderation,
    reviews: Reviews,
    notifications: Notifications,
    announcements: Announcements,
    support: Support,
    reported: Reported,
    admins: Admins,
    roles: Roles,
    audit: Audit,
    health: Health,
    settings: Settings,
    account: Account,
};

const readLocation = (): { section: SectionId; record: string | null } => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('section');
    const section = isSection(raw)
        ? raw
        : raw && legacySections[raw]
          ? legacySections[raw]
          : 'overview';

    return { section, record: params.get('record') };
};

/**
 * The Super Admin Centre. Pages and records are kept in the address
 * (?section=…&record=…), so links, reloads and the back button work.
 */
export default function AdminCentre({ live }: { live: AdminProps }) {
    const [place, setPlace] = useState<{
        section: SectionId;
        record: string | null;
    }>(() =>
        typeof window === 'undefined'
            ? { section: 'overview', record: null }
            : readLocation(),
    );

    useEffect(() => {
        const onPop = () => setPlace(readLocation());
        window.addEventListener('popstate', onPop);

        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const go: Go = useCallback((section, record = null) => {
        const url = new URL(window.location.href);
        // Leaving the users page drops its server search.
        ['people_q', 'people', 'page'].forEach((key) =>
            section === 'users' ? null : url.searchParams.delete(key),
        );
        if (section === 'overview') {
            url.searchParams.delete('section');
        } else {
            url.searchParams.set('section', section);
        }
        if (record) {
            url.searchParams.set('record', record);
        } else {
            url.searchParams.delete('record');
        }
        window.history.pushState(window.history.state, '', url);
        setPlace({ section, record });
        window.scrollTo({ top: 0 });
    }, []);

    const pendingPayouts = live.dbPayouts.filter(
        (row) => row.status === 'Pending',
    ).length;
    const openCases = live.dbSupportCases.filter(
        (row) => row.status !== 'Resolved',
    ).length;
    const approvals =
        live.liveStats.pendingModerationCount + pendingPayouts + openCases;

    const badges: Partial<Record<SectionId, number>> = {
        approvals: approvals || undefined,
        products: live.liveStats.pendingModerationCount || undefined,
        payouts: pendingPayouts || undefined,
        support: openCases || undefined,
    };

    const alerts: ShellAlert[] = [
        ...incidents
            .filter((row) => row.status !== 'resolved')
            .map((row) => ({
                id: row.id,
                text: row.title,
                when: row.impact,
                tone: 'warn' as const,
                section: 'health' as SectionId,
                sample: true,
            })),
        ...services
            .filter((row) => row.status === 'down')
            .map((row) => ({
                id: row.name,
                text: `${row.name} is down`,
                when: row.detail,
                tone: 'bad' as const,
                section: 'health' as SectionId,
                sample: true,
            })),
    ];

    const notifications: ShellAlert[] = [
        ...(live.liveStats.pendingModerationCount > 0
            ? [
                  {
                      id: 'live-moderation',
                      text: `${live.liveStats.pendingModerationCount} product${live.liveStats.pendingModerationCount === 1 ? '' : 's'} waiting for review`,
                      when: 'Live',
                      tone: 'warn' as const,
                      section: 'products' as SectionId,
                  },
              ]
            : []),
        ...(openCases > 0
            ? [
                  {
                      id: 'live-support',
                      text: `${openCases} support case${openCases === 1 ? '' : 's'} open`,
                      when: 'Live',
                      tone: 'info' as const,
                      section: 'support' as SectionId,
                  },
              ]
            : []),
        ...(pendingPayouts > 0
            ? [
                  {
                      id: 'live-payouts',
                      text: `${pendingPayouts} payout request${pendingPayouts === 1 ? '' : 's'} pending`,
                      when: 'Live',
                      tone: 'info' as const,
                      section: 'payouts' as SectionId,
                  },
              ]
            : []),
        ...samplePayouts
            .filter((row) => row.status === 'failed')
            .slice(0, 1)
            .map((row) => ({
                id: row.id,
                text: `Payout ${row.id} failed at the provider`,
                when: 'Today',
                tone: 'bad' as const,
                section: 'payouts' as SectionId,
                record: row.id,
                sample: true,
            })),
    ];

    const entries = useMemo(() => searchIndex(go), [go]);
    const liveSearch = useCallback(
        (query: string): SearchHit[] => [
            {
                id: `people-${query}`,
                label: `Search real accounts for “${query}”`,
                hint: 'Live search by name, email or phone',
                group: 'Live',
                icon: User,
                run: () => {
                    const url = new URL(window.location.href);
                    url.searchParams.set('section', 'users');
                    url.searchParams.delete('record');
                    url.searchParams.set('people_q', query);
                    url.searchParams.delete('page');
                    setPlace({ section: 'users', record: null });
                    router.get(
                        url.pathname + url.search,
                        {},
                        { only: ['people'], preserveState: true },
                    );
                },
            },
        ],
        [],
    );

    const Module = modules[place.section];

    return (
        <CentreContext.Provider
            value={{ go, section: place.section, record: place.record }}
        >
            <Head title="Super Admin Centre — ShopMate" />
            <AdminShell
                badges={badges}
                recordLabel={
                    place.record
                        ? recordLabel(place.section, place.record)
                        : null
                }
                approvals={approvals}
                alerts={alerts}
                notifications={notifications}
                searchEntries={entries}
                liveSearch={liveSearch}
            >
                <Module
                    key={`${place.section}-${place.record ?? ''}`}
                    live={live}
                    record={place.record}
                />
            </AdminShell>
        </CentreContext.Provider>
    );
}
