import { Head } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AdminCentre from '@/components/admin-centre/centre';
import { CentreContext } from '@/components/admin-centre/kit';
import type { Go } from '@/components/admin-centre/kit';
import { Account } from '@/components/admin-centre/modules/account';
import { LiveSection } from '@/components/admin-centre/modules/live';
import { allItems, isSection, itemOf } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import type { AdminProps } from '@/components/admin-centre/types';
import WorkspaceShell from '@/components/workspace/workspace-shell';
import type { WorkspaceNavItem } from '@/components/workspace/workspace-shell';

/** Older ?section= values from the previous staff workspaces. */
const legacy: Record<string, SectionId> = {
    catalog: 'products',
    suppliers: 'verification',
};

/**
 * Superadmins get the full Super Admin Centre. Operations, Support and
 * Finance get the same pages, limited to the ones their role may open; the
 * server checks every request again.
 */
export default function AdminDashboard(props: AdminProps) {
    if (props.workspace === 'Superadmin') {
        return <AdminCentre live={props} />;
    }

    return <StaffWorkspace {...props} />;
}

function StaffWorkspace(props: AdminProps) {
    const pages = useMemo(
        () =>
            allItems
                .map((item) => item.id)
                .filter((id) => props.centrePages.includes(id)),
        [props.centrePages],
    );

    const read = useCallback((): {
        section: SectionId;
        record: string | null;
    } => {
        const params = new URLSearchParams(window.location.search);
        const raw = params.get('section');
        const wanted = raw && legacy[raw] ? legacy[raw] : raw;
        const section =
            isSection(wanted) && pages.includes(wanted) ? wanted : 'overview';

        return {
            section,
            record: section === wanted ? params.get('record') : null,
        };
    }, [pages]);

    const [place, setPlace] = useState<{
        section: SectionId;
        record: string | null;
    }>(() =>
        typeof window === 'undefined'
            ? { section: 'overview', record: null }
            : read(),
    );

    useEffect(() => {
        const onPop = () => setPlace(read());
        window.addEventListener('popstate', onPop);

        return () => window.removeEventListener('popstate', onPop);
    }, [read]);

    const go: Go = useCallback(
        (section, record = null) => {
            if (!pages.includes(section)) {
                toast.info('That page is not part of your workspace.');

                return;
            }
            const url = new URL(window.location.href);
            ['q', 'page'].forEach((key) => url.searchParams.delete(key));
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
        },
        [pages],
    );

    const items: WorkspaceNavItem<SectionId>[] = pages.map((id) => ({
        id,
        label: itemOf(id).label,
        icon: itemOf(id).icon,
    }));

    const firstName = props.actorName.split(' ')[0];

    return (
        <WorkspaceShell
            workspace={props.workspace}
            items={items}
            active={place.section}
            onSelect={(id) => go(id)}
            title={
                place.section === 'overview'
                    ? `Welcome back, ${firstName}`
                    : itemOf(place.section).label
            }
            subtitle={
                place.section === 'overview'
                    ? `${props.workspace} · ${new Intl.DateTimeFormat('en-UG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}`
                    : undefined
            }
        >
            <Head title={`${props.workspace} workspace — Aire`} />
            <CentreContext.Provider
                value={{ go, section: place.section, record: place.record }}
            >
                {place.section === 'account' ? (
                    <Account live={props} record={place.record} />
                ) : (
                    <LiveSection
                        key={`${place.section}-${place.record ?? ''}`}
                        section={place.section}
                        record={place.record}
                    />
                )}
            </CentreContext.Provider>
        </WorkspaceShell>
    );
}
