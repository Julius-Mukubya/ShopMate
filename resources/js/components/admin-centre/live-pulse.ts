/*
 * Keeps open admin screens current. One shared loop asks the server for its change marker every two seconds while
 * the tab is visible; screens reload only when the marker has moved. A slow safety tick every 30 seconds covers
 * anything changed without moving it.
 */
import { useSyncExternalStore } from 'react';

export type LiveCounts = {
    products: number;
    payouts: number;
    support: number;
};

type State = { tick: number; counts: LiveCounts | null };

const EVERY_MS = 2000;
const SAFETY_MS = 30000;

let state: State = { tick: 0, counts: null };
let version: string | null = null;
let timer: number | undefined;
let busy = false;
let lastTick = 0;
const listeners = new Set<() => void>();

const publish = (next: State) => {
    state = next;
    lastTick = Date.now();
    listeners.forEach((listener) => listener());
};

async function check() {
    if (busy || document.hidden) {
        return;
    }

    busy = true;

    try {
        const response = await fetch(
            `/admin/live/pulse?since=${encodeURIComponent(version ?? '')}`,
            {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            },
        );

        // Signed out or no longer allowed: stop asking.
        if (response.status === 401 || response.status === 403) {
            stop();

            return;
        }

        if (response.ok) {
            const body = (await response.json()) as {
                version: string;
                counts?: LiveCounts;
            };
            const first = version === null;
            const moved = body.version !== version;
            version = body.version;

            if (first) {
                // Screens have just loaded; only the counts are new.
                publish({ ...state, counts: body.counts ?? state.counts });
            } else if (moved || Date.now() - lastTick >= SAFETY_MS) {
                publish({
                    tick: state.tick + 1,
                    counts: body.counts ?? state.counts,
                });
            }
        }
    } catch {
        // Offline for a moment: the next round tries again.
    } finally {
        busy = false;
    }
}

const wake = () => {
    if (!document.hidden) {
        void check();
    }
};

function start() {
    lastTick = Date.now();
    timer = window.setInterval(() => void check(), EVERY_MS);
    document.addEventListener('visibilitychange', wake);
    void check();
}

function stop() {
    window.clearInterval(timer);
    timer = undefined;
    document.removeEventListener('visibilitychange', wake);
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    if (timer === undefined) {
        start();
    }

    return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
            stop();
            version = null;
        }
    };
};

const read = () => state;

/** A number that goes up whenever something changed, to put among an effect's dependencies. */
export const useLiveTick = () =>
    useSyncExternalStore(subscribe, read, read).tick;

export const useLiveCounts = () =>
    useSyncExternalStore(subscribe, read, read).counts;
