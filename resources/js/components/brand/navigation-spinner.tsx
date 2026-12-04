import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import AireSpinner from '@/components/brand/aire-spinner';

/** A spinner appears once something has taken this long, so quick ones do not flash. */
const DELAY_MS = 150;

/**
 * A request that shows its own spinner (a button, a list) sends this header,
 * so the app-wide indicator below stays out of its way.
 */
const LOCAL_SPINNER_KEY = 'X-Aire-Local';
export const LOCAL_SPINNER = { [LOCAL_SPINNER_KEY]: '1' };

type Visit = {
    method: string;
    async: boolean;
    prefetch: boolean;
    url: URL;
    headers: Record<string, string>;
};

const counted = (visit: Visit) => !visit.async && !visit.prefetch;
/** Moving to another page. */
const isPage = (visit: Visit) =>
    counted(visit) &&
    visit.method === 'get' &&
    visit.url.pathname !== window.location.pathname;
/**
 * Work that stays on the page: saving, uploading, filtering. These show their
 * own spinner when they have one, and a small one at the bottom when not.
 */
const isAction = (visit: Visit) =>
    counted(visit) && !isPage(visit) && !(LOCAL_SPINNER_KEY in visit.headers);

/**
 * Aire's app-wide loading indicators. Neither one blocks the page.
 *  - Page change: a spinner at the top of the screen.
 *  - Saving, uploading and other changes on the same page: a small spinner at
 *    the bottom, with the upload percentage while a file is going up.
 * Success, failure and cancel all end a visit, so both always disappear.
 */
export default function NavigationSpinner() {
    const [page, setPage] = useState(false);
    const [action, setAction] = useState(false);
    const [percent, setPercent] = useState<number | null>(null);

    useEffect(() => {
        // What each running visit was when it started (a finished page visit
        // is already "on its page", so it cannot be told apart afterwards).
        const running = new Map<string, ('page' | 'action')[]>();
        const key = (visit: Visit) => `${visit.method} ${visit.url.href}`;
        let pages = 0;
        let actions = 0;
        let pageTimer: number | undefined;
        let actionTimer: number | undefined;

        const endPages = () => {
            pages = 0;
            window.clearTimeout(pageTimer);
            setPage(false);
        };
        const endActions = () => {
            actions = 0;
            window.clearTimeout(actionTimer);
            setAction(false);
            setPercent(null);
        };

        const stopStart = router.on('start', (event) => {
            const visit = event.detail.visit as Visit;
            const kind = isPage(visit)
                ? 'page'
                : isAction(visit)
                  ? 'action'
                  : null;

            if (kind === null) {
                return;
            }

            running.set(key(visit), [...(running.get(key(visit)) ?? []), kind]);

            if (kind === 'page') {
                pages += 1;
                window.clearTimeout(pageTimer);
                pageTimer = window.setTimeout(() => setPage(true), DELAY_MS);
            } else {
                actions += 1;
                window.clearTimeout(actionTimer);
                actionTimer = window.setTimeout(
                    () => setAction(true),
                    DELAY_MS,
                );
            }
        });
        const stopProgress = router.on('progress', (event) => {
            const value = event.detail.progress?.percentage;

            if (typeof value === 'number' && value < 100) {
                setPercent(value);
            }
        });
        // Success, failure and cancel all end here.
        const stopFinish = router.on('finish', (event) => {
            const visit = event.detail.visit as Visit;
            const kinds = running.get(key(visit));
            const kind = kinds?.shift();

            if (kinds?.length === 0) {
                running.delete(key(visit));
            }

            if (kind === 'page' && --pages <= 0) {
                endPages();
            } else if (kind === 'action' && --actions <= 0) {
                endActions();
            }
        });
        // The new page is showing; nothing should still be spinning for it.
        const stopNavigate = router.on('navigate', endPages);

        return () => {
            stopStart();
            stopProgress();
            stopFinish();
            stopNavigate();
            window.clearTimeout(pageTimer);
            window.clearTimeout(actionTimer);
        };
    }, []);

    return (
        <>
            {page && (
                <div
                    aria-live="polite"
                    className="pointer-events-none fixed top-3 left-1/2 z-[100] -translate-x-1/2 pt-[env(safe-area-inset-top)]"
                >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-line">
                        <AireSpinner size={30} />
                    </div>
                </div>
            )}
            {action && (
                <div
                    aria-live="polite"
                    className="pointer-events-none fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 z-[100] -translate-x-1/2 md:bottom-6"
                >
                    <div className="flex h-10 items-center gap-2 rounded-full bg-white px-3.5 text-sm font-medium text-ink shadow-lg ring-1 ring-line">
                        <AireSpinner size={20} />
                        {percent !== null
                            ? `Uploading ${Math.round(percent)}%`
                            : 'Working…'}
                    </div>
                </div>
            )}
        </>
    );
}
