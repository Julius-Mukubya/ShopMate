import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { ProductCardData } from '@/lib/shop';

const VIEWED_KEY = 'shopmate_viewed';
const LOCATION_KEY = 'shopmate_location';
export const LOCATION_EVENT = 'shopmate:location';

/** Product ids this browser viewed, newest first. Kept only on the device. */
export const viewedIds = (): number[] => {
    try {
        const ids: unknown = JSON.parse(
            window.localStorage.getItem(VIEWED_KEY) ?? '[]',
        );

        return Array.isArray(ids)
            ? ids.filter((id): id is number => Number.isInteger(id))
            : [];
    } catch {
        return [];
    }
};

export const rememberViewed = (id: number) => {
    const ids = [id, ...viewedIds().filter((item) => item !== id)].slice(0, 12);
    window.localStorage.setItem(VIEWED_KEY, JSON.stringify(ids));
};

/**
 * The products this shopper looked at, newest first, with today's prices.
 *
 * A signed-in person has their own list, kept on their account (the server records it as they browse), so two people
 * sharing a device never see each other's. Only a visitor who is not signed in uses this browser's list. Empty until
 * something was viewed, so a row built on it hides itself.
 */
export function useViewedProducts(exclude: number[] = []): ProductCardData[] {
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const signedIn = Boolean(auth?.user);
    const skip = exclude.join(',');
    const [cards, setCards] = useState<ProductCardData[]>([]);

    useEffect(() => {
        const hide = new Set(skip === '' ? [] : skip.split(',').map(Number));
        const ids = viewedIds().filter((id) => !hide.has(id));
        const url = signedIn
            ? '/recently-viewed'
            : ids.length > 0
              ? `/recently-viewed?ids=${ids.join(',')}`
              : null;

        if (url === null) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCards([]);

            return;
        }

        const controller = new AbortController();
        fetch(url, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : []))
            .then((found: ProductCardData[]) =>
                setCards(found.filter((card) => !hide.has(card.id))),
            )
            .catch(() => {});

        return () => controller.abort();
    }, [signedIn, skip]);

    return cards;
}

/**
 * The shopper's town: from the account when signed in, otherwise what they
 * chose in this browser. Updates when they change it in the header.
 */
export function useShopperCity(): string {
    const { auth } = usePage<{
        auth?: { user?: { shipping_city?: string | null } | null };
    }>().props;
    const [stored, setStored] = useState('');

    useEffect(() => {
        const read = () =>
            setStored(window.localStorage.getItem(LOCATION_KEY) ?? '');
        read();
        window.addEventListener(LOCATION_EVENT, read);
        window.addEventListener('storage', read);

        return () => {
            window.removeEventListener(LOCATION_EVENT, read);
            window.removeEventListener('storage', read);
        };
    }, []);

    return (auth?.user?.shipping_city || stored).trim();
}

/**
 * Whether a shop's location ("Nakawa, Kampala") is in or near the shopper's
 * town: either names the other, or they share a place name.
 */
export const isNear = (shopLocation: string | null, city: string) => {
    if (!shopLocation || !city) return false;

    const parts = (value: string) =>
        value
            .toLowerCase()
            .split(/[,/]/)
            .map((part) => part.trim())
            .filter(Boolean);
    const shop = parts(shopLocation);

    return parts(city).some((place) =>
        shop.some((name) => name.includes(place) || place.includes(name)),
    );
};
