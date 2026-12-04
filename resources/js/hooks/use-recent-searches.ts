import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'aire.recent-searches';
const MAX = 6;
const listeners = new Set<() => void>();
const NONE: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: NONE };

function read(): string[] {
    try {
        const raw = window.localStorage.getItem(KEY);

        if (raw === cache.raw) {
            return cache.list;
        }

        const parsed: unknown = raw ? JSON.parse(raw) : [];
        const list = Array.isArray(parsed)
            ? parsed.filter((item): item is string => typeof item === 'string')
            : NONE;
        cache = { raw, list };

        return list;
    } catch {
        return NONE;
    }
}

function write(list: string[]) {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
        // Storage can be full or blocked; recent searches are optional.
    }

    listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener('storage', listener);

    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
};

/** The shopper's last few searches, kept on this device only. */
export function useRecentSearches() {
    const recent = useSyncExternalStore(subscribe, read, () => NONE);

    const add = useCallback((term: string) => {
        const clean = term.trim();

        if (clean.length < 2) {
            return;
        }

        write(
            [
                clean,
                ...read().filter(
                    (item) => item.toLowerCase() !== clean.toLowerCase(),
                ),
            ].slice(0, MAX),
        );
    }, []);
    const remove = useCallback(
        (term: string) => write(read().filter((item) => item !== term)),
        [],
    );
    const clear = useCallback(() => write([]), []);

    return { recent, add, remove, clear };
}
