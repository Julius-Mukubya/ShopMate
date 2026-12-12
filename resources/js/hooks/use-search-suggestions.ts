import { useEffect, useState } from 'react';

export type SuggestedProduct = {
    id: number;
    name: string;
    price: number;
    priceVaries: boolean;
    image: string | null;
    seller: string;
    stock: string;
    inStock: boolean;
};

export type SuggestedShop = {
    id: number;
    name: string;
    logo: string | null;
    category: string | null;
    isVerified: boolean;
};

export type SuggestedBroker = {
    id: number;
    name: string;
    slug: string;
    logo: string | null;
};

export type Suggestions = {
    query: string;
    products: SuggestedProduct[];
    productTotal: number;
    shops: SuggestedShop[];
    shopTotal: number;
    brokers: SuggestedBroker[];
    brokerTotal: number;
    categories: { id: string; name: string }[];
};

/** Wait for a pause in typing, so each keystroke is not a request. */
const DELAY_MS = 250;
export const MIN_LENGTH = 2;
const cache = new Map<string, Suggestions>();

/**
 * Matching products, shops and categories for what is being typed, fetched
 * from /search/suggestions after a short pause. Older requests are cancelled
 * and answers are remembered for the session.
 */
export function useSearchSuggestions(query: string) {
    const term = query.trim();
    const enabled = term.length >= MIN_LENGTH;
    const [result, setResult] = useState<{
        term: string;
        data: Suggestions | null;
    }>({ term: '', data: null });
    const [attempt, setAttempt] = useState(0);
    const cached = enabled ? cache.get(term.toLowerCase()) : undefined;

    useEffect(() => {
        if (!enabled || cached) {
            return;
        }

        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch(
                    `/search/suggestions?q=${encodeURIComponent(term)}`,
                    {
                        signal: controller.signal,
                        headers: { Accept: 'application/json' },
                    },
                );

                if (!response.ok) {
                    throw new Error(String(response.status));
                }

                const data = (await response.json()) as Suggestions;
                cache.set(term.toLowerCase(), data);
                setResult({ term, data });
            } catch (error) {
                if ((error as Error).name !== 'AbortError') {
                    // null data for this term means "failed"; retry() tries again.
                    setResult({ term, data: null });
                }
            }
        }, DELAY_MS);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [term, enabled, cached, attempt]);

    const data = cached ?? (result.term === term ? result.data : null);

    return {
        enabled,
        data,
        loading: enabled && !data && result.term !== term,
        failed: enabled && !data && result.term === term,
        retry: () => {
            setResult({ term: '', data: null });
            setAttempt((value) => value + 1);
        },
    };
}
