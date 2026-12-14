import { ChevronDown, ChevronRight, LineChart } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCentre } from '@/components/admin-centre/kit';
import {
    BI_GROUPS,
    DEFAULT_PAGE,
    groupOfPage,
} from '@/components/admin-centre/modules/bi/pages';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

const OPEN_KEY = 'shopmate.admin.bi.open.v1';

/*
 * Aire BI inside the Super Admin sidebar: an expandable parent, expandable analytical groups and one child per
 * destination. This is the only primary navigation for Aire BI. The group that holds the open page is expanded and
 * the page itself is highlighted. In the collapsed rail only the parent icon shows, and the mobile drawer reuses
 * this component unchanged.
 */
export function BiSidebarNav({
    compact,
    onNavigate,
}: {
    compact: boolean;
    onNavigate?: () => void;
}) {
    const { go, section, record } = useCentre();
    const active = section === 'bi';
    const page = active ? (record ?? DEFAULT_PAGE.slug) : null;
    const activeGroup = groupOfPage(page)?.title ?? null;

    const box = useRef<HTMLDivElement>(null);
    const [parentOpen, setParentOpen] = useState(false);
    const [open, setOpen] = useState<string[]>([]);

    useEffect(() => {
        try {
            const saved = JSON.parse(
                window.localStorage.getItem(OPEN_KEY) ?? 'null',
            );
            if (saved && typeof saved === 'object') {
                setParentOpen(saved.parent === true);
                if (Array.isArray(saved.groups)) {
                    setOpen(
                        saved.groups.filter(
                            (value: unknown) => typeof value === 'string',
                        ),
                    );
                }
            }
        } catch {
            // A damaged saved state only means the menu starts folded.
        }
    }, []);

    const persist = (parent: boolean, groups: string[]) => {
        window.localStorage.setItem(
            OPEN_KEY,
            JSON.stringify({ parent, groups }),
        );
    };

    // Opening a page, from the menu or from a link in the content, expands the menu down to it.
    useEffect(() => {
        if (!active) {
            return;
        }
        setParentOpen(true);
        if (activeGroup) {
            setOpen((groups) =>
                groups.includes(activeGroup)
                    ? groups
                    : [...groups, activeGroup],
            );
        }
    }, [active, activeGroup]);

    // Bring the open page into view in a long menu.
    useEffect(() => {
        const timer = window.setTimeout(
            () =>
                box.current
                    ?.querySelector('[data-bi-current]')
                    ?.scrollIntoView({ block: 'nearest' }),
            0,
        );

        return () => window.clearTimeout(timer);
    }, [page, parentOpen, open]);

    const toggleParent = () => {
        if (!active) {
            setParentOpen(true);
            persist(true, open);
            go('bi', DEFAULT_PAGE.slug);
            onNavigate?.();

            return;
        }
        setParentOpen(!parentOpen);
        persist(!parentOpen, open);
    };

    const toggleGroup = (title: string) => {
        const next = open.includes(title)
            ? open.filter((value) => value !== title)
            : [...open, title];
        setOpen(next);
        persist(parentOpen, next);
    };

    const parentClass = `relative flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-sm font-medium transition-colors lg:min-h-9 ${
        compact ? 'justify-center px-0' : 'px-3'
    } ${
        active
            ? 'bg-white/12 text-white'
            : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
    }`;

    const parent = (
        <button
            type="button"
            aria-expanded={compact ? undefined : parentOpen}
            aria-current={active && compact ? 'page' : undefined}
            onClick={
                compact
                    ? () => {
                          go('bi', DEFAULT_PAGE.slug);
                          onNavigate?.();
                      }
                    : toggleParent
            }
            className={parentClass}
        >
            {active && (
                <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-sky-400"
                />
            )}
            <LineChart
                aria-hidden="true"
                className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-sky-300' : ''}`}
            />
            <span className={compact ? 'sr-only' : 'flex-1 truncate'}>
                Aire BI
            </span>
            {!compact &&
                (parentOpen ? (
                    <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                ))}
        </button>
    );

    if (compact) {
        return (
            <Tooltip>
                <TooltipTrigger asChild>{parent}</TooltipTrigger>
                <TooltipContent side="right">Aire BI</TooltipContent>
            </Tooltip>
        );
    }

    return (
        <div ref={box}>
            {parent}
            {parentOpen && (
                <ul className="mt-0.5 ml-4 space-y-0.5 border-l border-white/10 pl-2">
                    {BI_GROUPS.map((group) => {
                        const expanded = open.includes(group.title);

                        return (
                            <li key={group.title}>
                                <button
                                    type="button"
                                    aria-expanded={expanded}
                                    onClick={() => toggleGroup(group.title)}
                                    className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] font-semibold lg:min-h-8 ${
                                        group.title === activeGroup
                                            ? 'text-white'
                                            : 'text-blue-100/80 hover:text-white'
                                    }`}
                                >
                                    <span className="flex-1 truncate">
                                        {group.title}
                                    </span>
                                    {expanded ? (
                                        <ChevronDown
                                            aria-hidden="true"
                                            className="h-3 w-3"
                                        />
                                    ) : (
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="h-3 w-3"
                                        />
                                    )}
                                </button>
                                {expanded && (
                                    <ul className="space-y-0.5 pb-1">
                                        {group.pages.map((entry) => {
                                            const current = entry.slug === page;

                                            return (
                                                <li key={entry.slug}>
                                                    <button
                                                        type="button"
                                                        data-bi-current={
                                                            current
                                                                ? ''
                                                                : undefined
                                                        }
                                                        aria-current={
                                                            current
                                                                ? 'page'
                                                                : undefined
                                                        }
                                                        onClick={() => {
                                                            go(
                                                                'bi',
                                                                entry.slug,
                                                            );
                                                            onNavigate?.();
                                                        }}
                                                        className={`flex min-h-10 w-full items-center rounded-lg px-3 text-left text-[13px] lg:min-h-8 ${
                                                            current
                                                                ? 'bg-white/12 font-semibold text-white'
                                                                : 'text-blue-100/70 hover:bg-white/8 hover:text-white'
                                                        }`}
                                                    >
                                                        <span className="truncate">
                                                            {entry.label}
                                                        </span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
