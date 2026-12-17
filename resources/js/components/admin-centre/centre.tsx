import { Head } from '@inertiajs/react';
import { User } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CentreContext } from '@/components/admin-centre/kit';
import type { Go } from '@/components/admin-centre/kit';
import { useLiveCounts } from '@/components/admin-centre/live-pulse';
import { recordLabel, searchIndex } from '@/components/admin-centre/lookup';
import { Account } from '@/components/admin-centre/modules/account';
import { BiWorkspace } from '@/components/admin-centre/modules/bi';
import { chapterOf } from '@/components/admin-centre/modules/guide/book';
import { SystemGuide } from '@/components/admin-centre/modules/guide/view';
import { HomepageManager } from '@/components/admin-centre/modules/homepage';
import { LiveSection } from '@/components/admin-centre/modules/live';
import { isSection, legacySections } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import type { SearchHit } from '@/components/admin-centre/search';
import AdminShell from '@/components/admin-centre/shell';
import type { ShellAlert } from '@/components/admin-centre/shell';
import type { AdminProps } from '@/components/admin-centre/types';

export type ModuleProps = { live: AdminProps; record: string | null };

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

    const [searchKey, setSearchKey] = useState(0);

    const go: Go = useCallback((section, record = null) => {
        const url = new URL(window.location.href);
        // A search started from the top bar belongs to one page only.
        ['q', 'people_q', 'people', 'page'].forEach((key) =>
            url.searchParams.delete(key),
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

    // The counts the page arrived with, then the live ones as they change.
    const counts = useLiveCounts();
    const pendingModeration =
        counts?.products ?? live.liveStats.pendingModerationCount;
    const pendingPayouts =
        counts?.payouts ??
        live.dbPayouts.filter((row) => row.status === 'Pending').length;
    const openCases =
        counts?.support ??
        live.dbSupportCases.filter((row) => row.status !== 'Resolved').length;
    const approvals = pendingModeration + pendingPayouts + openCases;

    const badges: Partial<Record<SectionId, number>> = {
        approvals: approvals || undefined,
        products: pendingModeration || undefined,
        payouts: pendingPayouts || undefined,
        support: openCases || undefined,
    };

    // Problems found by System Health are listed on that page.
    const alerts: ShellAlert[] = [];

    const notifications: ShellAlert[] = [
        ...(pendingModeration > 0
            ? [
                  {
                      id: 'live-moderation',
                      text: `${pendingModeration} product${pendingModeration === 1 ? '' : 's'} waiting for review`,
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
                    go('users');
                    const url = new URL(window.location.href);
                    url.searchParams.set('q', query);
                    window.history.replaceState(window.history.state, '', url);
                    setPlace({ section: 'users', record: null });
                    setSearchKey((key) => key + 1);
                },
            },
        ],
        [go],
    );

    return (
        <CentreContext.Provider
            value={{ go, section: place.section, record: place.record }}
        >
            <Head title="Super Admin Centre — Aire" />
            <AdminShell
                badges={badges}
                recordLabel={
                    place.record
                        ? place.section === 'guide'
                            ? (chapterOf(place.record.split('~')[0])?.title ??
                              'System Guide')
                            : recordLabel(place.section, place.record)
                        : null
                }
                approvals={approvals}
                alerts={alerts}
                notifications={notifications}
                searchEntries={entries}
                liveSearch={liveSearch}
            >
                {place.section === 'account' ? (
                    <Account live={live} record={place.record} />
                ) : place.section === 'homepage' ? (
                    <HomepageManager />
                ) : place.section === 'bi' ? (
                    <BiWorkspace />
                ) : place.section === 'guide' ? (
                    <SystemGuide record={place.record} />
                ) : (
                    <>
                        <LiveSection
                            key={`${place.section}-${place.record ?? ''}-${searchKey}`}
                            section={place.section}
                            record={place.record}
                        />
                    </>
                )}
            </AdminShell>
        </CentreContext.Provider>
    );
}
