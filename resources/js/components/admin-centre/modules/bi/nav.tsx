import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ModuleMeta } from './types';

/** Related analytical sections, so sixteen sections sit behind a handful of menus. */
export const GROUPS: { label: string; modules: string[] }[] = [
    { label: 'Overview', modules: ['executive', 'insights'] },
    {
        label: 'Commerce',
        modules: ['sales', 'financial', 'products', 'categories'],
    },
    {
        label: 'Customers and market',
        modules: ['customers', 'demand', 'geography', 'time'],
    },
    { label: 'Businesses', modules: ['businesses', 'operations'] },
    { label: 'Marketing and usage', modules: ['marketing', 'usage'] },
    { label: 'Reports and settings', modules: ['reports', 'health'] },
];

function Menu({
    label,
    items,
    current,
    onPick,
}: {
    label: string;
    items: ModuleMeta[];
    current: string;
    onPick: (id: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const active = items.some((m) => m.id === current);

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (e: MouseEvent) => {
            if (!box.current?.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', key);

        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', key);
        };
    }, [open]);

    return (
        <div ref={box} className="relative">
            <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={`flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${active ? 'bg-navy text-white' : 'bg-white text-slate-700 ring-1 ring-line hover:bg-page'}`}
            >
                {label}
                {active && (
                    <span className="hidden text-xs font-normal opacity-80 lg:inline">
                        ·{' '}
                        {items
                            .find((m) => m.id === current)
                            ?.label.replace(' Intelligence', '')}
                    </span>
                )}
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            {open && (
                <ul
                    role="menu"
                    className="absolute left-0 z-30 mt-1 min-w-56 rounded-xl border border-line bg-white p-1 shadow-lg"
                >
                    {items.map((m) => (
                        <li key={m.id} role="none">
                            <button
                                type="button"
                                role="menuitem"
                                aria-current={
                                    m.id === current ? 'page' : undefined
                                }
                                onClick={() => {
                                    setOpen(false);
                                    onPick(m.id);
                                }}
                                className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${m.id === current ? 'bg-brand-light font-semibold text-brand' : 'hover:bg-page'}`}
                            >
                                {m.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function SectionNav({
    modules,
    current,
    onPick,
}: {
    modules: ModuleMeta[];
    current: string;
    onPick: (id: string) => void;
}) {
    const known = new Set(GROUPS.flatMap((g) => g.modules));
    const groups = GROUPS.map((g) => ({
        label: g.label,
        items: g.modules.flatMap((id) => modules.filter((m) => m.id === id)),
    }));
    const extra = modules.filter((m) => !known.has(m.id));

    if (extra.length > 0) {
        groups.push({ label: 'More', items: extra });
    }

    return (
        <>
            <label className="block text-xs font-medium md:hidden">
                Section
                <select
                    value={current}
                    onChange={(e) => onPick(e.target.value)}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm"
                >
                    {groups.map((g) => (
                        <optgroup key={g.label} label={g.label}>
                            {g.items.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.label}
                                </option>
                            ))}
                        </optgroup>
                    ))}
                </select>
            </label>
            <nav
                aria-label="Aire BI sections"
                className="hidden flex-wrap gap-1.5 md:flex"
            >
                {groups
                    .filter((g) => g.items.length > 0)
                    .map((g) => (
                        <Menu
                            key={g.label}
                            label={g.label}
                            items={g.items}
                            current={current}
                            onPick={onPick}
                        />
                    ))}
            </nav>
        </>
    );
}
