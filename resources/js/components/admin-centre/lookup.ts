import { LineChart } from 'lucide-react';
import { biPage, BI_PAGES } from '@/components/admin-centre/modules/bi/pages';
import type { Go } from '@/components/admin-centre/kit';
import { allItems } from '@/components/admin-centre/nav';
import type { SectionId } from '@/components/admin-centre/nav';
import type { SearchHit } from '@/components/admin-centre/search';

/** The breadcrumb text for a record: its number on the page it belongs to. */
export function recordLabel(section: SectionId, id: string): string {
    if (section === 'account') {
        return (
            {
                profile: 'My profile',
                security: 'Password and security',
                preferences: 'Preferences',
            }[id] ?? id
        );
    }

    if (section === 'bi') {
        return biPage(id)?.label ?? id;
    }

    return /^\d+$/.test(id) ? `#${id}` : id.replace(/_/g, ' ');
}

/** Every page the global search can open. Records are searched on their pages. */
export function searchIndex(go: Go): SearchHit[] {
    const pages: SearchHit[] = BI_PAGES.map((entry) => ({
        id: `bi-${entry.slug}`,
        label: entry.label,
        hint: entry.description,
        group: 'Aire BI',
        icon: LineChart,
        run: () => go('bi', entry.slug),
    }));

    const items = allItems.map((item) => ({
        id: item.id,
        label: item.label,
        hint: item.description,
        group: 'Page',
        icon: item.icon,
        run: () => go(item.id),
    }));

    return [...items, ...pages];
}
