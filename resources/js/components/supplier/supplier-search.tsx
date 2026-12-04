import { Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';

export type SearchEntry = {
    id: string;
    label: string;
    hint: string;
    icon: LucideIcon;
    run: () => void;
};

/**
 * "Search or jump to": finds a page or action in the Supplier Centre as you
 * type. It does not search orders or products yet.
 */
export default function SupplierSearch({
    entries,
    autoFocus = false,
    onDone,
}: {
    entries: SearchEntry[];
    autoFocus?: boolean;
    onDone?: () => void;
}) {
    const listId = useId();
    const [query, setQuery] = useState('');
    const [index, setIndex] = useState(0);
    const [open, setOpen] = useState(false);
    const needle = query.trim().toLowerCase();
    const matches = needle
        ? entries.filter((entry) =>
              `${entry.label} ${entry.hint}`.toLowerCase().includes(needle),
          )
        : [];

    const choose = (entry: SearchEntry) => {
        setQuery('');
        setOpen(false);
        entry.run();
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
        <div className="relative w-full">
            <label className="relative block">
                <span className="sr-only">Search or jump to a page</span>
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
                />
                <input
                    type="search"
                    value={query}
                    autoFocus={autoFocus}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setIndex(0);
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 120)}
                    onKeyDown={onKey}
                    placeholder="Search or jump to…"
                    role="combobox"
                    aria-expanded={open && needle !== ''}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    className="h-10 w-full rounded-xl border border-line bg-page pr-3 pl-9 text-base text-ink placeholder:text-muted-ink focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-soft focus:outline-none md:text-sm"
                />
            </label>
            {open && needle !== '' && (
                <ul
                    id={listId}
                    role="listbox"
                    className="absolute top-full right-0 left-0 z-50 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-lg"
                >
                    {matches.length === 0 ? (
                        <li className="px-3 py-3 text-sm text-muted-ink">
                            Nothing matches “{query}”. You can jump to a page or
                            action here.
                        </li>
                    ) : (
                        matches.map((entry, position) => {
                            const Icon = entry.icon;

                            return (
                                <li
                                    key={entry.id}
                                    role="option"
                                    aria-selected={position === index}
                                >
                                    <button
                                        type="button"
                                        // Chosen before the input loses focus.
                                        onMouseDown={(event) => {
                                            event.preventDefault();
                                            choose(entry);
                                        }}
                                        onMouseEnter={() => setIndex(position)}
                                        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm ${position === index ? 'bg-brand-light text-brand' : 'text-ink'}`}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0"
                                        />
                                        <span className="flex-1 font-medium">
                                            {entry.label}
                                        </span>
                                        <span className="text-xs text-muted-ink">
                                            {entry.hint}
                                        </span>
                                    </button>
                                </li>
                            );
                        })
                    )}
                </ul>
            )}
        </div>
    );
}
