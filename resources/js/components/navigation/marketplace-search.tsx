import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import type { FormEvent } from 'react';

/** Searches the real catalogue: product names, descriptions and shop names. */
export default function MarketplaceSearch({
    defaultValue = '',
    placeholder = 'What are you looking for?',
    withButton = false,
}: {
    defaultValue?: string;
    placeholder?: string;
    withButton?: boolean;
}) {
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get('search');
        const search = typeof value === 'string' ? value.trim() : '';
        router.get('/products', search ? { search } : {});
    };

    return (
        // The action keeps search working before the scripts have loaded.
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
                    type="search"
                    name="search"
                    enterKeyHint="search"
                    defaultValue={defaultValue}
                    placeholder={placeholder}
                    className={`h-11 w-full border border-line bg-page pr-3 pl-11 text-base text-ink placeholder:text-muted-ink focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-soft focus:outline-none md:text-sm ${withButton ? 'rounded-l-xl' : 'rounded-xl'}`}
                />
            </label>
            {withButton && (
                <button
                    type="submit"
                    className="h-11 rounded-r-xl bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                    Search
                </button>
            )}
        </form>
    );
}
