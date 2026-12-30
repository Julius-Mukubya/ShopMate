/**
 * Browser location for Aire. Everything goes through our own endpoint
 * (`/location/device`); the browser never talks to a mapping service.
 * Replies carry areas only, never coordinates.
 */

export type DeviceFix = {
    latitude: number;
    longitude: number;
    accuracy: number | null;
};

export type SharedArea = {
    district: string | null;
    city: string | null;
    town: string | null;
    division: string | null;
    resolution: string;
};

export type DeviceStatus = {
    shared: boolean;
    captured_at: string | null;
    area: SharedArea | null;
};

const xsrf = () => {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
};

export const locationSupported = () =>
    typeof navigator !== 'undefined' && 'geolocation' in navigator;

/** Asks the browser, which shows its own permission dialog. One reading, no tracking. */
export function readPosition(
    options: { fresh?: boolean } = {},
): Promise<DeviceFix> {
    return new Promise((resolve, reject) => {
        if (!locationSupported()) {
            reject(new Error('unsupported'));

            return;
        }

        navigator.geolocation.getCurrentPosition(
            (p) =>
                resolve({
                    latitude: p.coords.latitude,
                    longitude: p.coords.longitude,
                    accuracy: Number.isFinite(p.coords.accuracy)
                        ? Math.round(p.coords.accuracy)
                        : null,
                }),
            (e) =>
                reject(
                    new Error(
                        e.code === 1
                            ? 'denied'
                            : e.code === 3
                              ? 'timeout'
                              : 'unavailable',
                    ),
                ),
            options.fresh
                ? // Where the device is this moment: never a reading the browser kept from earlier.
                  { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
                : {
                      enableHighAccuracy: false,
                      timeout: 15_000,
                      maximumAge: 300_000,
                  },
        );
    });
}

async function call<T>(method: string, body?: unknown): Promise<T> {
    const response = await fetch('/location/device', {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': xsrf(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
        throw new Error('failed');
    }

    return (await response.json()) as T;
}

export const shareLocation = (fix: DeviceFix) =>
    call<{ stored: boolean; reason: string | null; area: SharedArea | null }>(
        'POST',
        fix,
    );

export const locationStatus = () => call<DeviceStatus>('GET');

export const forgetLocation = () => call<{ removed: number }>('DELETE');

const KEY = 'aire.location';
const QUIET_DAYS = 30;

export type Preference = 'unset' | 'granted' | 'dismissed' | 'denied';

type Stored = { state: Preference; at: number };

export function readPreference(): Preference {
    try {
        const raw = window.localStorage.getItem(KEY);
        const stored = raw ? (JSON.parse(raw) as Stored) : null;

        if (!stored) {
            return 'unset';
        }

        if (
            stored.state === 'dismissed' &&
            Date.now() - stored.at > QUIET_DAYS * 86_400_000
        ) {
            return 'unset';
        }

        return stored.state;
    } catch {
        return 'unset';
    }
}

const listeners = new Set<() => void>();

export const onPreference = (listener: () => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};

export function writePreference(state: Preference | 'clear') {
    try {
        if (state === 'clear') {
            window.localStorage.removeItem(KEY);
        } else {
            window.localStorage.setItem(
                KEY,
                JSON.stringify({ state, at: Date.now() } satisfies Stored),
            );
        }
    } catch {
        // Not saved; the choice simply applies to this visit.
    }

    listeners.forEach((l) => l());
}

/** Re-reads the position and saves it, remembering the outcome. */
export async function enableLocation(): Promise<
    'granted' | 'denied' | 'unavailable'
> {
    try {
        const fix = await readPosition();
        await shareLocation(fix).catch(() => null);
        writePreference('granted');

        return 'granted';
    } catch (e) {
        if (e instanceof Error && e.message === 'denied') {
            writePreference('denied');

            return 'denied';
        }

        return 'unavailable';
    }
}

export const areaLabel = (area: SharedArea | null) =>
    area
        ? [area.division, area.town ?? area.city, area.district]
              .filter(Boolean)
              .filter((v, i, all) => all.indexOf(v) === i)
              .join(', ')
        : '';
