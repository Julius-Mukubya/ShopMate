import { router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import SearchResults from '@/components/navigation/search-results';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import { Spinner } from '@/components/ui/spinner';

/**
 * The desktop search box. Matching products and shops drop down as you type;
 * Enter (or the button) opens the full list of products.
 */
export default function MarketplaceSearch({
    defaultValue = '',
    placeholder = 'What are you looking for?',
    withButton = false,
}: {
    defaultValue?: string;
    placeholder?: string;
    withButton?: boolean;
}) {
    const [query, setQuery] = useState(defaultValue);
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const { add } = useRecentSearches();

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };
        const outside = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        window.addEventListener('keydown', close);
        window.addEventListener('pointerdown', outside);

        return () => {
            window.removeEventListener('keydown', close);
            window.removeEventListener('pointerdown', outside);
        };
    }, [open]);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const search = query.trim();

        if (busy) {
            return;
        }

        add(search);
        router.get('/products', search ? { search } : {}, {
            headers: LOCAL_SPINNER,
            onStart: () => setBusy(true),
            onSuccess: () => setOpen(false),
            onFinish: () => setBusy(false),
        });
    };

    return (
        <div ref={root} className="relative">
            {/* The action keeps search working before the scripts have loaded. */}
            <form
                action="/products"
                method="get"
                role="search"
                onSubmit={submit}
                className="flex w-full items-center"
            >
                <label className="relative block flex-1">
                    <span className="sr-only">Search products and shops</span>
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted-ink"
                    />
                    <input
                        ref={input}
                        type="search"
                        name="search"
                        autoComplete="off"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setOpen(true);
                        }}
                        onFocus={() => setOpen(true)}
                        placeholder={placeholder}
                        aria-expanded={open}
                        className={`h-11 w-full border border-line bg-page pr-9 pl-11 text-base text-ink placeholder:text-muted-ink focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-soft focus:outline-none md:text-sm [&::-webkit-search-cancel-button]:hidden ${withButton ? 'rounded-l-xl' : 'rounded-xl'}`}
                    />
                    {query && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => {
                                setQuery('');
                                input.current?.focus();
                            }}
                            className="absolute top-1/2 right-0 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted-ink hover:text-ink"
                        >
                            <X aria-hidden="true" className="h-4 w-4" />
                        </button>
                    )}
                </label>
                {withButton && (
                    <button
                        type="submit"
                        disabled={busy}
                        className="flex h-11 min-w-24 items-center justify-center rounded-r-xl bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-80"
                    >
                        {busy ? <Spinner /> : 'Search'}
                    </button>
                )}
            </form>
            {open && (
                <div className="absolute top-full left-0 z-50 mt-1.5 max-h-[min(34rem,calc(100dvh-7rem))] w-[min(36rem,100%)] overflow-y-auto overscroll-contain rounded-xl border border-line bg-white shadow-xl">
                    <SearchResults
                        query={query}
                        onQuery={(value) => {
                            setQuery(value);
                            input.current?.focus();
                        }}
                        onDone={() => setOpen(false)}
                    />
                </div>
            )}
        </div>
    );
}
