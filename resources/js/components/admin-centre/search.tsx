import { Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

export type SearchHit = {
    id: string;
    label: string;
    hint: string;
    group: string;
    icon: LucideIcon;
    /** Real records or a page; sample records are marked. */
    sample?: boolean;
    run: () => void;
};

/**
 * Finds pages, and records by name or reference. Sample records are labelled.
 * `live` adds hits that depend on the words typed, such as a real search.
 */
export default function AdminSearch({
    entries,
    live,
    autoFocus = false,
    onDone,
}: {
    entries: SearchHit[];
    live?: (query: string) => SearchHit[];
    autoFocus?: boolean;
    onDone?: () => void;
}) {
    const listId = useId();
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [index, setIndex] = useState(0);
    const [open, setOpen] = useState(false);
    const needle = query.trim().toLowerCase();

    const matches = useMemo(() => {
        if (needle.length < 2) {
            return [];
        }

        const found = entries
            .filter((entry) =>
                `${entry.label} ${entry.hint} ${entry.id}`
                    .toLowerCase()
                    .includes(needle),
            )
            .slice(0, 10);

        return [...(live?.(query.trim()) ?? []), ...found];
    }, [entries, live, needle, query]);

    useEffect(() => {
        const onKey = (event: globalThis.KeyboardEvent) => {
            if (
                event.key === '/' &&
                !(event.target instanceof HTMLInputElement) &&
                !(event.target instanceof HTMLTextAreaElement)
            ) {
                event.preventDefault();
                input.current?.focus();
            }
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const choose = (hit: SearchHit) => {
        setQuery('');
        setOpen(false);
        hit.run();
        onDone?.();
    };

    const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown' && matches.length > 0) {
            event.preventDefault();
            setIndex((current) => (current + 1) % matches.length);
        } else if (event.key === 'ArrowUp' && matches.length > 0) {
            event.preventDefault();
            setIndex(
                (current) => (current - 1 + matches.length) % matches.length,
            );
        } else if (event.key === 'Enter' && matches[index]) {
            event.preventDefault();
            choose(matches[index]);
        } else if (event.key === 'Escape') {
            setOpen(false);
            setQuery('');
            onDone?.();
        }
    };

    return (
        <div className="relative">
            <label className="relative block">
                <span className="sr-only">
                    Search people, shops, products, orders and references
                </span>
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
                />
                <input
                    ref={input}
                    type="search"
                    role="combobox"
                    aria-expanded={open && matches.length > 0}
                    aria-controls={listId}
                    aria-activedescendant={
                        open && matches[index]
                            ? `${listId}-${index}`
                            : undefined
                    }
                    autoFocus={autoFocus}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setIndex(0);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => window.setTimeout(() => setOpen(false), 150)}
                    onKeyDown={onKey}
                    placeholder="Search people, orders, references…"
                    className="block h-10 w-full rounded-xl border border-line bg-page/70 pr-10 pl-9 text-base text-ink placeholder:text-muted-ink focus:border-brand focus:bg-white focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm"
                />
                <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 text-[11px] text-muted-ink lg:block">
                    /
                </kbd>
            </label>
            {open && needle.length >= 2 && (
                <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                    {matches.length === 0 ? (
                        <p className="px-4 py-3 text-sm text-muted-ink">
                            Nothing found for “{query.trim()}”.
                        </p>
                    ) : (
                        <ul
                            id={listId}
                            role="listbox"
                            className="max-h-96 overflow-y-auto py-1"
                        >
                            {matches.map((hit, position) => {
                                const Icon = hit.icon;

                                return (
                                    <li
                                        key={`${hit.group}-${hit.id}`}
                                        id={`${listId}-${position}`}
                                        role="option"
                                        aria-selected={position === index}
                                        onMouseDown={(event) => {
                                            event.preventDefault();
                                            choose(hit);
                                        }}
                                        onMouseEnter={() => setIndex(position)}
                                        className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${position === index ? 'bg-brand-light' : ''}`}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0 text-brand"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">
                                                {hit.label}
                                            </span>
                                            <span className="block truncate text-xs text-muted-ink">
                                                {hit.group} · {hit.hint}
                                            </span>
                                        </span>
                                        {hit.sample && (
                                            <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                                                Sample
                                            </span>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
