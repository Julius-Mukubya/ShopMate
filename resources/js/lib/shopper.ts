import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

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
