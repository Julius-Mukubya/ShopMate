import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { buttonClass, inputClass } from '@/lib/shop';

/** A small search box that reloads the page with ?search=, keeping other filters. */
export default function BrokerSearch({
    path,
    initial,
    label,
    keep = {},
}: {
    path: string;
    initial: string;
    label: string;
    /** Other filters to keep, such as the chosen category. */
    keep?: Record<string, string>;
}) {
    const [value, setValue] = useState(initial);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        router.get(
            path,
            {
                ...Object.fromEntries(
                    Object.entries(keep).filter(([, v]) => v !== ''),
                ),
                ...(value.trim() ? { search: value.trim() } : {}),
            },
            { preserveScroll: true },
        );
    };

    return (
        <form onSubmit={submit} role="search" className="flex gap-2">
            <label className="relative min-w-0 flex-1">
                <span className="sr-only">{label}</span>
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3 left-3 h-5 w-5 text-muted-ink"
                />
                <input
                    type="search"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    placeholder={label}
                    className={`${inputClass} w-full pl-10`}
                />
            </label>
            <button type="submit" className={buttonClass}>
                Search
            </button>
        </form>
    );
}
