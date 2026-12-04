import { router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import SearchResults from '@/components/navigation/search-results';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import { Spinner } from '@/components/ui/spinner';

/** The search icon in the phone header. */
export function SearchTrigger({ onOpen }: { onOpen: () => void }) {
    return (
        <button
            type="button"
            aria-label="Search"
            aria-expanded={false}
            onClick={onOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink active:bg-page"
        >
            <Search aria-hidden="true" className="h-5.5 w-5.5" />
        </button>
    );
}

/**
 * The phone header while searching: the logo row turns into a search box, and
 * results appear beneath it over the page. The page itself stays where it is;
 * closing (or tapping the dimmed page) restores the header.
 */
export function MobileSearchBar({
    defaultValue = '',
    onClose,
}: {
    defaultValue?: string;
    onClose: () => void;
}) {
    const [query, setQuery] = useState(defaultValue);
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const { add } = useRecentSearches();
    const term = query.trim();

    useEffect(() => {
        input.current?.focus();
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', close);

        return () => window.removeEventListener('keydown', close);
    }, [onClose]);

    // Enter or the keyboard's search key: the full list of matching products.
    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (!term || busy) {
            return;
        }

        add(term);
        router.get(
            '/products',
            { search: term },
            {
                headers: LOCAL_SPINNER,
                onStart: () => setBusy(true),
                onSuccess: onClose,
                onFinish: () => setBusy(false),
            },
        );
    };

    return (
        <>
            <button
                type="button"
                tabIndex={-1}
                aria-label="Close search"
                onClick={onClose}
                className="fixed inset-x-0 top-14 bottom-0 cursor-default bg-black/35"
            />
            <form
                role="search"
                onSubmit={submit}
                className="flex h-full w-full items-center gap-1 pr-1 pl-3"
            >
                <label className="relative block min-w-0 flex-1">
                    <span className="sr-only">Search products and shops</span>
                    {busy ? (
                        <Spinner className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-brand" />
                    ) : (
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted-ink"
                        />
                    )}
                    <input
                        ref={input}
                        type="search"
                        name="search"
                        autoComplete="off"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search products and shops"
                        className="h-11 w-full rounded-xl border border-line bg-page pr-10 pl-10 text-base text-ink placeholder:text-muted-ink focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-soft focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                    />
                    {query && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => {
                                setQuery('');
                                input.current?.focus();
                            }}
                            className="absolute top-1/2 right-0 flex h-11 w-10 -translate-y-1/2 items-center justify-center text-muted-ink"
                        >
                            <X aria-hidden="true" className="h-4.5 w-4.5" />
                        </button>
                    )}
                </label>
                <button
                    type="button"
                    aria-label="Close search"
                    onClick={onClose}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-page"
                >
                    <X aria-hidden="true" className="h-5.5 w-5.5" />
                </button>
            </form>
            <div className="absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-b border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-lg">
                <SearchResults
                    query={query}
                    onQuery={(value) => {
                        setQuery(value);
                        input.current?.focus();
                    }}
                    onDone={onClose}
                />
            </div>
        </>
    );
}
