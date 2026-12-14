import { BellRing, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
    currentDevice,
    disablePush,
    enablePush,
    fetchPushInfo,
    pushSupport,
} from '@/lib/push';
import type { PushInfo } from '@/lib/push';
import { centreRequest } from '@/components/supplier/centre-api';

type State = {
    info: PushInfo | null;
    permission: NotificationPermission | 'unsupported';
    subscribed: boolean;
};

const button =
    'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-50';

/**
 * Background notices on this device. What it shows comes from the browser AND the server:
 * "on" means this browser holds a subscription that the server also holds as active.
 */
export default function PushSettings() {
    const support = pushSupport();
    const [state, setState] = useState<State | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        try {
            const info = await fetchPushInfo();

            if (support !== 'ok') {
                setState({
                    info,
                    permission: 'unsupported',
                    subscribed: false,
                });

                return;
            }

            const device = await currentDevice();
            setState({
                info,
                permission: device.permission,
                subscribed: device.subscribed,
            });
        } catch {
            setError(
                'The state of background notifications could not be read.',
            );
        }
    }, [support]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void refresh();

        if (support === 'ok') {
            const onMessage = (event: MessageEvent) => {
                if (event.data?.type === 'push-subscription-changed') {
                    void refresh();
                }
            };
            navigator.serviceWorker.addEventListener('message', onMessage);

            return () =>
                navigator.serviceWorker.removeEventListener(
                    'message',
                    onMessage,
                );
        }
    }, [refresh, support]);

    const run = async (work: () => Promise<void>, done: string) => {
        setBusy(true);
        setError(null);
        setMessage(null);

        try {
            await work();
            setMessage(done);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'That did not work. Please try again.',
            );
        } finally {
            await refresh();
            setBusy(false);
        }
    };

    return (
        <section
            aria-labelledby="push-heading"
            className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
        >
            <div className="flex items-start gap-3">
                <BellRing
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-brand"
                />
                <div className="min-w-0">
                    <h2 id="push-heading" className="text-base font-semibold">
                        Notifications when Aire is closed
                    </h2>
                    <p className="text-sm text-muted-ink">
                        Get a notice on this device when something needs you,
                        even if Aire is not open. You always keep the in-app
                        notifications.
                    </p>
                </div>
            </div>

            {state === null && !error && (
                <p className="text-sm text-muted-ink">Checking this device…</p>
            )}

            {support === 'ios-needs-install' && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    On iPhone and iPad, background notices only work for Aire
                    added to your Home Screen (Share, then Add to Home Screen)
                    and opened from there. Until then you will see notices in
                    the app only.
                </p>
            )}

            {support === 'unsupported' && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    This browser cannot show notices when Aire is closed. You
                    will still see every notice in the app.
                </p>
            )}

            {state && state.info && !state.info.configured && (
                <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
                    Background notifications are not set up on this server yet.
                    Notices still appear in the app.
                </p>
            )}

            {state?.info?.configured && support === 'ok' && (
                <div className="space-y-2">
                    {state.permission === 'denied' ? (
                        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                            Notifications are blocked for Aire in this browser.
                            Allow them in the site settings (the lock icon
                            beside the address), then come back and turn them
                            on.
                        </p>
                    ) : state.subscribed ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                                On for this device
                            </span>
                            <button
                                type="button"
                                disabled={busy}
                                className={`${button} border border-gray-300`}
                                onClick={() =>
                                    run(
                                        () =>
                                            centreRequest(
                                                '/push/test',
                                                'POST',
                                                {},
                                            ).then(() => undefined),
                                        'A test notice was sent.',
                                    )
                                }
                            >
                                Send a test
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                className={`${button} border border-gray-300`}
                                onClick={() =>
                                    run(
                                        disablePush,
                                        'Turned off for this device.',
                                    )
                                }
                            >
                                Turn off
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-1">
                            <button
                                type="button"
                                disabled={busy}
                                className={`${button} bg-brand text-white`}
                                onClick={() =>
                                    run(
                                        () =>
                                            enablePush(
                                                state.info?.publicKey ?? '',
                                            ),
                                        'Turned on for this device.',
                                    )
                                }
                            >
                                Turn on for this device
                            </button>
                            {state.permission === 'granted' && (
                                <p className="text-xs text-muted-ink">
                                    Your browser allows notifications, but this
                                    device is not connected to your account yet.
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {message && (
                <p role="status" className="text-sm font-medium text-green-700">
                    {message}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm font-medium text-red-700">
                    {error}
                </p>
            )}

            {state?.info && state.info.devices.length > 0 && (
                <div>
                    <h3 className="mb-1 text-sm font-semibold">
                        Devices that receive notices
                    </h3>
                    <ul className="divide-y divide-gray-200 text-sm">
                        {state.info.devices.map((device) => (
                            <li
                                key={device.id}
                                className="flex min-h-12 items-center justify-between gap-3"
                            >
                                <span className="flex min-w-0 items-center gap-2">
                                    <Smartphone
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    />
                                    <span className="truncate">
                                        {device.label}
                                        {!device.active && (
                                            <span className="ml-2 text-xs text-red-700">
                                                paused after delivery failures
                                            </span>
                                        )}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    disabled={busy}
                                    className="text-sm font-semibold text-red-700 underline disabled:opacity-50"
                                    onClick={() =>
                                        run(
                                            () =>
                                                centreRequest(
                                                    `/push/subscriptions/${device.id}`,
                                                    'DELETE',
                                                    {},
                                                ).then(() => undefined),
                                            'Device removed.',
                                        )
                                    }
                                >
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
