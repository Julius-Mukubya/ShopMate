import { Download, Share, X } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useInstallOffer } from '@/components/navigation/account-links';

const KEY = 'aire.install-banner-dismissed';
/** After "not now", ask again after this long. */
const QUIET_DAYS = 14;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
const dismissedRecently = () => {
    try {
        const at = Number(window.localStorage.getItem(KEY));

        return at > 0 && Date.now() - at < QUIET_DAYS * 86_400_000;
    } catch {
        return false;
    }
};
const dismiss = () => {
    try {
        window.localStorage.setItem(KEY, String(Date.now()));
    } catch {
        // Not saved; the banner simply comes back next visit.
    }

    listeners.forEach((listener) => listener());
};

/**
 * Phones only, directly under the header: "Install Aire" with one button. It
 * shows only when this device can install the app and does not have it yet,
 * and goes away once installed or dismissed. (The account menu keeps an
 * "Install Aire app" entry either way.)
 */
export default function InstallBanner() {
    const { mode, install } = useInstallOffer();
    const hidden = useSyncExternalStore(
        subscribe,
        dismissedRecently,
        () => true,
    );
    const [steps, setSteps] = useState(false);

    if (mode === null || hidden) {
        return null;
    }

    return (
        <div className="border-b border-line bg-brand-light md:hidden">
            <div className="flex min-h-14 items-center gap-3 py-2 pr-1 pl-3.5">
                <img
                    src="/icon-192.png"
                    alt=""
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded-lg bg-white shadow-sm"
                />
                <p className="min-w-0 flex-1 text-sm leading-tight">
                    <span className="block font-semibold text-ink">
                        Install the Aire app
                    </span>
                    <span className="block truncate text-xs text-muted-ink">
                        Shop faster from your home screen
                    </span>
                </p>
                <button
                    type="button"
                    onClick={() =>
                        mode === 'ios' ? setSteps((open) => !open) : install()
                    }
                    aria-expanded={mode === 'ios' ? steps : undefined}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white active:bg-brand-hover"
                >
                    <Download aria-hidden="true" className="h-4 w-4" />
                    Install
                </button>
                <button
                    type="button"
                    aria-label="Not now"
                    onClick={dismiss}
                    className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-ink active:text-ink"
                >
                    <X aria-hidden="true" className="h-4.5 w-4.5" />
                </button>
            </div>
            {mode === 'ios' && steps && (
                <p className="px-3.5 pb-3 text-sm text-ink">
                    Tap{' '}
                    <Share
                        aria-label="Share"
                        className="inline h-4 w-4 align-text-bottom text-brand"
                    />{' '}
                    in Safari, then choose <strong>Add to Home Screen</strong>.
                </p>
            )}
        </div>
    );
}
